Set-Location "C:\Proyectos personales\PCF7-Reimagined"
Get-CimInstance Win32_Process -Filter "Name='python.exe'" | Where-Object { $_.CommandLine -match 'harvest' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" | Where-Object { $_.CommandLine -match 'harvest_chunks' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
foreach ($k in 0..3) {
  $cmd = "cmd /c python -X utf8 tools\db\harvest_media.py --shard=$k/4 >> tools\db\harvest_shard$k.log 2>&1"
  $r = ([wmiclass]'Win32_Process').Create($cmd)
  Write-Output ("shard $k pid " + $r.ProcessId)
}
