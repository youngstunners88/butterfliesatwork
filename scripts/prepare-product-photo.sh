#!/usr/bin/env bash
# Prepare owner photos for the catalogue.
# Phone screenshots carry grey letterbox bands. Trimming by colour fails on their gradient,
# so we detect content from EDGES instead: the bbox of everything with a visible edge is the photo.
# Then: cap the long edge, strip EXIF/GPS, gentle warm lift, save an optimised JPG.
# Usage: scripts/prepare-product-photo.sh <in> <out.jpg>
set -euo pipefail

in="$1"
out="$2"
mkdir -p "$(dirname "$out")"

tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT

ow=$(magick identify -format '%w' "$in")
oh=$(magick identify -format '%h' "$in")

# Bounding box of edges => the actual photo content. "WxH+X+Y"
bbox=$(magick "$in" -colorspace Gray -edge 1 -threshold 12% -fuzz 1% -format '%@' info: 2>/dev/null || echo "")

crop=()
if [[ "$bbox" =~ ^([0-9]+)x([0-9]+)\+([0-9]+)\+([0-9]+)$ ]]; then
  w="${BASH_REMATCH[1]}"; h="${BASH_REMATCH[2]}"
  x="${BASH_REMATCH[3]}"; y="${BASH_REMATCH[4]}"
  # keep a small margin so nothing is clipped, and ignore useless slivers
  pad=8
  x=$(( x > pad ? x - pad : 0 ))
  y=$(( y > pad ? y - pad : 0 ))
  w=$(( x + w + pad > ow ? ow - x : w + pad * 2 ))
  h=$(( y + h + pad > oh ? oh - y : h + pad * 2 ))
  if [ "$w" -gt $(( ow / 3 )) ] && [ "$h" -gt $(( oh / 3 )) ]; then
    crop=(-crop "${w}x${h}+${x}+${y}" +repage)
  fi
fi

magick "$in" "${crop[@]}" -auto-orient -resize '1600x1600>' -strip \
  -colorspace sRGB -modulate 100,106,100 -unsharp 0x0.7+0.6+0.02 \
  -quality 86 -sampling-factor 4:2:0 "$out"

echo "$(basename "$out")  $(magick identify -format '%wx%h' "$out")"
