#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")/.." && pwd)"
node "$root/gui-lab/build-statistics.mjs"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
git init -q "$work/upstream"
git -C "$work/upstream" remote add origin https://github.com/thewh1teagle/pocket-tts-onnx.git
git -C "$work/upstream" fetch --depth=1 origin 9860fc0fe0ee5ffb13a4bae2fb99e9bd913acbe5
git -C "$work/upstream" checkout -q --detach FETCH_HEAD
test "$(git -C "$work/upstream" rev-parse HEAD)" = 9860fc0fe0ee5ffb13a4bae2fb99e9bd913acbe5
cd "$work/upstream/packages/pocket-tts-onnx"
# Browser-only deployment: the optional native Node binding can fail to install.
# Compile the unused Node entry against the same web runtime in this temporary
# checkout, so the browser bundle does not depend on native Node binaries.
cp src/ort.web.ts src/ort.node.ts
npm ci --no-audit --no-fund
cd "$work/upstream/web"
npm ci --no-audit --no-fund
cp "$root/streaming-lab-src/index.html" index.html
cp "$root/streaming-lab-src/dgt-stream.js" src/dgt-stream.js
cp "$root/streaming-lab-src/device-risk.mjs" src/device-risk.mjs
python3 "$root/gui-lab/build-pocket.py" "$PWD"
node --check "$root/gui-lab/player.generated.js"
node --check "$root/gui-lab/pocket.js"
# Resolve both lazy imports relative to the deployed lab player.
node --input-type=module - "$root/gui-lab/player.generated.js" <<'JS'
import {readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
const player = pathToFileURL(process.argv[2]);
const paths = [...readFileSync(player, 'utf8').matchAll(/import\(['"]([^'"]*live-greek\.mjs)['"]\)/g)];
assert.equal(paths.length, 2, 'Expected Greek initialization and synthesis imports');
for (const [,path] of paths) {
  const {greekSpeech} = await import(new URL(path, player));
  assert.equal(typeof greekSpeech.load, 'function');
  assert.equal(typeof greekSpeech.synthesize, 'function');
}
JS
node "$root/streaming-lab-src/device-risk.test.mjs"
node --check src/dgt-stream.js
VITE_BASE="./" npx --no-install vite build
test -s dist/index.html
test -s dist/coi.js
test -s dist/ort/ort-wasm-simd-threaded.wasm
mkdir -p dist/licenses
cp ../LICENSE dist/licenses/upstream-LICENSE.txt
for pkg in onnxruntime-web espeak-ng heb-tts-normalizer; do
  for d in "node_modules/$pkg" "../packages/pocket-tts-onnx/node_modules/$pkg"; do
    if [[ -d "$d" ]]; then
      find "$d" -maxdepth 1 -type f \( -iname 'license*' -o -iname 'copying*' -o -iname '*notice*' \) -exec cp {} "dist/licenses/" \;
      # Preserve package-specific file names to avoid overwriting other notices.
      mkdir -p "dist/licenses/$pkg"
      find "$d" -maxdepth 1 -type f \( -iname 'license*' -o -iname 'copying*' -o -iname '*notice*' -o -name 'package.json' \) -exec cp {} "dist/licenses/$pkg/" \;
    fi
  done
done
printf '%s\n' '<!doctype html><meta charset="utf-8"><h1>Third-party runtime licenses</h1><p><a href="upstream-LICENSE.txt">PocketTTS ONNX (CC BY 4.0)</a></p><p>Additional package notices are in the onnxruntime-web, espeak-ng and heb-tts-normalizer subdirectories of the build.</p>' > dist/licenses/index.html
mkdir -p "$root/streaming-lab"
cp -a dist/. "$root/streaming-lab/"
