#!/usr/bin/env bash
# У этих трёх скиллов нет лицензии, поэтому в репозиторий они не входят: каждый качает себе сам.
set -euo pipefail
dest=$(cd "$(dirname "$0")" && pwd)
commit=ca3c0f7f2854b59e9ffac6dc5674ca15f166aa57
tmp=$(mktemp -d)
trap 'rm -rf "${tmp:?}"' EXIT
git -C "$tmp" init -q
git -C "$tmp" fetch -q --depth 1 https://github.com/Stanestane/narrative-design-skills "$commit"
git -C "$tmp" checkout -q FETCH_HEAD
for name in design-player-choice design-foldback-branching audit-choice-quality; do
  if [ -e "$dest/$name" ]; then echo "уже есть $name"; continue; fi
  cp -R "$tmp/skills/$name" "$dest/$name"
  echo "поставлен $name"
done
