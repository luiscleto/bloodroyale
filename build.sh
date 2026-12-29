#!/bin/sh
# Builds the page's WebAssembly into docs/. Needs blood 0.0.26 and wasm-ld (package lld).
set -e
cd "$(dirname "$0")"
command -v wasm-ld >/dev/null || { echo "build.sh: wasm-ld is missing; install lld" >&2; exit 1; }
# Clang 23.1.0 to 23.1.6 can compile loops wrongly at -O3 when it vectorizes them, so it is told not to.
# Blood's warning about it stays.
cc=$(mktemp -d); trap 'rm -r "$cc"' EXIT
printf '#!/bin/sh\nexec "%s" -fno-vectorize "$@"\n' "$(command -v "${BLOOD_CC:-clang}")" > "$cc/clang"
chmod +x "$cc/clang"; export BLOOD_CC="$cc/clang"
# Without --lto full the world runs slower: https://github.com/anomalyco/blood/issues/3423
blood check
for p in view solo din; do blood build $p --cdylib --opt 3 --lto full --target wasm32-unknown-unknown -o docs/$p.wasm; done
