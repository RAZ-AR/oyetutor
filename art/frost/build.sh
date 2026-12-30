#!/bin/sh
# Сшить вещи (нужен Blender 5): sh build.sh. Потом примерить: python art/monsters/wear.py public/pet/items
cd "$(dirname "$0")"
rm -rf ../monsters/wear; blender -b -P wear.py -- ../monsters/wear 2>&1 | grep -E 'Error|line [0-9]|КБ|File'; mv ../monsters/wear.js ../../public/pet/items.js
