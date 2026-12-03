#!/usr/bin/env bash
# Assembles the landing page into site/dist, with the rendered videos when site/video/out exists.
set -euo pipefail
cd "$(dirname "$0")"

rm -rf dist
mkdir -p dist
cp index.html styles.css main.js dist/
cp ../packages/console/public/favicon.svg dist/
if [ -d video/out ] && [ -n "$(ls -A video/out)" ]; then
  mkdir -p dist/videos
  cp video/out/*.mp4 video/out/*.webm video/out/*.jpg video/out/manifest.json dist/videos/
fi
echo "Built site/dist"
