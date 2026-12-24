#!/usr/bin/env bash
# Assemble the deployable site into _site/ — the single source both
# GitHub Pages and Firebase Hosting publish from.
set -euo pipefail
cd "$(dirname "$0")/.."
rm -rf _site
mkdir -p _site
cp index.html manifest.json version.json sw.js icon-180.png icon-192.png icon-512.png _site/
cp -r css js _site/
echo "Built _site/ (version $(grep -o '"version": *"[^"]*"' version.json))"
