#!/bin/zsh
set -eu
cd "${0:A:h}/../.."
mkdir -p .local/bin
if [[ ! -x .local/bin/transport || tools/light/transport.swift -nt .local/bin/transport ]]; then
 swiftc -O tools/light/transport.swift -o .local/bin/transport
fi
if [[ ! -x .local/bin/receiver || tools/light/receiver.swift -nt .local/bin/receiver ]]; then
 swiftc -O tools/light/receiver.swift -o .local/bin/receiver
fi
node tools/light/stage.ts
node tools/light/probes.ts
# Match the published indoor irradiance, floor contacts and reflection probes.
# A short lighting check can override sample counts without changing the set.
export GAIN=${GAIN:-1.35} SHADOW=${SHADOW:-96} BOUNCE=${BOUNCE:-256}
export GLOSS=${GLOSS:-24} ORDERS=${ORDERS:-3}
echo "Direct $SHADOW, indirect $BOUNCE x $ORDERS orders, gloss $GLOSS, gain $GAIN"
.local/bin/transport
node tools/light/publish.ts
