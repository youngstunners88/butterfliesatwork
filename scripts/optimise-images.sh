#!/usr/bin/env bash
# Prepare owner photos before they go on the site.
#   - strips ALL metadata, including GPS location (nail photos may be taken at a home studio)
#   - fixes phone rotation, converts HEIC/PNG to sRGB JPEG, caps the long edge at 2400px
# next/image then serves responsive AVIF/WebP automatically.
#
# Usage: scripts/optimise-images.sh <photo-or-folder> [...]
#   Files are rewritten IN PLACE as .jpg (originals ending .heic/.png are kept beside them).
#   Run it on photos already placed under public/images/, or on a folder before uploading in /keystatic.
set -euo pipefail
command -v magick >/dev/null || { echo "ImageMagick (magick) is required"; exit 1; }
[ $# -gt 0 ] || { echo "usage: $0 <photo-or-folder> [...]"; exit 1; }

process() {
  local in="$1" out="${1%.*}.jpg"
  magick "$in" -auto-orient -colorspace sRGB -resize '2400x2400>' -strip -quality 82 -sampling-factor 4:2:0 -interlace JPEG "$out.tmp.jpg"
  mv "$out.tmp.jpg" "$out"
  if magick identify -verbose "$out" | grep -qi 'exif:GPS'; then echo "WARNING: GPS still present in $out"; exit 1; fi
  printf '%-70s %s\n' "$out" "$(magick identify -format '%wx%h %b' "$out")"
}

for target in "$@"; do
  if [ -d "$target" ]; then
    find "$target" -type f \( -iname '*.jpg' -o -iname '*.jpeg' -o -iname '*.png' -o -iname '*.heic' -o -iname '*.webp' \) -print0 |
      while IFS= read -r -d '' f; do process "$f"; done
  else
    process "$target"
  fi
done
echo "done: metadata (incl. GPS) stripped"
