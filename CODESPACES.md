# Roblox Reels in GitHub Codespaces

Renders the "In this town, everybody farts" reel in the cloud (no local machine, no GPU).

## 1. Open the codespace
- In GitHub: **Codespaces** → create from this repo (or `Code ▸ Open in Codespace`).
- Pick a machine. `.devcontainer/codespaces.json` defaults to **2 cores / 8 GB** (free-tier safe).
  - 1260 frames × software WebGL is slow on 2 cores. For a faster run use **4 cores / 16 GB**
    (a free account still has 120 core-hours/month; a 4-core machine consumes usage ~2× a 2-core one).
- The devcontainer runs `.devcontainer/setup.sh` automatically (ffmpeg, python deps, npm deps, chrome).

## 2. Verify (cheap, no render)
```bash
nproc && free -h                      # check resources
npm install && npx remotion --version
python3 -c "import kokoro, faster_whisper, soundfile, scipy, PIL; print('py ok')"
bash scripts/test_render.sh           # renders 3 frames only — confirms the whole chain
```

## 3. Run the full pipeline
```bash
bash scripts/build_cloud.sh          # auto-tunes concurrency to the machine, logs to out/build.log
```
Produces:
- `out/final/clean.mp4` — video + music/SFX, no captions
- `out/final/captioned.mp4` — the deliverable (captions burned in)
- `out/captions/captions_alpha.mov` + `captions_green.mp4` + `captions.json`
- `out/qa/` — QA report (black-frame / safe-zone checks)
- `audio/cues.md` — SFX event table

`build_cloud.sh` will **regenerate voice** with kokoro only if `story/voice/voice_t.wav` is missing
(the committed word clocks are reused otherwise). To force a fresh voice pass:
```bash
bash scripts/build_cloud.sh          # (no SKIP_VOICE)
```
To skip voice entirely and use committed word times:
```bash
SKIP_VOICE=1 bash scripts/build_cloud.sh
```

## 4. Grab the result
```bash
git add out/final out/captions out/qa audio/cues.md && git commit -m "reel output" && git push
# or download: right-click the file in the VS Code explorer ▸ Download
```

## Troubleshooting
- **`Failed to launch the browser`** — run `npx remotion browser ensure` once, or install
  `google-chrome-stable` via apt (setup.sh already adds the shared libs).
- **TTS fails** — optional; the pipeline falls back to the committed word clocks and a silent track.
- **OOM / timeout** — drop `--concurrency` (build script already caps at 16); on a 2-core box
  set `CONCURRENCY=2`.
- **Captions WARNING outside safe zone** — lower `--max-width` (0.62–0.64) in build_cloud.sh step 5.
