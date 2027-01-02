# Videouri Orixas

Reel-uri 1080×1920 făcute cu Remotion. Vocea gratuită este Piper `ro_RO-mihai-medium` (CC0).

1. Textul stă în `motorina.json`: `say` e cum se pronunță, `show` e subtitrarea.
2. `python voce.py motorina ro_RO-mihai-medium.onnx` face `public/motorina.wav` și timpii din `src/motorina.json` (`pip install piper-tts`).
3. `npm install && npm run render` face `out/motorina.mp4`.

`src/sablon.tsx` are piesele comune: culori, subtitrări, pixul roșu, sigla.

## Reels fără voce

`src/Reels.tsx` are cinci clipuri (`Factura`, `Tva`, `Orixas`, `Contract`, `Urmarire`), tăiate pe ritm la 120 BPM. `python muzica.py` face fundalul sonor, sintetizat de noi, fără drepturi de la terți. `sh randare.sh` scrie clipurile finale în `out/gata-*.mp4`.
