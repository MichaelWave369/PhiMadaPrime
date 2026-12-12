# Extract just the known installer into this folder. Never launch it.
[CmdletBinding()]
param([Parameter(Mandatory=$true)][string]$Artifact)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.IO.Compression
$zipHash = '5e1f43964bcce00f85aee62c369f016dc3a343302bdd147c9d02153a29a33002'
$setupHash = 'e2f2209f1863ef8f431fefe4b7310d83de7105477c27c9d2e467344e65f06d32'
$setupName = 'PhiMadaPrime_0.2.0_x64-setup.exe'
$source = Get-Item -LiteralPath $Artifact
if ($source.PSIsContainer -or $source.Length -ne 56079972 -or
    ($source.Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Expected the original PR 94 Actions download, artifact 16632091774.'
}
$target = Join-Path $PSScriptRoot $setupName
$stream = [IO.File]::OpenRead($source.FullName)
try {
    $archiveDigest = (Get-FileHash -InputStream $stream -Algorithm SHA256).Hash.ToLowerInvariant()
    if ($archiveDigest -cne $zipHash) { throw 'Actions archive checksum mismatch.' }
    $stream.Position = 0
    $zip = [IO.Compression.ZipArchive]::new($stream, [IO.Compression.ZipArchiveMode]::Read, $true)
    try {
        $entry = $zip.GetEntry("src-tauri/target/release/bundle/nsis/$setupName")
        if (!$entry -or $entry.Length -ne 27261285) { throw 'Unexpected installer entry.' }
        $data = $entry.Open()
        $buffer = [IO.MemoryStream]::new()
        try {
            $data.CopyTo($buffer)
            $buffer.Position = 0
            $digest = (Get-FileHash -Algorithm SHA256 -InputStream $buffer).Hash.ToLowerInvariant()
            if ($digest -cne $setupHash) { throw 'Installer checksum mismatch.' }
            $buffer.Position = 0
            $dest = [IO.File]::Open($target,[IO.FileMode]::CreateNew,[IO.FileAccess]::Write,[IO.FileShare]::None)
            try {
                $buffer.CopyTo($dest)
                $dest.Flush($true)
            } finally { $dest.Dispose() }
        } finally { $data.Dispose(); $buffer.Dispose() }
    } finally { $zip.Dispose() }
} finally { $stream.Dispose() }
if ((Get-FileHash -Algorithm SHA256 -LiteralPath $target).Hash.ToLowerInvariant() -cne $setupHash) {
    throw 'Readback failed. Do not run the extracted file.'
}
Write-Output "Setup saved and verified. No launch. SHA-256 $setupHash"
