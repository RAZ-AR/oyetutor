#!/bin/sh
# Голос питомца на всех языках, 128 МБ: в репозитории не лежит, скачивается при сборке.
# Supertonic 3, лицензия OpenRAIL-M: коммерческое использование можно, но взрослый должен видеть, что голос синтезирован.
set -e
curl -fsSL -o /tmp/voice.tar.bz2 https://github.com/k2-fsa/sherpa-onnx/releases/download/tts-models/sherpa-onnx-supertonic-3-tts-int8-2026-05-11.tar.bz2
echo "82fa96f91c4ef8abaae3a14a3f4153facf88bed821d1f7331cec2700f432c427  /tmp/voice.tar.bz2" | sha256sum -c -
rm -rf voice && mkdir voice && tar xjf /tmp/voice.tar.bz2 -C voice --strip-components=1
