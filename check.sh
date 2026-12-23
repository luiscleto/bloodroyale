#!/bin/sh
# Everything that must hold before a change goes in. BLOOD_CPU=generic works around a crash of `blood test` on some Linux CPUs.
set -e
cd "$(dirname "$0")"
(export BLOOD_CPU=generic; blood check; blood test)
./build.sh
node tools/check.mjs
