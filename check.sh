#!/bin/sh
# Everything that must hold before a change goes in.
set -e
cd "$(dirname "$0")"
blood check
blood test
./build.sh
node tools/check.mjs
