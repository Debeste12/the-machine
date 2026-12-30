# THE MACHINE // pc-gebruik terwijl The Machine uit stond (feature 46). Wordt door server.ps1 ingeladen.
# Leest het Windows-logboek tussen twee tijdstippen en geeft losse gebeurtenissen terug: { ts (ms), kind, auto }.
# - Systeemlogboek (mag elke gebruiker lezen): aan/uit, slaapstand, wakker worden (met bron), in- en uitloggen.
# - Beveiligingslogboek: alleen als Windows het toch al toestaat (bijv. als beheerder gestart); er wordt niets ingesteld.
#   Dan ook ontgrendelen, foute wachtwoorden en vergrendelen.
# Er gaan geen gebruikersnamen of andere details naar de pagina, alleen het soort gebeurtenis en de tijd.
function Get-PcUseEvents([double]$fromMs, [double]$toMs) {
  $from = [DateTimeOffset]::FromUnixTimeMilliseconds([long]$fromMs).LocalDateTime
  $to = [DateTimeOffset]::FromUnixTimeMilliseconds([long]$toMs).LocalDateTime
  $out = New-Object System.Collections.ArrayList
  $ms = { param($e) [DateTimeOffset]::new($e.TimeCreated).ToUnixTimeMilliseconds() }
  $data = { param($e) $d = @{}; foreach ($n in ([xml]$e.ToXml()).Event.EventData.Data) { $d[[string]$n.Name] = [string]$n.'#text' }; $d }
  $read = { param($h) $h.StartTime = $from; $h.EndTime = $to
    try { @(Get-WinEvent -FilterHashtable $h -MaxEvents 500 -ErrorAction Stop) } catch { @() } }

  # systeemlogboek
  foreach ($e in (& $read @{ LogName = "System"; ProviderName = "Microsoft-Windows-Kernel-General"; Id = 12, 13 })) {
    [void]$out.Add(@{ ts = (& $ms $e); kind = $(if ($e.Id -eq 12) { "BOOT" } else { "SHUTDOWN" }) }) }
  foreach ($e in (& $read @{ LogName = "System"; ProviderName = "Microsoft-Windows-Kernel-Power"; Id = 42 })) {
    [void]$out.Add(@{ ts = (& $ms $e); kind = "SLEEP" }) }
  foreach ($e in (& $read @{ LogName = "System"; ProviderName = "Microsoft-Windows-Power-Troubleshooter"; Id = 1 })) {
    $d = & $data $e
    # wektimer (Windows Update, onderhoud) = automatisch, niemand heeft de pc wakker gemaakt
    $auto = [bool]$d["WakeTimerOwner"] -or ([string]$d["WakeSourceText"] -match "Timer|Wekker")
    [void]$out.Add(@{ ts = (& $ms $e); kind = "WAKE"; auto = $auto }) }

  # beveiligingslogboek: lukt het lezen niet, dan gewoon zonder (secure = false)
  $secure = $true
  try { [void](Get-WinEvent -LogName Security -MaxEvents 1 -ErrorAction Stop) } catch { $secure = $false }
  $isPerson = { param($u) $u -and $u -notmatch '^(DWM-|UMFD-)|\$$|^(SYSTEM|LOCAL SERVICE|NETWORK SERVICE|ANONYMOUS LOGON)$' }
  if ($secure) {
    foreach ($e in (& $read @{ LogName = "Security"; Id = 4624, 4625, 4800 })) {
      $d = & $data $e
      if ($e.Id -eq 4800) { [void]$out.Add(@{ ts = (& $ms $e); kind = "LOCK" }); continue }
      if (-not (& $isPerson $d["TargetUserName"]) -and $e.Id -eq 4624) { continue }
      $type = [int]("0" + $d["LogonType"])
      if ($type -notin 2, 7, 11) { continue }   # 2 = aan het toetsenbord, 7 = ontgrendelen, 11 = met opgeslagen gegevens
      $kind = if ($e.Id -eq 4625) { "FAIL" } elseif ($type -eq 7) { "UNLOCK" } else { "LOGON" }
      [void]$out.Add(@{ ts = (& $ms $e); kind = $kind })
    }
  } else {
    # zonder beveiligingslogboek: in- en uitloggen uit het systeemlogboek (ontgrendelen is dan niet te zien)
    foreach ($e in (& $read @{ LogName = "System"; ProviderName = "Microsoft-Windows-Winlogon"; Id = 7001, 7002 })) {
      [void]$out.Add(@{ ts = (& $ms $e); kind = $(if ($e.Id -eq 7001) { "LOGON" } else { "LOGOFF" }) }) }
  }
  return @{ events = @($out); secure = $secure }
}
