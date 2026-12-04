# AI4LUV birthday video

A ~60 s animation of the AI4LUV face: it wakes up on the original 2024 screen
(old eye frames, old mouths, old eSpeak voice), glitches into a redrawn face with
a smooth voice, wishes happy birthday, and asks what it should become next
(1. a new hull, 2. arms & legs, 3. more brain power).

Final render: `birthday.mp4`

## Layout
- `audio/build_audio.py` – generates all voice lines, lip-sync cues, the timeline and the
  master mix into `video/public/{master.wav,timeline.json}`. Edit lines/timing here.
- `video/src/Birthday.tsx` – the Remotion animation (face, robot, options, effects).
- `video/public/old_eyes/` – eye frames extracted from the original `move.npy`, as shown on screen.

## Rebuild
Tools (ignored by git) live in `tools/`:
```sh
# Piper (needs Python >= 3.9) + voices
python3.10 -m venv tools/venv && tools/venv/bin/pip install piper-tts
mkdir -p tools/voices && cd tools/voices
for ext in onnx onnx.json; do
  curl -sLO "https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/en_GB-alan-medium.$ext"
done
cd ../..
# Rhubarb lip sync
curl -sL -o tools/rhubarb.zip https://github.com/DanielSWolf/rhubarb-lip-sync/releases/download/v1.13.0/Rhubarb-Lip-Sync-1.13.0-Linux.zip
unzip -q tools/rhubarb.zip -d tools
```
Then:
```sh
cd audio && python3 build_audio.py      # needs pyttsx3 + numpy + espeak-ng + ffmpeg
cd ../video && npm install
npx remotion studio                     # live preview
npx remotion render Birthday out/birthday.mp4 --browser-executable=/usr/bin/google-chrome
```
