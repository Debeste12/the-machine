# THE MACHINE // bericht naar je telefoon (feature 153). De pagina versleutelt het zelf (core/push.js); dit programma geeft het alleen door.
# - Alleen aan de berichtendiensten van Apple, Google, Mozilla en Microsoft, nooit aan een ander adres, en zonder doorverwijzing.
# - Wat erin staat is hier niet te lezen en wordt niet bewaard.
function Test-PushUrl([string]$url) {
  $u = $null
  if ($url -match '[\\\s]') { return $false }
  if (-not [Uri]::TryCreate($url, [UriKind]::Absolute, [ref]$u)) { return $false }
  if ($u.Scheme -ne "https" -or -not $u.IsDefaultPort -or $u.UserInfo) { return $false }
  return $u.Host -cmatch '^([a-z0-9-]+\.push\.apple\.com|fcm\.googleapis\.com|[a-z0-9-]+\.push\.services\.mozilla\.com|[a-z0-9-]+\.notify\.windows\.com)\z'
}
# $body: { url, headers, body (base64) }  ->  @{ status; body = '{"status":201}' }. 201 = aangenomen, 410 = deze telefoon wil geen berichten meer, 0 = geen internet
function Invoke-Push([string]$body) {
  try { $o = $body | ConvertFrom-Json; $data = [Convert]::FromBase64String([string]$o.body) } catch { return @{ status = 400; body = '{"error":"bad request"}' } }
  if (-not $o -or $data.Length -eq 0 -or $data.Length -gt 4096) { return @{ status = 400; body = '{"error":"bad request"}' } }
  if (-not (Test-PushUrl ([string]$o.url))) { return @{ status = 403; body = '{"error":"not a push service"}' } }
  [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12
  $code = 0; $why = ""; $a = $null
  try {
    $r = [Net.WebRequest]::Create([string]$o.url); $r.Method = "POST"; $r.Timeout = 6000; $r.ReadWriteTimeout = 6000; $r.AllowAutoRedirect = $false; $r.UserAgent = "TheMachine/1.0"
    $r.ServicePoint.Expect100Continue = $false; $r.ContentType = "application/octet-stream"; $r.ContentLength = $data.Length
    foreach ($k in "Authorization", "TTL", "Urgency", "Content-Encoding") { if ($o.headers.$k) { $r.Headers[$k] = [string]$o.headers.$k } }
    $s = $r.GetRequestStream(); $s.Write($data, 0, $data.Length); $s.Close()
    $a = $r.GetResponse()
  } catch {
    $e = $_.Exception; while ($e -and -not ($e -is [Net.WebException])) { $e = $e.InnerException }
    if ($e -and $e.Response) { $a = $e.Response }
  }
  if ($a) {
    $code = [int]$a.StatusCode
    # Apple zegt bij een weigering waarom, bijvoorbeeld {"reason":"BadJwtToken"}
    try { if ($code -ge 400) { $buf = New-Object char[] 300; $n = (New-Object IO.StreamReader($a.GetResponseStream())).Read($buf, 0, 300); if ((New-Object string($buf, 0, $n)) -match '"reason"\s*:\s*"([A-Za-z]{1,40})') { $why = $matches[1] } } } catch {}
    $a.Close()
  }
  return @{ status = 200; body = "{""status"":$code$(if ($why) { ',"why":"' + $why + '"' })}" }
}
