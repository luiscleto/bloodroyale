#!/bin/sh
# Builds the page's WebAssembly into docs/. Needs blood 0.0.23 and wasm-ld (package lld).
set -e
cd "$(dirname "$0")"
command -v wasm-ld >/dev/null || { echo "build.sh: wasm-ld is missing; install lld" >&2; exit 1; }
# Without --lto full the world runs slower: https://github.com/anomalyco/blood/issues/3423
blood check
for p in view solo din; do blood build $p --cdylib --opt 3 --lto full --target wasm32-unknown-unknown -o docs/$p.wasm; done
