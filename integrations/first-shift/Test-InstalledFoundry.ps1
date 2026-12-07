# Runs only the exact R3.0 packaged worker against its public synthetic examples.
# Reads no user documents. The packaged worker performs its own temp extraction.
$ErrorActionPreference='Stop'
$worker=(Join-Path $env:LOCALAPPDATA 'PhiMadaPrime\foundry-worker.exe')
if((Get-FileHash -LiteralPath $worker).Hash -ne 'c4f5d0120380dea5f0321c66cbaadf77293db8472c621e58144b7157ea2e53ff'){throw 'worker changed'}
function Call-Worker([hashtable]$inputRow){
 $psi=[Diagnostics.ProcessStartInfo]::new($worker)
 $psi.UseShellExecute=$false; $psi.RedirectStandardInput=$true; $psi.RedirectStandardOutput=$true; $psi.RedirectStandardError=$true; $psi.CreateNoWindow=$true
 foreach($k in @($psi.Environment.Keys)){if($k -match '(?i)token|secret|password|apikey|api_key|proxy'){[void]$psi.Environment.Remove($k)}}
 $psi.WorkingDirectory=Split-Path -Parent $worker
 $p=[Diagnostics.Process]::Start($psi)
 try {
  $outTask=$p.StandardOutput.ReadToEndAsync();$errTask=$p.StandardError.ReadToEndAsync()
  $p.StandardInput.Write(($inputRow|ConvertTo-Json -Depth 30 -Compress));$p.StandardInput.Close()
  if(!$p.WaitForExit(20000)){$p.Kill($true);throw 'fixture worker timed out'}
  $output=$outTask.GetAwaiter().GetResult()
  if($output.Length -gt 2MB){throw 'fixture output too large'}
  $rc=$p.ExitCode
  return @{rc=$rc; row=if($rc -eq 0){$output|ConvertFrom-Json -AsHashtable}}
 } finally {$p.Dispose()}
}
$c=Call-Worker @{operation='catalog'}
if($c.rc -ne 0 -or $c.row.authority -ne 'none' -or $c.row.backend -ne 'rust-cpu' -or $c.row.models.Count -ne 9){throw 'packaged catalog failed'}
foreach($m in $c.row.models){
 $r=Call-Worker @{operation='infer';specialist=$m.id;brief=$m.example}
 $v=$r.row
 $ok=$r.rc -eq 0 -and $v.structurally_valid -eq $true -and $v.backend -eq 'rust-cpu' -and $v.native_sha256 -eq $c.row.native_sha256 -and $v.proposal.artifact.schema -eq $m.manifest.artifact_schema -and $v.proposal.checkpoint_sha256 -eq $m.manifest.checkpoint_sha256 -and $v.proposal.authority -eq 'none' -and $v.dispatch_authority -eq $false -and $v.merge_authority -eq $false
 @{model=$m.id;passed=$ok;backend=$v.backend;checkpoint=$v.proposal.checkpoint_sha256;artifact=$v.proposal.artifact_sha256;returnCode=$r.rc}|ConvertTo-Json -Compress
}
$negative=Call-Worker @{operation='execute'}
@{test='unauthorized operation refused';passed=$negative.rc -ne 0;nativeSha=$c.row.native_sha256}|ConvertTo-Json -Compress
