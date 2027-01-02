#!/bin/sh
# Randează Reels-urile: sh randare.sh [browser]
mkdir -p out
for id in ${REELS:-Factura Tva Orixas Contract Urmarire}; do
  npx remotion render "${BUNDLE:-src/index.ts}" "$id" "out/reel-$id.mp4" --crf 18 --concurrency 4 --log error ${1:+--browser-executable "$1"}
done
# Volumul obișnuit pentru telefon: -14 LUFS.
for id in ${REELS:-Factura Tva Orixas Contract Urmarire}; do
  ffmpeg -y -v error -i "out/reel-$id.mp4" -c:v copy -af loudnorm=I=-14:TP=-1.5:LRA=7 -ar 48000 -c:a aac -b:a 192k -movflags +faststart "out/gata-$id.mp4"
done
