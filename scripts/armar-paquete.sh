#!/usr/bin/env bash
# Arma Yupana-Windows.zip: Excel (este repo), Word (glm-word) y PowerPoint (glm-ppt) en carpetas
# hermanas, con un Instalar-Yupana.cmd arriba. Así Word y PowerPoint encuentran el .env de Excel.
# Uso: scripts/armar-paquete.sh [carpeta de salida]   (por defecto, dist/)
set -euo pipefail
raiz="$(cd "$(dirname "$0")/.." && pwd)"
salida="${1:-$raiz/dist}"
tmp="$(mktemp -d)"
dest="$tmp/Yupana"
mkdir -p "$dest"

# Excel: solo lo que está en git (nada de .env, logs/, trabajo/ ni memoria.md).
git -C "$raiz" archive --format=tar --prefix=glm-excel/ HEAD | tar -x -C "$dest"
# Word y PowerPoint: la rama main de sus repos públicos.
for repo in glm-word glm-ppt; do
  curl -fsSL "https://codeload.github.com/Fjgl96/$repo/tar.gz/refs/heads/main" | tar -xz -C "$tmp"
  mv "$tmp/$repo-main" "$dest/$repo"
done
cp "$raiz/scripts/paquete/Instalar-Yupana.cmd" "$raiz/scripts/paquete/LEEME.txt" "$dest/"

for f in Instalar-Yupana.cmd LEEME.txt glm-excel/Instalar-Yupana.cmd glm-excel/scripts/instalar.ps1 glm-excel/yupana.mjs \
         glm-excel/.env.example glm-word/Abrir-Yupana-Word.cmd glm-ppt/Abrir-GLM-PowerPoint.cmd; do
  [ -f "$dest/$f" ] || { echo "Falta $f en el paquete" >&2; exit 1; }
done
# El lanzador solo abre Word y PowerPoint si su package.json declara el contrato de arranque (yupana.arranque: 1).
for repo in glm-word glm-ppt; do
  if ! node -e 'const p=require(process.argv[1]); process.exit(p.yupana && p.yupana.arranque === 1 ? 0 : 1)' "$dest/$repo/package.json"; then
    echo "AVISO: $repo (main) no declara yupana.arranque 1: el lanzador no lo abrirá y su acceso directo lo abre aparte." >&2
  fi
done
if find "$dest" \( -name .env -o -name feedback.jsonl -o -name memoria.md -o -name '*.pem' -o -name '*.key' \) | grep -q .; then
  echo "El paquete trae archivos privados" >&2; exit 1
fi

mkdir -p "$salida"
(cd "$tmp" && zip -qr -X Yupana-Windows.zip Yupana)
mv -f "$tmp/Yupana-Windows.zip" "$salida/Yupana-Windows.zip"
echo "$salida/Yupana-Windows.zip"
