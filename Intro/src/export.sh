#!/bin/bash
set -euo pipefail
source production/venv/bin/activate
python src/cards.py 1920
python src/mix.py
swiftc -O src/render.swift -o production/render
python src/negative.py 0 2160 | production/render 1920 24 0 2160 | ffmpeg -hide_banner -loglevel warning -stats -f rawvideo -framerate 24 -video_size 1920x1080 -pixel_format rgba -i - -i production/mix.wav -map 0:v -map 1:a -c:v libx264 -crf 17 -preset fast -threads 6 -pix_fmt yuv420p -vf 'scale=out_color_matrix=bt709:out_range=tv' -colorspace bt709 -color_primaries bt709 -color_trc bt709 -c:a aac -b:a 192k -metadata title='The Last Human • Incident 041' -movflags +faststart -y release/Incident-041.mp4
ffmpeg -hide_banner -loglevel warning -i release/Incident-041.mp4 -vcodec libx264 -threads 6 -crf 21 -preset slow -pix_fmt yuv420p -vf scale=1280:720 -c:a copy -movflags +faststart -y ../public/film/briefing.mp4
cp release/Transcript.vtt ../public/film/briefing.vtt
