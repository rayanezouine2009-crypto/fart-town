#!/usr/bin/env bash
# Quick 5-still render to verify the whole chain (browser + software WebGL + three.js)
# in Codespaces before committing to the full 1260-frame job.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf out/test_stills; mkdir -p out/test_stills
# frames: hook, a mid example, the twist, the final question
node stills.mjs out/test_stills/t_ 0,60,300,600,900,1230 0.5
ls -lh out/test_stills
echo "smoke test OK: 6 stills in out/test_stills"
