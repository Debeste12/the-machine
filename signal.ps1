# Signalering voor extra camera's (WebRTC): de telefoon en The Machine wisselen hier
# eenmalig hun verbindingsgegevens uit. Daarna gaat het beeld rechtstreeks tussen de twee.
# Wordt gebruikt door server.ps1 (localhost) en camserver.ps1 (https, voor de telefoon).
$sigDir = Join-Path $PSScriptRoot "signal"
if (-not (Test-Path $sigDir)) { New-Item -ItemType Directory $sigDir | Out-Null }
$codeFile = Join-Path $PSScriptRoot "camcode.txt"
if (-not (Test-Path $codeFile)) { Set-Content $codeFile ("{0:D6}" -f (Get-Random -Maximum 1000000)) -NoNewline }
$camCode = (Get-Content $codeFile -Raw).Trim()
$camPort = 8443

# alleen echte netwerken: met een router (gateway), of Tailscale (100.x); geen virtuele adapters
function Get-LanAddresses {
  [Net.NetworkInformation.NetworkInterface]::GetAllNetworkInterfaces() |
    Where-Object { $_.OperationalStatus -eq "Up" } |
    ForEach-Object {
      $p = $_.GetIPProperties()
      $gw = @($p.GatewayAddresses | Where-Object { $_.Address.AddressFamily -eq "InterNetwork" -and $_.Address.ToString() -ne "0.0.0.0" }).Count -gt 0
      $p.UnicastAddresses | Where-Object { $_.Address.AddressFamily -eq "InterNetwork" } | ForEach-Object {
        $ip = $_.Address.ToString()
        if ($gw -or $ip -match '^100\.(6[4-9]|[7-9][0-9]|1[01][0-9]|12[0-7])\.') { $ip }
      }
    } |
    Where-Object { $_ -notlike "127.*" -and $_ -notlike "169.254.*" }
}

# De lijn naar je telefoon (feature 153): versleutelde berichten die hier alleen langskomen, lezen kan deze server ze niet (core/line.js).
# up_ = van de telefoon, down_ = naar de telefoon, line_ = deze telefoon praat met ons. Een bestand per bericht; na een minuut is het weg.
function Clear-Lines {
  foreach ($k in @(@("up_*", 60), @("down_*", 60), @("line_*", 120))) {
    $old = (Get-Date).AddSeconds(-$k[1])
    Get-ChildItem $sigDir -Filter $k[0] | Where-Object { $_.LastWriteTime -lt $old } | Remove-Item -Force -ErrorAction SilentlyContinue
  }
}
function Write-LineFile($name, $text) {
  # eerst een tijdelijk bestand, dan hernoemen: de lezer ziet nooit een half bericht
  $f = Join-Path $sigDir $name; $tmp = "$f.$([Guid]::NewGuid().ToString('N').Substring(0, 6)).tmp"
  [IO.File]::WriteAllText($tmp, $text); if (Test-Path $f) { Remove-Item $f -Force }; [IO.File]::Move($tmp, $f)
}

