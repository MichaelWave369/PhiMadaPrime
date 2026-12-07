# CI-only witness. It reads the NSIS payload in a stream; it never runs the installer.
param(
    [Parameter(Mandatory)][string]$Installer,
    [Parameter(Mandatory)][string]$Standalone,
    [Parameter(Mandatory)][string]$ExpectedWorker,
    [Parameter(Mandatory)][string]$Destination
)
$ErrorActionPreference='Stop'
function FileSha([string]$p) { (Get-FileHash -Algorithm SHA256 -LiteralPath $p).Hash.ToLowerInvariant() }
$installerPath=(Get-Item -LiteralPath $Installer).FullName
$seven=(Get-Command 7z.exe -ErrorAction SilentlyContinue).Source
if (!$seven) { $seven=Join-Path $env:ProgramFiles '7-Zip\7z.exe' }
if (!(Test-Path -LiteralPath $seven -PathType Leaf)) { throw '7-Zip unavailable for exact installer witness' }
function PayloadSha([string]$name) {
    $psi=[Diagnostics.ProcessStartInfo]::new($seven)
    $psi.UseShellExecute=$false; $psi.CreateNoWindow=$true
    $psi.RedirectStandardOutput=$true; $psi.RedirectStandardError=$true
    foreach ($x in @('x','-so','-bso0','-bsp0','--',$installerPath,$name)) { [void]$psi.ArgumentList.Add($x) }
    $p=[Diagnostics.Process]::Start($psi)
    try {
        $stderr=$p.StandardError.ReadToEndAsync()
        $hash=[Convert]::ToHexString([Security.Cryptography.SHA256]::HashData($p.StandardOutput.BaseStream)).ToLowerInvariant()
        $p.WaitForExit()
        if ($p.ExitCode -ne 0 -or $hash -eq 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855') {
            throw "NSIS payload unavailable: $name"
        }
        # Drain the task; log only the bounded member name.
        $null=$stderr.GetAwaiter().GetResult()
        return $hash
    } finally { $p.Dispose() }
}
$workerHash=PayloadSha 'foundry-worker.exe'
if ($workerHash -ne (FileSha $ExpectedWorker)) { throw 'Bundled worker differs from the verified package worker' }
$source=(git rev-parse HEAD).Trim()
$tree=(git rev-parse 'HEAD^{tree}').Trim()
if ($source -notmatch '^[0-9a-f]{40}$' -or $tree -notmatch '^[0-9a-f]{40}$') { throw 'Invalid checkout identities' }
$prHead=$null
if ($env:GITHUB_EVENT_NAME -eq 'pull_request') {
    $prHead=(Get-Content -LiteralPath $env:GITHUB_EVENT_PATH -Raw|ConvertFrom-Json).pull_request.head.sha
}
[ordered]@{
    schema='phimada.windows.installer.witness.v1'
    actual_checkout_sha=$source
    actual_tree_sha=$tree
    pull_request_head_sha=$prHead
    event=$env:GITHUB_EVENT_NAME
    run_id=$env:GITHUB_RUN_ID
    installer_sha256=(FileSha $installerPath)
    nsis_app_sha256=(PayloadSha 'PhiMadaPrime.exe')
    standalone_app_sha256=(FileSha $Standalone)
    nsis_worker_sha256=$workerHash
    signed=$false
    field_accepted=$false
} | ConvertTo-Json | Set-Content -LiteralPath $Destination -Encoding utf8
