# Run only after confirming WaveLab is idle. A short synthetic input, no cloud,
# no model download or automatic eviction; JSONL is emitted to stdout.
$ErrorActionPreference='Stop'
$base='http://127.0.0.1:11434'
$target='qwen3:4b'
$pin='359d7dd4bcdab3d86b87d73ac27966f4dbb9f5efdfcc75d34a8764a09474fae7'
$tags=(Invoke-RestMethod "$base/api/tags" -TimeoutSec 3 -MaximumRedirection 0).models
if(@($tags | Where-Object {$_.name -eq $target -and $_.digest -eq $pin}).Count -ne 1){throw 'target does not match the local installed pin; no benchmark'}
$occupied=@((Invoke-RestMethod "$base/api/ps" -TimeoutSec 3 -MaximumRedirection 0).models)
if($occupied.Count){throw 'Ollama already has a resident model; left it unchanged'}
function Read-Counters {
 $x=(& nvidia-smi --query-gpu=memory.used,utilization.gpu --format=csv,noheader,nounits | Select-Object -First 1) -split ','
 $sys=Get-CimInstance Win32_OperatingSystem | Select-Object -First 1
 [pscustomobject]@{vramMiB=[int]$x[0];gpuPercent=[int]$x[1];hostUsedMiB=[math]::Round(($sys.TotalVisibleMemorySize-$sys.FreePhysicalMemory)/1024,2)}
}
$handler=[System.Net.Http.HttpClientHandler]::new()
$handler.UseProxy=$false
$handler.AllowAutoRedirect=$false
$client=[System.Net.Http.HttpClient]::new($handler)
$client.Timeout=[TimeSpan]::FromSeconds(30)
try {
foreach($mode in @('cpu','automatic','gpu-preferred')){
 $before=@((Invoke-RestMethod "$base/api/ps" -TimeoutSec 3 -MaximumRedirection 0).models)
 if($before.Count){throw 'previous model or unrelated work is still resident; stopped without eviction'}
 $opts=@{num_ctx=2048;num_predict=64;temperature=0;seed=369}
 if($mode -eq 'cpu'){$opts.num_gpu=0}
 if($mode -eq 'gpu-preferred'){$opts.num_gpu=99}
 $pre=Read-Counters
 $prompt='Write a compact three-step plan for sorting six fictional library cards by title, preserving ties by original order. Use plain English; no code or tools.'
 $body=@{model=$target;prompt=$prompt;stream=$false;think=$false;keep_alive='15s';options=$opts}|ConvertTo-Json -Compress -Depth 5
 $req=[System.Net.Http.StringContent]::new($body,[Text.Encoding]::UTF8,'application/json')
 $ts=[Diagnostics.Stopwatch]::StartNew()
 $task=$client.PostAsync("$base/api/generate",$req)
 $samples=[Collections.Generic.List[object]]::new()
 while(!$task.IsCompleted -and $ts.Elapsed.TotalSeconds -lt 31) { $samples.Add((Read-Counters)); Start-Sleep -Milliseconds 225 }
 $rsp=$task.GetAwaiter().GetResult()
 $wall=$ts.Elapsed.TotalMilliseconds
 if(!$rsp.IsSuccessStatusCode){throw "local provider refused $mode with HTTP $([int]$rsp.StatusCode)"}
 $result=$rsp.Content.ReadAsStringAsync().GetAwaiter().GetResult()|ConvertFrom-Json
 $after=@((Invoke-RestMethod "$base/api/ps" -TimeoutSec 3 -MaximumRedirection 0).models|Where-Object {$_.name -eq $target -and $_.digest -eq $pin})
 $samples.Add((Read-Counters))
 [pscustomobject]@{utc=[DateTime]::UtcNow.ToString('o');mode=$mode;model=$target;digest=$pin;options=$opts;stop=$result.done_reason;done=$result.done;loadMs=[math]::Round($result.load_duration/1e6,2);totalMs=[math]::Round($result.total_duration/1e6,2);generationMs=[math]::Round($result.eval_duration/1e6,2);networkAndRequestWallMs=[math]::Round($wall,2);promptTokens=$result.prompt_eval_count;tokens=$result.eval_count;tokensPerSecond=if($result.eval_duration -gt 0){[math]::Round($result.eval_count*1e9/$result.eval_duration,2)};ollamaPlacement=@($after | Select-Object size,size_vram,context_length);before=$pre;peakGpuMiB=($samples.vramMiB|Measure-Object -Maximum).Maximum;peakGpuUtil=($samples.gpuPercent|Measure-Object -Maximum).Maximum;peakSystemUsedMiB=($samples.hostUsedMiB|Measure-Object -Maximum).Maximum;sampleCount=$samples.Count;noPrivateData=$true}|ConvertTo-Json -Compress -Depth 6
 if($mode -ne 'gpu-preferred'){Start-Sleep -Seconds 18}
}
}finally{$client.Dispose()}
