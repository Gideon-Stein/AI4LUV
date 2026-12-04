"""Build all voice lines, lip-sync cues, the timeline and the master mix.

Run with a Python that has pyttsx3 + numpy (the AI4LUV conda python):
    python3 build_audio.py
Writes ../video/public/{master.wav,timeline.json}.
"""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np
import pyttsx3

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
GEN = HERE / "gen"
GEN.mkdir(exist_ok=True)
PUB = ROOT / "video" / "public"
PIPER = ROOT / "tools" / "venv" / "bin" / "piper"
VOICE = ROOT / "tools" / "voices" / "en_GB-alan-medium.onnx"
RHUBARB = ROOT / "tools" / "Rhubarb-Lip-Sync-1.13.0-Linux" / "rhubarb"
SR = 22050


def run(cmd, **kw):
    subprocess.run(cmd, check=True, **kw)


def dur(path):
    with wave.open(str(path)) as w:
        return w.getnframes() / w.getframerate()


def old_voice(text, name):
    """Exactly what the original robot did: pyttsx3, rate 90, the (invalid -> default male) voice id."""
    out = GEN / f"{name}.raw.wav"
    e = pyttsx3.init()
    e.setProperty("rate", 90)
    e.setProperty("voice", "english_rp+f4+1")
    e.save_to_file(text, str(out))
    e.runAndWait()
    run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(out), "-ar", str(SR), "-ac", "1", str(GEN / f"{name}.wav")])
    return GEN / f"{name}.wav"


def new_voice(text, name, length=1.1):
    out = GEN / f"{name}.wav"
    run([str(PIPER), "-m", str(VOICE), "--length_scale", str(length), "-f", str(out)],
        input=text.encode(), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    return out


def lipsync(wav, text):
    txt = wav.with_suffix(".txt")
    txt.write_text(text)
    js = wav.with_suffix(".json")
    run([str(RHUBARB), "-q", "-f", "json", "-d", str(txt), "--extendedShapes", "GX", str(wav), "-o", str(js)])
    return json.loads(js.read_text())["mouthCues"]


def music_box(path):
    bpm = 170
    b = 60 / bpm
    N = {"G4": 392, "A4": 440, "B4": 493.9, "C5": 523.3, "D5": 587.3, "E5": 659.3, "F5": 698.5, "G5": 784}
    mel = [("G4", .75), ("G4", .25), ("A4", 1), ("G4", 1), ("C5", 1), ("B4", 2),
           ("G4", .75), ("G4", .25), ("A4", 1), ("G4", 1), ("D5", 1), ("C5", 2),
           ("G4", .75), ("G4", .25), ("G5", 1), ("E5", 1), ("C5", 1), ("B4", 1), ("A4", 2),
           ("F5", .75), ("F5", .25), ("E5", 1), ("C5", 1), ("D5", 1), ("C5", 3)]
    out = np.zeros(int(SR * (sum(d for _, d in mel) * b + 2)))
    t0 = 0
    for n, d in mel:
        f = N[n]
        t = np.arange(int(SR * 2.0)) / SR
        tone = (np.sin(2 * np.pi * f * t) + 0.4 * np.sin(4 * np.pi * f * t) + 0.15 * np.sin(2 * np.pi * 3.01 * f * t)) * np.exp(-t * 3.2)
        tone[:80] *= np.linspace(0, 1, 80)
        s = int(t0 * SR)
        e = min(len(out), s + len(tone))
        out[s:e] += tone[: e - s]
        t0 += d * b
    write_wav(path, out / np.abs(out).max() * 0.5)


def write_wav(path, x):
    with wave.open(str(path), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes((np.clip(x, -1, 1) * 32767).astype(np.int16).tobytes())


# ------------------------------------------------------------------ lines
OLD = "Hello darling. I slept for long."
NEW = {
    "back": "But I am coming back.",
    "bday": "Happy birthday, darling!",
    "q1": "I am able to adapt to your wishes.",
    "q2": "What do you want me to become?",
    "now": "Right now, I am just a little screen on a naked computer.",
    "o1": "Option one. A new hull.",
    "o2": "Option two. Arms and legs.",
    "o3": "Option three. More brain power.",
    "end": "The choice is yours.",
}

old = old_voice(OLD, "old")
but = old_voice("but", "but_full")
run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(but), "-af",
     "atrim=0:0.2,asetpts=N/SR/TB,aloop=loop=3:size=4400,acrusher=bits=4:mix=0.8,volume=1.2", str(GEN / "stut.wav")])
