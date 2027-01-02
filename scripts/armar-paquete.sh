#!/usr/bin/env bash
# Arma Yupana-Windows.zip: Excel (este repo), Word (glm-word) y PowerPoint (glm-ppt) en carpetas
# hermanas, con un Instalar-Yupana.cmd arriba. Así Word y PowerPoint encuentran el .env de Excel.
# Lleva Node.js dentro (carpeta node/, versión y SHA-256 fijos en scripts/paquete/node.json): la persona no
# instala nada más. Con --carpeta deja la carpeta Yupana/ sin comprimir (la usa la prueba del instalador en la CI).
# Uso: scripts/armar-paquete.sh [--carpeta] [carpeta de salida]   (por defecto, dist/)
set -euo pipefail
raiz="$(cd "$(dirname "$0")/.." && pwd)"
solo_carpeta=0
if [ "${1:-}" = "--carpeta" ]; then solo_carpeta=1; shift; fi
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

# Node.js para Windows: se descarga de nodejs.org y solo se usa si su SHA-256 es el fijado en node.json.
leer() { node -e 'process.stdout.write(String(require(process.argv[1])[process.argv[2]]))' "$raiz/scripts/paquete/node.json" "$1"; }
version="$(leer version)"; archivo="$(leer archivo)"; esperado="$(leer sha256)"
curl -fsSL "https://nodejs.org/dist/v$version/$archivo" -o "$tmp/$archivo"
obtenido="$( (sha256sum "$tmp/$archivo" 2>/dev/null || shasum -a 256 "$tmp/$archivo") | cut -d' ' -f1)"
if [ "$obtenido" != "$esperado" ]; then echo "El SHA-256 de $archivo no coincide con scripts/paquete/node.json" >&2; exit 1; fi
carpeta_node="${archivo%.zip}"
if command -v unzip >/dev/null; then
  (cd "$tmp" && unzip -q "$archivo" "$carpeta_node/node.exe" "$carpeta_node/LICENSE")
else
  # Git Bash en Windows no trae unzip: se usa el de PowerShell.
  powershell.exe -NoProfile -Command "Expand-Archive -LiteralPath '$(cygpath -w "$tmp/$archivo")' -DestinationPath '$(cygpath -w "$tmp")'"
fi
mkdir -p "$dest/node"
mv "$tmp/$carpeta_node/node.exe" "$tmp/$carpeta_node/LICENSE" "$dest/node/"

for f in Instalar-Yupana.cmd LEEME.txt node/node.exe glm-excel/Instalar-Yupana.cmd glm-excel/scripts/instalar.ps1 \
         glm-excel/scripts/desinstalar.ps1 glm-excel/scripts/instalador/instalar.mjs glm-excel/scripts/instalador/abrir.mjs \
         glm-excel/scripts/instalador/certificado.mjs glm-excel/yupana.mjs glm-excel/.env.example \
         glm-excel/manifest.xml glm-word/manifest.xml glm-ppt/manifest.xml; do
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
if [ "$solo_carpeta" = 1 ]; then
  rm -rf "$salida/Yupana"; mv "$dest" "$salida/Yupana"; echo "$salida/Yupana"; exit 0
fi
(cd "$tmp" && zip -qr -X Yupana-Windows.zip Yupana)
mv -f "$tmp/Yupana-Windows.zip" "$salida/Yupana-Windows.zip"
echo "$salida/Yupana-Windows.zip"