# geeft @{ status; type; body } terug, of $null als het pad niet bij de signalering hoort
# $local: verzoek van The Machine zelf (mag code en adressen zien, en aanbiedingen ophalen)
function Invoke-Signal($method, $path, $query, $body, $local) {
  $json = "application/json; charset=utf-8"
  $id = $query["id"]
  if ($id -and $id -notmatch '^[a-z0-9]{6,32}$') { return @{ status = 400; type = $json; body = '{"error":"bad id"}' } }
  switch ("$method $path") {
    "GET signal/info" {
      if (-not $local) { return @{ status = 403; type = $json; body = '{}' } }
      $ips = @(Get-LanAddresses)
      # Cloudflare-tunnel (start.bat): officieel https-adres, werkt thuis en buitenshuis; verandert bij elke start
      $tunnel = $null
      $tlog = Join-Path $PSScriptRoot "tunnel.log"
      if (Test-Path $tlog) {
        # cloudflared schrijft nog in dit bestand: daarom lezen met FileShare.ReadWrite
        $text = ""
        try {
          $fs = New-Object IO.FileStream($tlog, [IO.FileMode]::Open, [IO.FileAccess]::Read, [IO.FileShare]::ReadWrite)
          $text = (New-Object IO.StreamReader($fs)).ReadToEnd(); $fs.Close()
        } catch {}
        $m = [regex]::Matches($text, 'https://[a-z0-9-]+\.trycloudflare\.com')
        if ($m.Count) { $tunnel = $m[$m.Count - 1].Value }
      }
      return @{ status = 200; type = $json; body = (@{ code = $camCode; port = $camPort; ips = $ips; tunnel = $tunnel } | ConvertTo-Json -Compress) }
    }
    "POST signal/offer" {
      $o = $body | ConvertFrom-Json
      if ($o.code -ne $camCode) { return @{ status = 403; type = $json; body = '{"error":"code"}' } }
      if ($o.id -notmatch '^[a-z0-9]{6,32}$') { return @{ status = 400; type = $json; body = '{"error":"bad id"}' } }
      [IO.File]::WriteAllText((Join-Path $sigDir "offer_$($o.id).json"), $body)
      return @{ status = 200; type = $json; body = '{"ok":true}' }
    }
    "GET signal/offers" {
      if (-not $local) { return @{ status = 403; type = $json; body = '[]' } }
      $list = @(Get-ChildItem $sigDir -Filter "offer_*.json" | ForEach-Object {
        $t = [IO.File]::ReadAllText($_.FullName); Remove-Item $_.FullName; $t })
      return @{ status = 200; type = $json; body = "[" + ($list -join ",") + "]" }
    }
    "POST signal/answer" {
      if (-not $local) { return @{ status = 403; type = $json; body = '{}' } }
      $o = $body | ConvertFrom-Json
      if ($o.id -notmatch '^[a-z0-9]{6,32}$') { return @{ status = 400; type = $json; body = '{"error":"bad id"}' } }
      [IO.File]::WriteAllText((Join-Path $sigDir "answer_$($o.id).json"), $body)
      return @{ status = 200; type = $json; body = '{"ok":true}' }
    }
    "GET signal/answer" {
      $f = Join-Path $sigDir "answer_$id.json"
      if (-not $id -or -not (Test-Path $f)) { return @{ status = 204; type = $json; body = '' } }
      $t = [IO.File]::ReadAllText($f); Remove-Item $f
      return @{ status = 200; type = $json; body = $t }
    }
    "POST signal/up" {
      # koppelcode.nummer.bericht; de code staat in de tekst en niet in het adres, want adressen komen in verbindingen.log
      if (-not $id -or -not ($body -match '^(\d{4,8})\.((\d{1,15})\.[A-Za-z0-9+/=]+)\z')) { return @{ status = 400; type = $json; body = '{"error":"bad message"}' } }
      if ($matches[1] -ne $camCode) { return @{ status = 403; type = $json; body = '{"error":"code"}' } }
      $text = $matches[2]; $n = [long]$matches[3]
      Clear-Lines
      if (@(Get-ChildItem $sigDir -Filter "up_*.txt").Count -ge 60) { return @{ status = 503; type = $json; body = '{"error":"full"}' } }
      Write-LineFile ("up_{0:D19}_{1:D15}_{2}.txt" -f [DateTime]::UtcNow.Ticks, $n, $id) $text
      # met de tijd erin: van een bestand dat leeg blijft werkt Windows de tijd misschien niet bij, en dan gaat een lijn die al lang openstaat ineens dicht
      [IO.File]::WriteAllText((Join-Path $sigDir "line_$id.txt"), "$([DateTime]::UtcNow.Ticks)")
      return @{ status = 200; type = $json; body = '{"ok":true}' }
    }
    "GET signal/ups" {
      if (-not $local) { return @{ status = 403; type = $json; body = '[]' } }
      # is een bestand net bezet, dan gaat dat met de rest de volgende keer mee: wat al gelezen is mag niet wegraken. Ouder dan een minuut (de pagina was dicht) telt niet meer
      $old = (Get-Date).AddSeconds(-60); $list = @()
      foreach ($f in @(Get-ChildItem $sigDir -Filter "up_*.txt" | Sort-Object Name)) {
        try { if ($f.LastWriteTime -ge $old) { $t = [IO.File]::ReadAllText($f.FullName); $list += '{"id":"' + $f.BaseName.Split("_")[3] + '","m":"' + $t + '"}' } } catch { break }
        Remove-Item $f.FullName -Force -ErrorAction SilentlyContinue
      }
      return @{ status = 200; type = $json; body = "[" + ($list -join ",") + "]" }
    }
    "POST signal/down" {
      if (-not $local) { return @{ status = 403; type = $json; body = '{}' } }
      if (-not $id -or -not ($body -match '^(\d{1,15})\.[A-Za-z0-9+/=]+\z')) { return @{ status = 400; type = $json; body = '{"error":"bad message"}' } }
      Clear-Lines
      Write-LineFile ("down_{0}_{1:D15}.txt" -f $id, [long]$matches[1]) $body
      return @{ status = 200; type = $json; body = '{"ok":true}' }
    }
    "GET signal/down" {
      # ok = tot en met welk nummer de telefoon alles heeft. Wat hij niet bevestigt blijft liggen: gaat een antwoord onderweg verloren, dan komt het nog een keer
      if (-not $id) { return @{ status = 400; type = $json; body = '[]' } }
      $mark = Get-Item (Join-Path $sigDir "line_$id.txt") -ErrorAction SilentlyContinue
      if (-not $local -and (-not $mark -or $mark.LastWriteTime -lt (Get-Date).AddSeconds(-120))) { return @{ status = 403; type = $json; body = '[]' } }
      $ok = 0; if ("$($query["ok"])" -match '^\d{1,15}\z') { $ok = [long]$query["ok"] }
      $until = (Get-Date).AddSeconds($(if ($local) { 0 } else { 10 }))
      while ($true) {
        $list = @(); $size = 0
        foreach ($f in @(Get-ChildItem $sigDir -Filter "down_${id}_*.txt" | Sort-Object Name)) {
          if ([long]$f.BaseName.Split("_")[2] -le $ok) { Remove-Item $f.FullName -Force -ErrorAction SilentlyContinue; continue }
          try { $t = [IO.File]::ReadAllText($f.FullName) } catch { break }
          if ($list.Count -and $size + $t.Length -gt 600000) { break }
          $list += '"' + $t + '"'; $size += $t.Length
        }
        if ($list.Count -or (Get-Date) -ge $until) { return @{ status = 200; type = $json; body = "[" + ($list -join ",") + "]" } }
        Start-Sleep -Milliseconds 150
      }
    }
  }
  if ($path -like "signal/*") { return @{ status = 404; type = $json; body = '{}' } }
  return $null
}
