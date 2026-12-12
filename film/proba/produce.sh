#!/usr/bin/env bash
# Rulează din orice director. Pe Linux, toate procesele fiice moștenesc
# cel mult trei procesoare logice din lista permisă procesului părinte.
set -euo pipefail
cd "$(dirname "$0")"
cpus="$(python3 -c 'import os; print(",".join(map(str, sorted(os.sched_getaffinity(0))[:3])))')"
taskset -pc "$cpus" "$$" >/dev/null
export OMP_NUM_THREADS=1 OMP_THREAD_LIMIT=1 OPENBLAS_NUM_THREADS=1 MKL_NUM_THREADS=1
mkdir -p build
case "${1:-tot}" in
    tot)
        python3 verifica.py surse
        g++ -std=c++17 -Wall -Wextra -O3 -ffast-math -fPIC -shared fibre.cpp -o build/fibre.so
        python3 video.py
        ;;
    sunet) test -s build/imagine.mp4 ;;
    verifica) exec python3 verifica.py ;;
    *) echo "Utilizare: $0 [tot|sunet|verifica]" >&2; exit 2 ;;
esac
python3 muzica.py
ffmpeg -v error -nostdin -y -threads 1 -i build/imagine.mp4 -i build/fibre.wav \
    -map 0:v:0 -map 1:a:0 -c:v copy -c:a aac -b:a 256k -threads 1 \
    -metadata title="Voost Rescue Mesh • Două alerte. O singură preluare." \
    -metadata comment="EXERCIȚIU • Capturi din proba fizică fe19b40 • Montaj cu timp comprimat" \
    -metadata:s:a:0 language=ron -movflags +faststart build/voost-proba.mp4
python3 verifica.py
