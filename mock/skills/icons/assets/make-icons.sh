#!/usr/bin/env bash
# Builds an app's icons and logo from three pictures of the approved artwork, all the same size:
#   master.png      the whole icon
#   background.png  the same picture without its main subject
#   subject.png     the subject alone on transparency, in the same place
#
# iOS gets full-bleed squares (light, dark, tinted); iOS rounds the corners itself. Android gets
# separate layers, 108 dp at 10 px per dp: launchers show the middle 72 dp, so the picture fills
# those and is mirrored outwards for the rest, which only shows while a launcher moves the layers.
#
# Needs ImageMagick 7 (`brew install imagemagick`).
# make-icons.sh <folder with the three pictures> <output folder>
set -euo pipefail

[ $# -eq 2 ] || { echo "make-icons.sh <folder with master, background and subject.png> <output folder>" >&2; exit 1; }
source="$(cd "$1" && pwd)"
mkdir -p "$2"
out="$(cd "$2" && pwd)"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT

# What a design may need to change.
night='#4A5A86'   # multiplied over the picture for the dark icon
quiet=0.32        # how bright the background stays in the tinted icon
slimmer=6         # pixels taken off the flat themed icon's strokes, so they stay apart when small

size="$(magick identify -format '%w' "$source/master.png")"
for name in master background subject; do
  [ "$(magick identify -format '%wx%h' "$source/$name.png")" = "${size}x${size}" ] || { echo "$name.png must be ${size}x${size}, like master.png" >&2; exit 1; }
done
[ "$(magick identify -format '%[opaque]' "$source/subject.png")" = False ] || { echo "subject.png has no transparency" >&2; exit 1; }

# The subject with clean edges: a generated cutout has faint specks around it and is a hair too large.
magick "$source/subject.png" -alpha extract -threshold 50% -morphology Erode Disk:1 \
  -blur 0x1.2 -level 25%,75% "$work/mask.png"
magick "$source/subject.png" -alpha off "$work/mask.png" -compose copy_opacity -composite "$work/subject.png"

# iOS
magick "$source/master.png" -resize 1024x1024 -alpha off -depth 8 -strip "PNG24:$out/icon.png"
# Dark: the picture at night, the subject still bright. (Not with -modulate: it turns near-white into coloured noise.)
magick "$source/master.png" \( +clone -fill "$night" -colorize 100 \) -compose multiply -composite "$work/night.png"
magick "$work/night.png" "$work/subject.png" -compose over -composite \
  -resize 1024x1024 -alpha off -depth 8 -strip "PNG24:$out/icon-dark.png"
# Tinted: iOS colours a grayscale icon by its brightness, so the background steps back.
magick "$source/master.png" -colorspace gray -evaluate multiply "$quiet" "$work/grey.png"
magick "$work/subject.png" -colorspace gray -channel gray -level 12%,88% +channel "$work/light.png"
magick "$work/grey.png" "$work/light.png" -compose over -composite \
  -resize 1024x1024 -alpha off -colorspace gray -depth 8 -strip "$out/icon-tinted.png"

# Android
magick "$source/background.png" -resize 720x720 -virtual-pixel mirror \
  -set option:distort:viewport 1080x1080-180-180 -distort SRT 0 +repage \
  -alpha off -depth 8 -strip "PNG24:$out/android-icon-background.png"
magick "$work/subject.png" -resize 720x720 -background none -gravity center -extent 1080x1080 \
  -depth 8 -strip "PNG32:$out/android-icon-foreground.png"
# Themed icon: one flat colour, centred.
magick "$work/mask.png" -threshold 50% -morphology Erode "Disk:$slimmer" -blur 0x2 -level 25%,75% \
  -trim +repage -resize 480x480 "$work/mark.png"
magick -size "$(magick identify -format '%wx%h' "$work/mark.png")" xc:white "$work/mark.png" \
  -alpha off -compose copy_opacity -composite -compose over -background none -gravity center -extent 1080x1080 \
  -depth 8 -strip "PNG32:$out/android-icon-monochrome.png"

# Outside the app: Google Play's icon, and a logo with rounded corners.
magick "$out/icon.png" -resize 512x512 -alpha off -depth 8 -strip "PNG24:$out/play-icon.png"
magick -size 4096x4096 xc:black -fill white -draw 'roundrectangle 0,0 4095,4095 920,920' \
  -resize 1024x1024 "$work/corners.png"
magick "$out/icon.png" "$work/corners.png" -alpha off -compose copy_opacity -composite \
  -depth 8 -strip "PNG32:$out/logo.png"

# For the mock's last round: 1 light, 2 dark, 3 tinted, 4 Android, 5 themed.
mkdir -p "$out/preview"
cp "$out/icon.png" "$out/preview/1.png"
cp "$out/icon-dark.png" "$out/preview/2.png"
cp "$out/icon-tinted.png" "$out/preview/3.png"
magick "$out/android-icon-background.png" "$out/android-icon-foreground.png" -compose over -composite \
  -gravity center -extent 720x720 -alpha off "PNG24:$out/preview/4.png"
magick -size 1080x1080 xc:'#d6e2ff' \( -size 1080x1080 xc:'#1f3f86' \( "$out/android-icon-monochrome.png" -alpha extract \) -alpha off -compose copy_opacity -composite \) \
  -compose over -composite -gravity center -extent 720x720 -alpha off "PNG24:$out/preview/5.png"

# Android promises to show only the middle 66 dp, a circle of 660 px.
for layer in foreground monochrome; do
  outside="$(magick "$out/android-icon-$layer.png" -alpha extract -fill black -draw 'circle 540,540 540,210' -threshold 50% -format '%[fx:maxima]' info:)"
  [ "$outside" = 0 ] || echo "WARNING: android-icon-$layer.png reaches outside the safe zone; some launchers will cut it off"
done
echo "Wrote the icons to $out"
