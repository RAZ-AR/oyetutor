#!/bin/sh
# Собрать героев и вещи для браузера: sh build.sh [число волос]
cd "$(dirname "$0")"; out=../../public/pet
for k in A B C; do blender -b -P scene.py -- $k $out/$k.bin ${1:-80000} 640 1 export 2>&1 | grep -E 'Error|line [0-9]|export|File'; gzip -9 -n -c $out/$k.bin > $out/$k.bin.gz; rm $out/$k.bin; done
rm -rf $out/items; blender -b -P wear.py -- $out/items 2>&1 | grep -E 'Error|line [0-9]|КБ|File'
