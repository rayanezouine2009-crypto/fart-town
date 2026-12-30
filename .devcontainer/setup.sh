#!/usr/bin/env bash
# GitHub Codespaces / Linux setup for the Roblox Reels pipeline.
set -e
export DEBIAN_FRONTEND=noninteractive
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "=== CPU / RAM ==="
echo "cores: $(nproc)"; free -h | head -2

echo "=== System packages (ffmpeg + fonts + chrome deps) ==="
if command -v apt-get >/dev/null 2>&1; then
  apt-get update -qq
  apt-get install -y -qq ffmpeg unzip wget curl xvfb fonts-dejavu-core fonts-dejavu-core x11-apps > /dev/null 2>&1 || true
  # Chrome/Chromium deps needed by Remotion's headless browser
  apt-get install -y -qq libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
    libxkbcommon0 libxcomposite1 libxdamage1 libxrandr2 libgbm1 libasound2 \
    libpango-1.0-0 libcairo2 libxshmfence1 libgl1 libegl1 > /dev/null 2>&1 || true
fi

echo "=== Python packages ==="
python3 -m pip install --upgrade pip >/dev/null 2>&1 || true
python3 -m pip install -r "$ROOT/requirements.txt" 2>&1 | tail -3 || echo "[setup] some python pkgs failed (voice optional)"

echo "=== Node / npm deps ==="
cd "$ROOT"
npm install 2>&1 | tail -5
npx remotion --version || true

echo "=== Headless Chromium for Remotion ==="
# Remotion downloads its own chrome-headless-shell under node_modules on Linux; verify the path.
node -e "
const p=require('path');
const c=['./node_modules/remotion/chrome-headless-shell-linux-x64/chrome-headless-shell-linux-x64/chrome-headless-shell',
         './node_modules/chrome-headless-shell/chrome-headless-shell-linux-x64/chrome-headless-shell'];
const fs=require('fs');
for(const f of c){ if(fs.existsSync(f)){console.log('chrome:',f);process.exit(0)} }
console.log('chrome: not found under node_modules yet (Remotion fetches on first render)');
"
command -v google-chrome >/dev/null 2>&1 && echo "google-chrome: $(command -v google-chrome)"
command -v chromium >/dev/null 2>&1 && echo "chromium: $(command -v chromium)"

echo "=== Fonts for captions ==="
fc-list 2>/dev/null | grep -i "DejaVuSans-Bold" | head -1 || echo "DejaVuSans-Bold font not found"

echo "=== Resource summary for render tuning ==="
CORES=$(nproc); echo "suggested CONCURRENCY for Remotion: $CORES"
echo "Setup complete."
