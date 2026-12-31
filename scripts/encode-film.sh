#!/usr/bin/env bash
# Makes every file the site needs from one clip.
#
#   npm run encode -- clip.mp4                        phones get the middle, cropped to 9:16
#   npm run encode -- clip.mp4 --portrait tall.mp4    phones get their own upright version (best)
#
# Smaller files: CRF=23 npm run encode -- clip.mp4   (higher = smaller and softer)
set -euo pipefail

input="${1:?Usage: npm run encode -- clip.mp4 [--portrait tall.mp4]}"
portrait_input="$input"
# Upright phones: crop the middle to 9:16, then fit 720 x 1280.
portrait_filter="crop=min(iw\,ih*9/16):ih,scale=720:-2"
if [[ "${2:-}" == "--portrait" ]]; then
  portrait_input="${3:?--portrait needs a file}"
  portrait_filter="scale=720:-2"
fi

out="$(cd "$(dirname "$0")/.." && pwd)/public/film"
mkdir -p "$out"

# keyint=1 makes every frame a keyframe, so any seek decodes exactly one frame.
# faststart puts the index at the front of the file.
encode() { # input, filter, crf, output
  ffmpeg -v error -stats -y -i "$1" -vf "$2" -c:v libx264 -x264-params keyint=1:min-keyint=1 \
    -preset slow -crf "$3" -pix_fmt yuv420p -an -movflags +faststart "$out/$4"
}

encode "$input" "scale=min(1920\,iw):-2" "${CRF:-20}" film_allkey.mp4
encode "$input" "scale=800:-2" "${CRF_MOBILE:-23}" film_allkey_mobile.mp4
encode "$portrait_input" "$portrait_filter" "${CRF_MOBILE:-23}" film_allkey_portrait.mp4

# Posters come from the finished encodes, so they match the first frame drawn.
ffmpeg -v error -y -i "$out/film_allkey.mp4" -frames:v 1 -q:v 3 "$out/poster.jpg"
ffmpeg -v error -y -i "$out/film_allkey_portrait.mp4" -frames:v 1 -q:v 3 "$out/poster_portrait.jpg"

ls -lh "$out" | awk 'NR > 1 { print $5 "\t" $9 }'

# Prove it: count the frames that are not keyframes. Must be 0.
for file in film_allkey film_allkey_mobile film_allkey_portrait; do
  others=$(ffprobe -v error -select_streams v -show_entries packet=flags -of csv=p=0 "$out/$file.mp4" | grep -vc '^K' || true)
  echo "$file: $others frames are not keyframes"
done
echo "Set film.fps in src/config.ts to: $(ffprobe -v error -select_streams v -show_entries stream=r_frame_rate -of csv=p=0 "$out/film_allkey.mp4")"
