#!/bin/sh
# Copies the built explorer data and the Stockfish files from their branches into the working tree,
# so `npm start` serves the same site as GitHub Pages. Both folders are git-ignored.
set -e
cd "$(dirname "$0")/.."
for pair in data-explorer:data/explorer data-engine:assets/engine; do
  branch=${pair%%:*}; dir=${pair#*:}
  if git fetch -q origin "$branch" 2>/dev/null; then
    rm -rf "$dir" && mkdir -p "$dir"
    git archive FETCH_HEAD | tar -x -C "$dir"
    echo "$dir: $(ls "$dir" | wc -l) files from origin/$branch"
  else
    echo "$dir: origin/$branch not built yet (run its GitHub Actions workflow)"
  fi
done
