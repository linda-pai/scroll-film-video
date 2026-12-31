#!/usr/bin/env bash
# Rebuilds numbered.mp4: 288 frames at 24 fps, each showing its own number as
# ten vertical bars. Bar i is white when bit i of the frame number is set.
set -euo pipefail
cd "$(dirname "$0")"
ffmpeg -v error -y -f lavfi -i "color=black:s=640x360:r=24:d=12" \
  -vf "format=gray,geq=lum='255*mod(floor(N/pow(2\,floor(X/64)))\,2)'" \
  -c:v libx264 -x264-params keyint=1:min-keyint=1 -crf 20 -pix_fmt yuv420p numbered.mp4
