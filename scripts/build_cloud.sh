#!/usr/bin/env bash
# Resource-aware full pipeline for GitHub Codespaces (Linux cloud).
# Auto-tunes concurrency to the machine, skips regenerating assets that already exist,
# and logs each step to out/build.log so work can be resumed after an interruption.
#
#   bash scripts/build_cloud.sh          # run the whole chain
#   SKIP_VOICE=1 bash scripts/build_cloud.sh   # never regenerate voice (use committed words.json)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
PY="${PYTHON:-python3}"; VOICE="${VOICE:-af_heart}"; SPEED="${SPEED:-1.3}"
SCALE="${SCALE:-1.3333}"; COMP="${COMP:-HatTown}"; FRAMES="${FRAMES:-1260}"

# --- resource-aware concurrency (software WebGL is slow; cap by cores) ---
CORES="$(nproc 2>/dev/null || echo 4)"
CONC="${CONCURRENCY:-$CORES}"
[ "$CONC" -gt 16 ] && CONC=16          # keep software GL stable
[ "$CONC" -lt 2 ] && CONC=2
echo "[$0] cores=$CORES concurrency=$CONC (cap 16) ram:"; free -h | sed -n '2p'
mkdir -p story/voice audio out/captions out/final out/qa out/frames
LOG="out/build.log"; : > "$LOG"
log(){ echo "$*" | tee -a "$LOG"; }

# --- locate a headless Chromium (Remotion's own, or system) ---
CHROME=""
for c in \
  ./node_modules/remotion/chrome-headless-shell-linux-x64/chrome-headless-shell-linux-x64/chrome-headless-shell \
  ./node_modules/chrome-headless-shell/chrome-headless-shell-linux-x64/chrome-headless-shell \
  /usr/bin/google-chrome /usr/bin/chromium /usr/bin/chromium-browser; do
  [ -x "$c" ] && CHROME="$c" && break
done
if [ -n "$CHROME" ]; then log "[$0] chrome: $CHROME"; else log "[$0] chrome: using Remotion auto-download"; fi

echo "=== STEP 1/7 voice + word times ==="
if [ ! -f story/voice/voice_t.wav ] || [ -z "${SKIP_VOICE:-}" ]; then
  log "1a tts.py ($VOICE $SPEED)"
  "$PY" scripts/tts.py "$VOICE" "$SPEED" story/voice/voice.wav 2>>"$LOG" || log "1a TTS failed (optional)"
  if [ -f story/voice/voice.wav ]; then
    ffmpeg -y -v error -i story/voice/voice.wav -af "silenceremove=stop_periods=-1:stop_duration=0.28:stop_threshold=-45dB:stop_silence=0.22" -ar 48000 story/voice/voice_t.wav
    log "1b words.py (faster-whisper)"
    "$PY" scripts/words.py 2>>"$LOG" || log "1b word alignment failed (optional)"
    cp story/voice/words.json src/hat/words.json
    log "synced src/hat/words.json"
  else
    log "1 no fresh TTS; reusing committed story/voice/words.json"
  fi
else
  log "1 skipped (SKIP_VOICE=1); using committed words.json"
fi
# ensure both word files agree with the committed clock if tts was skipped
[ -f story/voice/words.json ] && cp -f story/voice/words.json src/hat/words.json 2>/dev/null || true

echo "=== STEP 2/7 sound bed ==="
for n in numbers-bgm in-this-town-huss huss-huss-huss; do
  [ -f "audio/$n.wav" ] || ffmpeg -y -v error -i "assets/audio/$n.mp3" -ac 2 -ar 48000 "audio/$n.wav"
done
log "3 mix.py"; "$PY" scripts/mix.py 2>>"$LOG" || log "mix.py failed (optional)"
if [ -f audio/mix_raw.wav ]; then
  ffmpeg -y -v error -i audio/mix_raw.wav -af "loudnorm=I=-14:TP=-1.5:LRA=11" -ar 48000 audio/mix.wav
  log "mix.wav mastered to -14 LUFS"
else
  log "no mix_raw.wav; building silent track for encode"
  ffmpeg -y -v error -f lavfi -i "anullsrc=r=48000:cl=stereo" -t 42 -acodec pcm_s16le audio/mix.wav
fi

echo "=== STEP 3/7 frames (software GL, $CONC-way) ==="
rm -rf out/frames; mkdir -p out/frames
BROWSER_FLAG=""
[ -n "$CHROME" ] && BROWSER_FLAG="--browser-executable $CHROME"
log "4 remotion render $COMP ($CHROME)"
# shellcheck disable=SC2086
npx remotion render src/index.ts "$COMP" out/frames \
  --sequence --image-format=jpeg --jpeg-quality=95 --scale "$SCALE" --gl=swangle \
  --concurrency "$CONC" --timeout 240000 $BROWSER_FLAG 2>&1 | tee -a "$LOG"
NF=$(ls out/frames | wc -l)
log "render produced $NF frames"
[ "$NF" -ge "$FRAMES" ] || log "WARNING: only $NF/$FRAMES frames"

echo "=== STEP 4/7 encode clean.mp4 ==="
ffmpeg -y -v error -framerate 30 -i out/frames/element-%04d.jpeg -i audio/mix.wav \
  -map 0:v:0 -map 1:a:0 -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p \
  -c:a aac -b:a 256k -shortest -movflags +faststart out/final/clean.mp4
log "clean.mp4 encoded"

echo "=== STEP 5/7 captions ==="
W=$(ffprobe -v error -select_streams v:0 -show_entries stream=width -of csv=p=0 out/final/clean.mp4)
H=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 out/final/clean.mp4)
log "6 captions.py ${KEYS:+--keys \"$KEYS\"}"
"$PY" scripts/captions.py story/voice/words.json out/captions --w "$W" --h "$H" --frames "$FRAMES" \
  --max-width 0.64 ${KEYS:+--keys "$KEYS"} 2>&1 | tee -a "$LOG" || log "captions failed"
if [ -f out/captions/captions_alpha.mov ]; then
  ffmpeg -y -v error -i out/final/clean.mp4 -i out/captions/captions_alpha.mov \
    -filter_complex "[0:v][1:v]overlay=format=auto" -map 0:a:0 \
    -c:v libx264 -crf 16 -preset slow -pix_fmt yuv420p -c:a copy -movflags +faststart out/final/captioned.mp4
  log "captioned.mp4 assembled"
else
  log "WARNING: no caption alpha; copying clean.mp4 as captioned"
  cp out/final/clean.mp4 out/final/captioned.mp4
fi

echo "=== STEP 6/7 QA ==="
"$PY" scripts/short_qa.py out/final/captioned.mp4 out/qa 2>&1 | tee -a "$LOG" | head -8 || log "QA failed"

echo "=== DONE ==="
ls -lh out/final/
log "final: out/final/captioned.mp4"
