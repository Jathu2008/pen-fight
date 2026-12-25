#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=2.121.0
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
npm pack "@supabase/supabase-js@$version" --pack-destination "$tmp" --silent >/dev/null
archive="$tmp/supabase-supabase-js-$version.tgz"
tar -xzf "$archive" -C "$tmp"
node -e 'const p=require(process.argv[1]);if(p.name!=="@supabase/supabase-js"||p.version!==process.argv[2])process.exit(1)' "$tmp/package/package.json" "$version"
test -s "$tmp/package/dist/umd/supabase.js"
mkdir -p src/vendor
cp "$tmp/package/dist/umd/supabase.js" "src/vendor/supabase-$version.js"
if [ -f "$tmp/package/LICENSE" ]; then cp "$tmp/package/LICENSE" src/vendor/supabase-LICENSE.txt; fi
node --check "src/vendor/supabase-$version.js"
