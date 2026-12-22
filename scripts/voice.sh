#!/bin/sh
# Голос питомца, 67 МБ: в репозитории не лежит, скачивается при сборке.
set -e
curl -fsSL -o /tmp/voice.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/vits-piper-ru_RU-irina-medium.tar.bz2
echo "1fc0f54e5e084fe287c07909f2f6e0ba6d857864cf800e3ab80286a4e8233008  /tmp/voice.tar.bz2" | sha256sum -c -
rm -rf voice && mkdir voice && tar xjf /tmp/voice.tar.bz2 -C voice --strip-components=1
