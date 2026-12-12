# Read-only by default. No installer launch, downloads, settings changes or gate promotion.
[CmdletBinding()]
param(
    [string]$Installer = (Join-Path $PSScriptRoot 'PhiMadaPrime_0.2.0_x64-setup.exe'),
    [string]$Witness = (Join-Path $PSScriptRoot 'windows-installer-witness.json'),
    [ValidatePattern('^[0-9a-f]{40}$')][string]$ExpectedHead,
    [string]$InstalledDirectory,
    [switch]$Inventory,
    [switch]$CheckExperiment,
    [string]$Report
)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

function Get-VerifiedHash([string]$FileName, [string]$Expected) {
    $entry = Get-Item -LiteralPath $FileName -Force
    if ($entry.PSIsContainer -or $entry.Length -le 0 -or
        ($entry.Attributes -band [IO.FileAttributes]::ReparsePoint)) { throw 'Expected a regular, nonempty file.' }
    $actual = (Get-FileHash -LiteralPath $entry.FullName -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($Expected -cnotmatch '^[0-9a-f]{64}$' -or $actual -cne $Expected) {
        throw "SHA-256 mismatch for $($entry.Name). Stop and retain the original files."
    }
    return $actual
}

function Get-OllamaObservation([string]$Endpoint) {
    if ($Endpoint -cnotin @('version','tags')) { throw 'Unsupported observation' }
    $request = [Net.HttpWebRequest]::Create("http://127.0.0.1:11434/api/$Endpoint")
    $request.AllowAutoRedirect = $false
    $request.Proxy = $null
    $request.UseDefaultCredentials = $false
    $request.Timeout = 3000
    $request.ReadWriteTimeout = 3000
    $response = $request.GetResponse()
    try {
        if ([int]$response.StatusCode -ne 200) { throw 'Unexpected Ollama response' }
        $stream = $response.GetResponseStream()
        $buffer = New-Object byte[] 1048577
        $used = 0
        while ($used -lt $buffer.Length) {
            $n = $stream.Read($buffer, $used, $buffer.Length - $used)
            if ($n -eq 0) { break }
            $used += $n
        }
        if ($used -ge $buffer.Length) { throw 'Observation too large' }
        return ([Text.Encoding]::UTF8.GetString($buffer,0,$used) | ConvertFrom-Json)
    } finally { $response.Dispose() }
}

$w = Get-Content -LiteralPath $Witness -Encoding UTF8 -Raw | ConvertFrom-Json
if ($w.schema -cne 'phimada.windows.installer.witness.v1' -or $w.event -cne 'pull_request' -or
    $w.signed -isnot [bool] -or $w.signed -or $w.field_accepted -isnot [bool] -or $w.field_accepted -or
    $w.pull_request_head_sha -cnotmatch '^[0-9a-f]{40}$' -or
    $w.actual_tree_sha -cnotmatch '^[0-9a-f]{40}$' -or $w.actual_checkout_sha -cnotmatch '^[0-9a-f]{40}$' -or
    $w.nsis_app_sha256 -cnotmatch '^[0-9a-f]{64}$' -or $w.nsis_worker_sha256 -cnotmatch '^[0-9a-f]{64}$' -or
    "$($w.run_id)" -notmatch '^\d+$') { throw 'Expected the unsigned, unaccepted PR build witness.' }
if ($ExpectedHead -and $ExpectedHead -cne $w.pull_request_head_sha) { throw 'Unexpected source revision.' }

$evidence = [ordered]@{
    schema = 'phimada.sovereign.observation.v1'
    observed_utc = [DateTime]::UtcNow.ToString('o')
    head = $w.pull_request_head_sha
    checkout = $w.actual_checkout_sha
    tree = $w.actual_tree_sha
    run_id = $w.run_id
    installer_sha256 = Get-VerifiedHash $Installer $w.installer_sha256
    installed = $null
    sampling = $null
    inventory = $null
    field_accepted = $false
    gate_assessment = 'NOT TESTED'
}
if ($InstalledDirectory) {
    $evidence.installed = [ordered]@{
        app_sha256 = Get-VerifiedHash (Join-Path $InstalledDirectory 'PhiMadaPrime.exe') $w.nsis_app_sha256
        worker_sha256 = Get-VerifiedHash (Join-Path $InstalledDirectory 'foundry-worker.exe') $w.nsis_worker_sha256
    }
}
if ($CheckExperiment) {
    $root = Join-Path $env:LOCALAPPDATA 'org.phi369.phimadaprime'
    $evidence.sampling = [ordered]@{
        dataset_sha256 = Get-VerifiedHash (Join-Path $root 'sampling-v1.dataset.json') '2090f91618e51eff11966b200ddf1b3e33252eac6e56c01fa058a24797f73acb'
        checkpoint_sha256 = Get-VerifiedHash (Join-Path $root 'sampling-v1.checkpoint.json') 'fda7a838257d9194626aba06bb92aebd3cb639844d27596ed56473f7acebd32b'
    }
}
if ($Inventory) {
    $obs = [ordered]@{ system = $null; cpu = $null; video = $null; npu = $null; ollama = $null; execution_verified = $false }
    try {
        $obs.system = Get-CimInstance Win32_OperatingSystem | Select-Object Caption, Version, BuildNumber, TotalVisibleMemorySize, FreePhysicalMemory
        $obs.cpu = @(Get-CimInstance Win32_Processor | Select-Object Name, NumberOfCores, NumberOfLogicalProcessors)
        $obs.video = @(Get-CimInstance Win32_VideoController | Select-Object Name, DriverVersion)
        $obs.npu = @(Get-CimInstance Win32_PnPSignedDriver | Where-Object { $_.DeviceName -match 'AI Boost|\bNPU\b' } | Select-Object DeviceName, DriverVersion)
    } catch { $obs['hardware_note'] = 'Partial or unavailable CIM observation' }
    try {
        $v = (Get-OllamaObservation 'version').version
        if ($v -notmatch '^[0-9]+\.[0-9]+\.[0-9]+[a-zA-Z0-9.+-]*$') { throw 'Unexpected version' }
        $models = @((Get-OllamaObservation 'tags').models | Where-Object { $_.digest -match '^[0-9a-f]{64}$' } |
            Select-Object -First 100 -Property digest, @{Name='size'; Expression={[long]$_.size}})
        $obs.ollama = [ordered]@{version=$v; reported_manifests=$models}
    } catch { $obs['ollama_note'] = 'Loopback inventory unavailable or unexpected' }
    $evidence.inventory = $obs
}
$json = $evidence | ConvertTo-Json -Depth 8
if ($Report) {
    $target = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Report)
    $out = [IO.File]::Open($target,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
    try {
        $bytes = [Text.Encoding]::UTF8.GetBytes($json)
        $out.Write($bytes,0,$bytes.Length)
    } finally { $out.Dispose() }
}
$json
