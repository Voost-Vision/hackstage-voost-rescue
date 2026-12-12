#!/usr/bin/env bash
# Din directorul festival, după cele două capturi Full HD proprii.
set -euo pipefail
for f in survol parc; do
 ffmpeg -y -loglevel error -xerror -threads 1 -filter_threads 1 -i "build/$f.mp4" -vf "scale=768:432:flags=lanczos" -an -c:v libx264 -threads 1 -preset fast -crf 25 -pix_fmt yuv420p -movflags +faststart "build/$f-temp.mp4"
 mv "build/$f-temp.mp4" "build/$f-mic.mp4"
 for g in "$f" "$f-mic"; do
  ffmpeg -loglevel error -xerror -threads 1 -i "build/$g.mp4" -an -f null -
  ffprobe -v error -show_entries stream=codec_name,width,height,nb_frames,duration,pix_fmt:format=size -of csv=p=0 "build/$g.mp4"
 done
done
for f in survol parc survol-mic parc-mic; do
 case "$f" in parc*) e=park;; *) e=festival;; esac
 python3 -B sectors/frames/frames.py "build/$f.mp4" --autorizat --editie "$e" --limita 12
done
python3 -B probe.py
