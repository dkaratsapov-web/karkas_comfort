# Автонастройка всех 20 репозиториев (без energo) в C:\Projects\ и 5-минутной синхронизации на Windows
# Запуск в PowerShell:
#   irm https://raw.githubusercontent.com/dkaratsapov-web/karkas_comfort/claude/karkas-comfort-redesign-0zy3xi/docs/scripts/win-sync-setup.ps1 | iex

$ErrorActionPreference = "Stop"
$Root = "C:\Projects"
$SyncDir = Join-Path $Root "_sync"
$SyncScript = Join-Path $SyncDir "repos-sync.ps1"
$LogFile = Join-Path $SyncDir "repos-sync.log"

Write-Host "=== 1/4 Настройка Git ===" -ForegroundColor Cyan
git config --global user.name "dkaratsapov-web"
git config --global user.email "290947225+dkaratsapov-web@users.noreply.github.com"
git config --global pull.ff only
git config --global fetch.prune true
git config --global push.autosetupremote true
git config --global rerere.enabled true
git config --global rebase.autoStash true
git config --global alias.sync "!git fetch --prune origin && git pull --rebase --autostash"

# Проверяем, настроен ли SSH на Windows; если нет — используем HTTPS
$UseSsh = $false
try {
  $sshOut = & ssh -o BatchMode=yes -o ConnectTimeout=5 -T git@github.com 2>&1 | Out-String
  if ($sshOut -match "successfully authenticated") { $UseSsh = $true }
} catch {}

if ($UseSsh) {
  Write-Host "SSH к GitHub работает — клонируем по SSH." -ForegroundColor Green
} else {
  Write-Host "SSH на ПК не настроен — клонируем по HTTPS (Git Credential Manager)." -ForegroundColor Yellow
}

Write-Host "=== 2/4 Клонирование всех 20 репозиториев в $Root (без energo) ===" -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path $Root, $SyncDir | Out-Null

$Repos = @(
  "-school_dmitrovsky",
  "-tourism",
  "12345",
  "agregator-remont",
  "ai-assist",
  "ai-cat",
  "am-concept",
  "assistant",
  "avto_korea",
  "bot_analitik",
  "bot_svo",
  "classtrade",
  "jet_fitness",
  "karkas_comfort",
  "kaspack",
  "landing",
  "sfera",
  "soroka_bot",
  "taller",
  "zona-remonta"
)

foreach ($r in $Repos) {
  $dest = Join-Path $Root $r
  if (Test-Path (Join-Path $dest ".git")) {
    Write-Host "[OK]    $r (уже скачан)" -ForegroundColor DarkGray
  } else {
    $url = if ($UseSsh) { "git@github.com:dkaratsapov-web/$r.git" } else { "https://github.com/dkaratsapov-web/$r.git" }
    Write-Host "[CLONE] $r..." -ForegroundColor Green
    git clone -- $url $dest
  }
}

Write-Host "=== 3/4 Создание скрипта автосинхронизации $SyncScript ===" -ForegroundColor Cyan
@'
$Root = "C:\Projects"
$Log = "C:\Projects\_sync\repos-sync.log"
$Lock = Join-Path $env:TEMP "repos-sync-win.lock"

if (Test-Path $Lock) {
  $age = (Get-Date) - (Get-Item $Lock).LastWriteTime
  if ($age.TotalMinutes -lt 4) { exit 0 }
}
New-Item -ItemType File -Force -Path $Lock | Out-Null

function Write-Log($msg) {
  $line = "[{0}] {1}" -f (Get-Date -Format "yyyy-MM-dd HH:mm:ss"), $msg
  Add-Content -Path $Log -Value $line -Encoding UTF8
}

try {
  if ((Test-Path $Log) -and ((Get-Content $Log).Count -gt 600)) {
    (Get-Content $Log -Tail 300) | Set-Content -Path $Log -Encoding UTF8
  }

  Get-ChildItem -Path $Root -Directory | ForEach-Object {
    $repo = $_.FullName
    if (-not (Test-Path (Join-Path $repo ".git"))) { return }
    $name = $_.Name
    $branch = (git -C $repo rev-parse --abbrev-ref HEAD 2>$null)
    if (-not $branch -or $branch -eq "HEAD") { return }

    git -C $repo fetch --quiet --prune origin 2>$null
    if ($LASTEXITCODE -ne 0) { Write-Log "ERROR [$name]: fetch failed"; return }

    git -C $repo rev-parse --verify "origin/$branch" 2>$null | Out-Null
    if ($LASTEXITCODE -ne 0) { return }

    $behind = [int](git -C $repo rev-list --count "HEAD..origin/$branch" 2>$null)
    $ahead  = [int](git -C $repo rev-list --count "origin/$branch..HEAD" 2>$null)
    $dirty  = @(git -C $repo status --porcelain 2>$null).Count

    if ($behind -eq 0) { return }
    elseif ($dirty -gt 0) { Write-Log "HOLD [$name]: +$behind on $branch, skipped (dirty=$dirty)" }
    elseif ($ahead -gt 0) { Write-Log "HOLD [$name]: diverged on $branch (ahead=$ahead, behind=$behind)" }
    else {
      git -C $repo pull --ff-only --quiet origin $branch 2>$null
      if ($LASTEXITCODE -eq 0) {
        $sha = (git -C $repo rev-parse --short HEAD 2>$null)
        Write-Log "PULLED [$name]: +$behind -> $branch@$sha"
      } else {
        Write-Log "ERROR [$name]: pull --ff-only failed on $branch"
      }
    }
  }
} finally {
  Remove-Item -Force -ErrorAction SilentlyContinue $Lock
}
'@ | Set-Content -Path $SyncScript -Encoding UTF8

Write-Host "=== 4/4 Регистрация задачи в Планировщике Windows (каждые 5 минут, скрыто) ===" -ForegroundColor Cyan
$TaskName = "DKaratsapovReposSync"
$Action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$SyncScript`""
$Trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(1) -RepetitionInterval (New-TimeSpan -Minutes 5) -RepetitionDuration (New-TimeSpan -Days 3650)
$Settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -StartWhenAvailable -ExecutionTimeLimit (New-TimeSpan -Minutes 4)

Unregister-ScheduledTask -TaskName $TaskName -Confirm:$false -ErrorAction SilentlyContinue
Register-ScheduledTask -TaskName $TaskName -Action $Action -Trigger $Trigger -Settings $Settings -Description "Автосинхронизация всех git-репозиториев в C:\Projects каждые 5 минут" | Out-Null

Write-Host ""
Write-Host "=== ГОТОВО! Все 20 репозиториев в $Root и автосинхронизация каждые 5 минут включены! ===" -ForegroundColor Green
Write-Host "Лог синхронизации: $LogFile"
