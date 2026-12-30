# THE MACHINE // openbare camera's (feature 131): haalt voor de pagina een plaatje of een zoekresultaat van internet op.
# De browser mag een plaatje van een andere site wel tonen maar niet bekijken; daarom loopt het via dit programma.
# - Alleen https op de gewone poort, en nooit een adres in je eigen netwerk. Ook na een doorverwijzing opnieuw gecontroleerd.
# - Alleen plaatjes, hooguit 4 MB. Er wordt niets bewaard.
function Test-PublicIp([Net.IPAddress]$ip) {
  if ($ip.IsIPv4MappedToIPv6) { $ip = $ip.MapToIPv4() }
  $b = $ip.GetAddressBytes()
  if ($b.Length -eq 4) {
    if ($b[0] -eq 0 -or $b[0] -eq 10 -or $b[0] -eq 127 -or $b[0] -ge 224) { return $false }
    if ($b[0] -eq 100 -and $b[1] -ge 64 -and $b[1] -le 127) { return $false }
    if ($b[0] -eq 169 -and $b[1] -eq 254) { return $false }
    if ($b[0] -eq 172 -and $b[1] -ge 16 -and $b[1] -le 31) { return $false }
    if ($b[0] -eq 192 -and ($b[1] -eq 168 -or ($b[1] -eq 0 -and $b[2] -eq 0))) { return $false }
    if ($b[0] -eq 198 -and ($b[1] -eq 18 -or $b[1] -eq 19)) { return $false }
    return $true
  }
  return ($b[0] -band 0xE0) -eq 0x20 -and -not ($b[0] -eq 0x20 -and $b[1] -eq 0x02)   # alleen gewone internetadressen (2000::/3), geen 6to4
}
function Test-PublicUrl([string]$url) {
  $u = $null
  if (-not [Uri]::TryCreate($url, [UriKind]::Absolute, [ref]$u)) { return $false }
  if ($u.Scheme -ne "https" -or -not $u.IsDefaultPort -or $u.UserInfo -or $u.HostNameType -ne [UriHostNameType]::Dns -or $u.DnsSafeHost -notlike "*.*") { return $false }
  try { $ips = @([Net.Dns]::GetHostAddresses($u.DnsSafeHost)) } catch { return $false }
  if ($ips.Count -eq 0) { return $false }
  foreach ($ip in $ips) { if (-not (Test-PublicIp $ip)) { return $false } }
  return $true
}
function Get-Public([string]$url, [hashtable]$headers, [string]$want, [int]$max) {
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  for ($hop = 0; $hop -lt 4; $hop++) {
    if (-not (Test-PublicUrl $url)) { return @{ status = 403; type = "text/plain"; bytes = [byte[]]@() } }
    $r = [Net.WebRequest]::Create($url); $r.Method = "GET"; $r.Timeout = 6000; $r.ReadWriteTimeout = 6000; $r.AllowAutoRedirect = $false; $r.UserAgent = "TheMachine/1.0"
    foreach ($k in $headers.Keys) { $r.Headers[$k] = $headers[$k] }
    $a = $null
    try { $a = $r.GetResponse() } catch {
      $e = $_.Exception; while ($e -and -not ($e -is [Net.WebException])) { $e = $e.InnerException }
      if ($e -and $e.Response) { $a = $e.Response } else { return @{ status = 504; type = "text/plain"; bytes = [byte[]]@() } }
    }
    try {
      $code = [int]$a.StatusCode
      if ($code -ge 300 -and $code -lt 400 -and $a.Headers["Location"]) { $url = (New-Object Uri((New-Object Uri($url)), $a.Headers["Location"])).AbsoluteUri; $headers = @{}; continue }
      if ($code -ne 200) { return @{ status = $(if ($code -eq 401 -or $code -eq 403 -or $code -eq 404 -or $code -eq 429) { $code } else { 502 }); type = "text/plain"; bytes = [byte[]]@() } }
      if ("$($a.ContentType)" -notlike $want) { return @{ status = 415; type = "text/plain"; bytes = [byte[]]@() } }
      $in = $a.GetResponseStream(); $ms = New-Object IO.MemoryStream; $buf = New-Object byte[] 65536; $t = [Diagnostics.Stopwatch]::StartNew()
      while (($n = $in.Read($buf, 0, $buf.Length)) -gt 0) { $ms.Write($buf, 0, $n); if ($ms.Length -gt $max -or $t.ElapsedMilliseconds -gt 8000) { return @{ status = 413; type = "text/plain"; bytes = [byte[]]@() } } }
      return @{ status = 200; type = "$($a.ContentType)"; bytes = $ms.ToArray() }
    } catch { return @{ status = 502; type = "text/plain"; bytes = [byte[]]@() } } finally { $a.Close() }
  }
  return @{ status = 508; type = "text/plain"; bytes = [byte[]]@() }
}
# public/image?u=...  een plaatje;  public/windy?...  zoeken bij Windy met jouw eigen sleutel (kop X-Windy-Key)
function Invoke-Public([string]$path, $query, [string]$key) {
  if ($path -eq "public/image") { return Get-Public ([string]$query["u"]) @{} "image/*" 4194304 }
  if ($path -eq "public/windy" -and $key -match '^[A-Za-z0-9_-]{8,128}$') {
    $q = "lang=en&limit=50&include=images,location,urls,player"
    if ($query["ids"] -match '^\d{1,12}(,\d{1,12}){0,9}$') { $q += "&webcamIds=" + $query["ids"] }
    elseif ($query["at"] -match '^-?\d{1,3}(\.\d{1,2})?,-?\d{1,3}(\.\d{1,2})?,\d{1,3}$') { $q += "&nearby=" + $query["at"] }
    else { return @{ status = 400; type = "text/plain"; bytes = [byte[]]@() } }
    return Get-Public "https://api.windy.com/webcams/api/v3/webcams?$q" @{ "x-windy-api-key" = $key } "application/json*" 2097152
  }
  return @{ status = 400; type = "text/plain"; bytes = [byte[]]@() }
}
