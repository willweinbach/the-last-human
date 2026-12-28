#!/bin/sh
set -eu
cd "$(dirname "$0")"
mkdir -p ../../../work/signal/city-preview
clang++ -std=c++20 -O3 -mcpu=native -ffast-math -I/opt/homebrew/include -L/opt/homebrew/lib shoot.cpp -lpng -o ../../../work/signal/city-preview/shoot
