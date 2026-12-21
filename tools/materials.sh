#!/usr/bin/env bash
set -euo pipefail
# Source folders contain the CC0 1k maps listed in public/CREDITS.md.
# Combine each XY tangent-space normal, a scalar albedo and surface roughness.
# Store roughness in a separate three-channel map for the specular lobe on
# paving, asphalt and plaster. Data maps are linear.
src=${1:?Path to the source material JPGs}
mkdir -p public/world
pack(){
 local a="$1" b="$2"
 magick \( "$src/$a-nor_gl.jpg" -channel R -separate +channel \) \( "$src/$a-nor_gl.jpg" -channel G -separate +channel \) \( "$src/$a-Diffuse.jpg" -colorspace Gray \) -combine -set colorspace sRGB -sampling-factor 4:4:4 -quality 91 public/world/"$b".jpg
}
pack worn_asphalt asphalt
pack cracked_concrete paving
pack grey_plaster plaster
magick "$src"/{worn_asphalt,cracked_concrete,grey_plaster}-Rough.jpg -colorspace Gray -resize 512x512 -combine -set colorspace sRGB -sampling-factor 4:4:4 -quality 85 public/world/rough.jpg
pack terrazzo_tiles terrazzo
pack fine_grained_wood wood
pack denim_fabric_06 weave
pack granite_tile_04 granite
