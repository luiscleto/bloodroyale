#!/bin/sh
# Builds the page's WebAssembly into docs/. Needs blood 0.0.19 and wasm-ld (package lld). (Code from 0.0.21 makes lld 23.1.5 recurse without end on view.)
set -e
cd "$(dirname "$0")"
command -v wasm-ld >/dev/null || { echo "build.sh: wasm-ld is missing; install lld" >&2; exit 1; }
# BLOOD_CPU=generic, which `blood test` may need on Linux, crashes the WebAssembly backend in 0.0.19.
unset BLOOD_CPU
blood check
for p in view solo din; do blood build $p --cdylib --opt 3 --target wasm32-unknown-unknown -o docs/$p.wasm; done
