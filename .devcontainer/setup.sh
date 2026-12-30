#!/usr/bin/env bash
# Setup for GitHub Codespaces: install system deps, Python packages, npm deps, and a Chromium for Remotion.
set -e
export DEBIAN_FRONTEND=noninteractive

echo "=== System packages ==="
apt-get update -qq
apt-get install -y -qq ffmpeg xdg-utils unzip wget git curl xvfb fonts-dejavu > /dev/null

echo "=== Python packages ==="
python3 -m pip install --upgrade pip
python3 -m pip install numpy soundfile scipy pillow faster-whisper

echo "=== Node/npm deps ==="
cd /root
cd - >/dev/null
npm install -g @remotion/cli
cd "$(dirname "$0")/.." || exit 1
npm install

echo "=== Chromium for Remotion (puppeteer) ==="
cd /root
cd - >/dev/null
npm install -g puppeteer
cd "$(dirname "$0")/.." || exit 1

echo "=== Fonts for captions ==="
fc-list | head -1 || true

echo "Setup complete."
