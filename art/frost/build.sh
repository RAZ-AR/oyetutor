#!/bin/sh
# Сшить вещи (нужен Blender 5): sh build.sh. Потом примерить: python3 art/friends/wear.py
cd "$(dirname "$0")"
rm -rf ../friends/wear; blender -b -P wear.py -- ../friends/wear 2>&1 | grep -E 'Error|line [0-9]|КБ|File'; mv ../friends/wear.js ../../public/pet/items.js
