#!/bin/zsh
set -eu
cd "${0:A:h}/../.."
mkdir -p .local/bin
if [[ ! -x .local/bin/transport || tools/light/transport.swift -nt .local/bin/transport ]]; then
 swiftc -O tools/light/transport.swift -o .local/bin/transport
fi
node tools/light/stage.ts
node tools/light/probes.ts
GAIN=${GAIN:-1.35} SHADOW=${SHADOW:-20} BOUNCE=${BOUNCE:-56} .local/bin/transport
node tools/light/publish.ts
