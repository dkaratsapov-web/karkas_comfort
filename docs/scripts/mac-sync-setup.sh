#!/bin/zsh
set -euo pipefail
setopt NULL_GLOB

echo "=== 1/4 Настройка SSH (порт 443 против троттлинга) и Git ==="
mkdir -p "$HOME/.ssh"
chmod 700 "$HOME/.ssh"
if ! grep -q "HostName ssh.github.com" "$HOME/.ssh/config" 2>/dev/null; then
  tmp_cfg="$(mktemp)"
  cat > "$tmp_cfg" <<'SSHEOF'
Host github.com
  HostName ssh.github.com
  Port 443
  User git
  AddKeysToAgent yes
  UseKeychain yes
  IdentityFile ~/.ssh/id_ed25519_github
  IdentitiesOnly yes
  ServerAliveInterval 15
  ServerAliveCountMax 6
  StrictHostKeyChecking accept-new

SSHEOF
  [ -f "$HOME/.ssh/config" ] && cat "$HOME/.ssh/config" >> "$tmp_cfg"
  mv "$tmp_cfg" "$HOME/.ssh/config"
  chmod 600 "$HOME/.ssh/config"
fi

git config --global user.name "dkaratsapov-web"
git config --global user.email "290947225+dkaratsapov-web@users.noreply.github.com"
git config --global pull.ff only
git config --global fetch.prune true
git config --global push.autosetupremote true
git config --global rerere.enabled true
git config --global rebase.autoStash true
git config --global alias.sync '!f() { git fetch --prune origin && git pull --rebase --autostash; }; f'
git config --global alias.sync-all '!~/.local/bin/repos-sync.sh --status'

echo "=== 2/4 Установка скрипта автосинхронизации ~/.local/bin/repos-sync.sh ==="
mkdir -p "$HOME/.local/bin" "$HOME/.local/state" "$HOME/Library/LaunchAgents"

cat > "$HOME/.local/bin/repos-sync.sh" <<'SYNCEOF'
#!/bin/zsh
export PATH="/opt/homebrew/bin:/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin"
setopt NULL_GLOB

ROOT="$HOME/Projects"
LOG="$HOME/.local/state/repos-sync.log"
LOCK="/tmp/repos-sync.lockdir"
MODE="${1:-sync}"

mkdir -p "$(dirname "$LOG")"
ts() { date '+%Y-%m-%d %H:%M:%S'; }
log() { echo "[$(ts)] $*" >> "$LOG"; }

