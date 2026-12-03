#!/usr/bin/env bash
# Собрать пакет расширения для addons.mozilla.org.
#
# В пакете manifest.json лежит в корне — так его ждёт Центр дополнений.
# Подпись не нужна: её ставит addons.mozilla.org при загрузке.
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
source_dir="$root/extension"
dist_dir="$root/dist"

version="$(sed -n 's/.*"version": "\([^"]*\)".*/\1/p' "$source_dir/manifest.json" | head -1)"
if [ -z "$version" ]; then
  echo "не найдена версия в extension/manifest.json" >&2
  exit 1
fi

package="$dist_dir/satoi-$version.xpi"
mkdir -p "$dist_dir"
rm -f "$package"
cd "$source_dir"
zip -qr "$package" . -x ".*" "*/.*"

echo "собрано: dist/$(basename "$package")"