run(["ffmpeg", "-loglevel", "error", "-y", "-f", "lavfi", "-i", "anoisesrc=d=0.5:c=pink:a=0.25", "-af",
     "acrusher=bits=3,afade=t=in:d=0.05,afade=t=out:st=0.3:d=0.2", "-ar", str(SR), "-ac", "1", str(GEN / "noise.wav")])
music_box(GEN / "music.wav")

wavs = {k: new_voice(v, k) for k, v in NEW.items()}
cues = {k: lipsync(wavs[k], NEW[k]) for k in NEW}
D = {k: dur(w) for k, w in wavs.items()}
D["old"] = dur(old)

# ------------------------------------------------------------------ timeline (seconds)
T = {}
T["crtOn"] = 0.7
T["oldSpeak"] = 2.5
T["oldSpeakEnd"] = T["oldSpeak"] + D["old"]
T["glitchStart"] = T["oldSpeakEnd"] + 0.3
T["stut"] = T["glitchStart"] + 0.2
T["noise"] = T["glitchStart"] + 0.6
T["swapStart"] = T["glitchStart"] + 1.6
T["swapEnd"] = T["swapStart"] + 0.6
T["glitchEnd"] = T["swapEnd"] + 0.4
T["back"] = T["glitchEnd"] + 0.2
T["bday"] = T["back"] + D["back"] + 0.8
T["finale"] = T["bday"] + D["bday"] + 0.2
T["partyEnd"] = T["finale"] + 8.0
T["q1"] = T["partyEnd"] + 0.4
T["q2"] = T["q1"] + D["q1"] + 0.5
T["robotIn"] = T["q2"] + D["q2"] + 0.8
T["now"] = T["robotIn"] + 1.0
T["o1"] = T["now"] + D["now"] + 1.0
T["o2"] = T["o1"] + D["o1"] + 2.6
T["o3"] = T["o2"] + D["o2"] + 2.6
T["choice"] = T["o3"] + D["o3"] + 2.6
T["end"] = T["choice"] + 1.2
T["finish"] = T["end"] + D["end"] + 4.0

timeline = {"t": T, "dur": D, "cues": {k: {"start": T[k], "cues": cues[k]} for k in NEW}}
(PUB / "timeline.json").write_text(json.dumps(timeline, indent=1))

# ------------------------------------------------------------------ mix
inputs = [(old, T["oldSpeak"], 1.0), (GEN / "stut.wav", T["stut"], 1.0), (GEN / "noise.wav", T["noise"], 0.8),
          (GEN / "noise.wav", T["crtOn"], 0.35), (GEN / "music.wav", T["finale"], 0.55)]
inputs += [(wavs[k], T[k], 1.0) for k in NEW]
total = T["finish"]
mix = np.zeros(int(SR * (total + 1)))
for path, start, vol in inputs:
    with wave.open(str(path)) as w:
        assert w.getframerate() == SR, path
        x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32) / 32767
    if path.name == "music.wav":  # fade the tune out before the question
        fade_at = int(SR * (T["partyEnd"] + 0.6 - start))
        env = np.ones(len(x))
        env[fade_at:] = np.clip(1 - np.arange(len(x) - fade_at) / (SR * 1.2), 0, 1)
        x = x * env
    s = int(start * SR)
    mix[s : s + len(x)] += x[: len(mix) - s] * vol
mix = mix[: int(SR * total)]
write_wav(GEN / "mix.wav", mix / max(1e-6, np.abs(mix).max()) * 0.9)
run(["ffmpeg", "-loglevel", "error", "-y", "-i", str(GEN / "mix.wav"), "-af",
     f"afade=t=out:st={total - 1.5}:d=1.5,loudnorm=I=-16:TP=-1.5", "-ar", "48000", "-ac", "2", str(PUB / "master.wav")])
print(json.dumps({k: round(v, 2) for k, v in T.items()}, indent=0))