if [ "$MODE" = "--status" ]; then
  for repo in "$ROOT"/*; do
    [ -d "$repo/.git" ] || continue
    name="$(basename -- "$repo")"
    branch="$(git -C "$repo" symbolic-ref --short HEAD 2>/dev/null || echo 'HEAD')"
    dirty="$(git -C "$repo" status --porcelain | wc -l | tr -d ' ')"
    behind="$(git -C "$repo" rev-list --count "HEAD..origin/${branch}" 2>/dev/null || echo '?')"
    ahead="$(git -C "$repo" rev-list --count "origin/${branch}..HEAD" 2>/dev/null || echo '?')"
    echo "$name | branch=$branch | ahead=$ahead behind=$behind dirty=$dirty"
  done
  exit 0
fi

if ! mkdir "$LOCK" 2>/dev/null; then
  exit 0
fi
trap 'rmdir "$LOCK" 2>/dev/null || true' EXIT

if [ -f "$LOG" ] && [ "$(wc -l < "$LOG")" -gt 600 ]; then
  tail -n 300 "$LOG" > "${LOG}.tmp" && mv "${LOG}.tmp" "$LOG"
fi

for repo in "$ROOT"/*; do
  [ -d "$repo/.git" ] || continue
  name="$(basename -- "$repo")"
  branch="$(git -C "$repo" rev-parse --abbrev-ref HEAD 2>/dev/null || echo 'HEAD')"
  [ "$branch" = "HEAD" ] && continue

  if ! git -C "$repo" fetch --quiet --prune origin 2>>"$LOG"; then
    log "ERROR [$name]: git fetch failed"
    continue
  fi

  git -C "$repo" rev-parse --verify "origin/${branch}" >/dev/null 2>&1 || continue

  behind="$(git -C "$repo" rev-list --count "HEAD..origin/${branch}" 2>/dev/null || echo 0)"
  ahead="$(git -C "$repo" rev-list --count "origin/${branch}..HEAD" 2>/dev/null || echo 0)"
  dirty="$(git -C "$repo" status --porcelain | wc -l | tr -d ' ')"

  if [ "$behind" -eq 0 ]; then
    continue
  elif [ "$dirty" -gt 0 ]; then
    log "HOLD [$name]: +${behind} on ${branch}, skipped (dirty=${dirty})"
  elif [ "$ahead" -gt 0 ]; then
    log "HOLD [$name]: diverged on ${branch} (ahead=${ahead}, behind=${behind})"
  elif git -C "$repo" pull --ff-only --quiet origin "$branch" 2>>"$LOG"; then
    sha="$(git -C "$repo" rev-parse --short HEAD)"
    log "PULLED [$name]: +${behind} -> ${branch}@${sha}"
  else
    log "ERROR [$name]: pull --ff-only failed on ${branch}"
  fi
done
SYNCEOF

chmod +x "$HOME/.local/bin/repos-sync.sh"

echo "=== 3/4 Подключение фоновой синхронизации каждые 5 минут (launchd) ==="
PLIST="$HOME/Library/LaunchAgents/com.dkaratsapov.repos-sync.plist"
cat > "$PLIST" <<PLISTEOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key>
  <string>com.dkaratsapov.repos-sync</string>
  <key>ProgramArguments</key>
  <array>
    <string>/bin/zsh</string>
    <string>${HOME}/.local/bin/repos-sync.sh</string>
  </array>
  <key>StartInterval</key>
  <integer>300</integer>
  <key>RunAtLoad</key>
  <true/>
  <key>StandardOutPath</key>
  <string>${HOME}/.local/state/repos-sync.stdout.log</string>
  <key>StandardErrorPath</key>
  <string>${HOME}/.local/state/repos-sync.stderr.log</string>
</dict>
</plist>
PLISTEOF

launchctl unload "$PLIST" 2>/dev/null || true
launchctl load -w "$PLIST"

echo "=== 4/4 Быстрое клонирование всех 20 репозиториев в ~/Projects (без energo, --depth 1) ==="
mkdir -p "$HOME/Projects"
REPOS=(
  12345
  ai-assist
  am-concept
  assistant
  bot_analitik
  bot_svo
  classtrade
  jet_fitness
  soroka_bot
  zona-remonta
  kaspack
  ai-cat
  -tourism
  landing
  agregator-remont
  taller
  avto_korea
  -school_dmitrovsky
  sfera
  karkas_comfort
)

clone_resumable() {
  local url="$1"
  local dest="$2"
  rm -rf "$dest"
  if ! GIT_TERMINAL_PROMPT=0 caffeinate -i git -c http.version=HTTP/1.1 -c http.postBuffer=524288000 -c http.lowSpeedLimit=500 -c http.lowSpeedTime=120 clone --depth 1 --filter=blob:none --no-checkout -- "$url" "$dest"; then
    return 1
  fi
  if ! git -C "$dest" rev-parse --verify HEAD >/dev/null 2>&1; then
    return 0
  fi
  local attempt
  for attempt in 1 2 3 4 5; do
    if GIT_TERMINAL_PROMPT=0 caffeinate -i git -C "$dest" -c http.version=HTTP/1.1 -c http.postBuffer=524288000 -c http.lowSpeedLimit=500 -c http.lowSpeedTime=120 checkout -f HEAD; then
      return 0
    fi
    echo "[RESUME] попытка $attempt/5 для $(basename -- "$dest")..."
    sleep 3
  done
  return 1
}

FAILED=()
for r in "${REPOS[@]}"; do
  dest="$HOME/Projects/$r"
  if [ -d "$dest/.git" ]; then
    echo "[OK]    $r (уже скачан)"
    continue
  fi
  rm -rf "$dest"
  echo "[CLONE] $r (HTTPS)..."
  if GIT_TERMINAL_PROMPT=0 caffeinate -i git -c http.version=HTTP/1.1 -c http.postBuffer=524288000 -c http.lowSpeedLimit=500 -c http.lowSpeedTime=120 clone --depth 1 -- "https://github.com/dkaratsapov-web/${r}.git" "$dest"; then
    git -C "$dest" remote set-url origin "git@github.com:dkaratsapov-web/${r}.git"
  elif echo "[RESUME] $r (HTTPS с докачкой)..." && clone_resumable "https://github.com/dkaratsapov-web/${r}.git" "$dest"; then
    git -C "$dest" remote set-url origin "git@github.com:dkaratsapov-web/${r}.git"
  elif echo "[RETRY] $r (SSH:443)..." && clone_resumable "git@github.com:dkaratsapov-web/${r}.git" "$dest"; then
    :
  else
    echo "[FAIL]  $r (не удалось скачать, продолжим дальше)"
    rm -rf "$dest"
    FAILED+=("$r")
  fi
done

echo ""
echo "=== ГОТОВО: статус скачанных репозиториев ==="
"$HOME/.local/bin/repos-sync.sh" --status
if [ "${#FAILED[@]}" -gt 0 ]; then
  echo ""
  echo "Не докачались (${#FAILED[@]}): ${FAILED[*]}"
  echo "Перезапусти ту же команду — скрипт докачает только их."
fi
