#!/usr/bin/env bash
# The translator is a gallery build tool only. The runtime plugin and all
# consumer tests must still resolve from npm during a coordinated release.
set -euo pipefail
version=$(node -p 'require("./package.json").devDependencies["@cap2ui5/abap2js"]')
if [[ "$version" != 0.11.0 ]] || npm view "@cap2ui5/abap2js@$version" version >/dev/null 2>&1; then
  exec npm install --no-audit --no-fund
fi
echo "::warning::Translator 0.11.0 unavailable on npm. Building the gallery with the pinned v0.11.0 source."
ref=7ea7cc3e3bc7210a88f10506aa900911bfc8f8c2
tmp=$(mktemp -d)
trap 'rm -rf "$tmp"' EXIT
git init -q "$tmp/core"
git -C "$tmp/core" fetch -q --depth=1 https://github.com/cap2UI5/cap2UI5.git "$ref"
git -C "$tmp/core" checkout -q --detach FETCH_HEAD
test "$(git -C "$tmp/core" rev-parse HEAD)" = "$ref"
(cd "$tmp/core/abap2js" && npm pack --ignore-scripts --pack-destination "$tmp" --silent)
npm install --no-save --no-audit --no-fund "$tmp/cap2ui5-abap2js-$version.tgz"
