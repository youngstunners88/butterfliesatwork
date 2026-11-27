#!/usr/bin/env bash
# Regenerates the clearly-labelled PLACEHOLDER images (never real product photos).
# Paths follow Keystatic's layout so the editor never has to rename files:
#   collections: public/images/products/<slug>/images/<n>/src.jpg, public/images/gallery/<id>/image.jpg
#   singletons:  public/images/nails/services/<n>/image.jpg, public/images/brand/heroImage.jpg
set -euo pipefail
cd "$(dirname "$0")/.."
mk() { # path w h c1 c2 label
  mkdir -p "$(dirname "$1")"
  magick -size "$2x$3" "gradient:$4-$5" \
    \( -size "$2x$3" xc:none -fill 'rgba(255,255,255,0.55)' -draw "circle $(( $2/2 )),$(( $3/2 - 40 )) $(( $2/2 + 70 )),$(( $3/2 - 40 ))" \) -composite \
    -gravity center -fill '#2B2320' -pointsize $(( $2/22 )) -annotate +0+70 "$6" \
    -fill '#6B5D57' -pointsize $(( $2/36 )) -annotate +0+$(( 70 + $2/14 )) "Placeholder - real photo coming" \
    -quality 78 -strip "$1"
}
P=public/images
mk $P/brand/heroImage.jpg 1600 1200 '#F3DFE3' '#F6EDE6' 'Hero photo'
for n in sunset-stack:'#F6D9B8':'#F3DFE3' ocean-charm:'#DCE7EA':'#F6EDE6' blush-anklet:'#F3DFE3':'#FFFBF7' bedazzled-tumbler:'#EFE3F3':'#F6EDE6' custom-name-bracelet:'#F6E7C8':'#F3DFE3'; do
  IFS=: read -r s a b <<<"$n"
  mk $P/products/$s/images/0/src.jpg 1200 1500 "$a" "$b" "${s//-/ }"
  mk $P/products/$s/images/1/src.jpg 1200 1500 "$b" "$a" "${s//-/ } (2)"
done
i=0; for s in gel-overlay acrylic-full-set nail-art-add-on gel-pedicure soak-off-refresh; do mk $P/nails/services/$i/image.jpg 1200 1200 '#F3DFE3' '#E3EBE5' "${s//-/ }"; i=$((i+1)); done
i=0; for c in beaded beaded beaded custom custom custom nails nails nails events events events; do
  i=$((i+1)); id=$c-$(printf %02d $i)
  mk $P/gallery/$id/image.jpg 1200 $(( i % 2 ? 1500 : 1200 )) '#F6EDE6' "$( [ $c = nails ] && echo '#F3DFE3' || echo '#F6E7C8')" "$c $i"
done
echo "placeholders written"
