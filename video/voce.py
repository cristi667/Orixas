"""Citește textul cu vocea Piper „Mihai” (CC0). Folosire: python voce.py motorina MODEL.onnx"""
import json, sys, wave
from piper import PiperVoice, SynthesisConfig
name, model = sys.argv[1:3]
voice = PiperVoice.load(model)
rate = voice.config.sample_rate
audio, cues, t = b"", [], 0.0
for line in json.load(open(name + ".json")):
    pcm = b"".join(c.audio_int16_bytes for c in voice.synthesize(line["say"], SynthesisConfig(length_scale=line.get("slow", 0.95))))
    d = len(pcm) / 2 / rate
    cues.append({"text": line["show"], "from": round(t, 3), "to": round(t + d, 3)})
    gap = int(rate * 0.18)
    audio += pcm + b"\0\0" * gap
    t += d + gap / rate
with wave.open(f"public/{name}.wav", "wb") as f:
    f.setnchannels(1); f.setsampwidth(2); f.setframerate(rate); f.writeframes(audio)
json.dump(cues, open(f"src/{name}.json", "w"), ensure_ascii=False, indent=1)
