#!/bin/sh
set -eu
cd "$(dirname "$0")/../.."
mkdir -p work/bin
# libavcodec supplies a native-depth PNG decoder. It also lets the grade
# and print stages share a pixel format with the final colour conversion.
${CXX:-c++} -std=c++20 -O3 -ffp-contract=fast -Wall -Wextra \
  src/post/print.cpp -o work/bin/print $(pkg-config --cflags --libs libavcodec libavutil)
