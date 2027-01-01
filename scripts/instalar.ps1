# Instalador de Yupana para Excel en Windows. Lo abre Instalar-Yupana.cmd; no hace falta correrlo a mano.
# Pasos: 1) Node.js, 2) archivo .env, 3) certificado HTTPS local, 4) accesos directos, 5) abrir Excel.
# No pide la API key: el panel la pide la primera vez (botón «Modelo») y la guarda en .env.
$ErrorActionPreference = 'Stop'
$raiz = Split-Path -Parent $PSScriptRoot
Set-Location $raiz

function Paso($n, $texto) { Write-Host ''; Write-Host "[$n/5] $texto" -ForegroundColor Cyan }
function Ok($texto) { Write-Host "  OK  $texto" -ForegroundColor Green }
function Aviso($texto) { Write-Host "  !   $texto" -ForegroundColor Yellow }
function Fallo($texto) { Write-Host ''; Write-Host "  No pude terminar: $texto" -ForegroundColor Red; exit 1 }
function VersionNode {
  try {
    $v = & node -v 2>$null
    if ($v -match '^v(\d+)\.(\d+)') { return [version]"$($Matches[1]).$($Matches[2])" }
  } catch { }
  return [version]'0.0'
}

Write-Host 'Yupana para Excel: instalación' -ForegroundColor White
Write-Host "Carpeta: $raiz"

# ---------- 1) Node.js 18 o superior (20.6 si también usas PowerPoint o Word) ----------
Paso 1 'Node.js'
$node = VersionNode
if ($node -lt [version]'18.0') {
  if ($node.Major -gt 0) { Aviso "Tienes Node.js $node y Yupana necesita la versión 18 o superior." } else { Aviso 'No encontré Node.js en esta PC.' }
  if (Get-Command winget -ErrorAction SilentlyContinue) {
    $r = Read-Host '  ¿Lo instalo ahora con winget (Node.js LTS)? [S/N]'
    if ($r -match '^[sSyY]') {
      $ErrorActionPreference = 'Continue'   # winget y npx escriben avisos que no son errores
      & winget install -e --id OpenJS.NodeJS.LTS
      $ErrorActionPreference = 'Stop'
      # La ventana no ve el PATH nuevo hasta reiniciarla: se recarga aquí.
      $env:Path = [Environment]::GetEnvironmentVariable('Path', 'Machine') + ';' + [Environment]::GetEnvironmentVariable('Path', 'User')
      $node = VersionNode
    }
  }
  if ($node -lt [version]'18.0') { Fallo 'instala Node.js LTS desde https://nodejs.org y vuelve a abrir Instalar-Yupana.cmd.' }
}
Ok "Node.js $node"
# Word y PowerPoint, si están en carpetas hermanas (como en Yupana-Windows.zip), usan el .env de esta carpeta.
$ppt = Join-Path (Split-Path -Parent $raiz) 'glm-ppt\Abrir-GLM-PowerPoint.cmd'
$word = Join-Path (Split-Path -Parent $raiz) 'glm-word\Abrir-Yupana-Word.cmd'
if ((Test-Path $ppt) -and $node -lt [version]'20.6') { Aviso 'Yupana para PowerPoint necesita Node.js 20.6 o superior. Excel funciona igual.' }
if ((Test-Path $word) -and $node -lt [version]'20.6') { Aviso 'Yupana para Word necesita Node.js 20.6 o superior. Excel funciona igual.' }

# ---------- 2) Archivo .env (se crea vacío; el panel lo completa) ----------
Paso 2 'Configuración'
if (Test-Path '.env') { Ok '.env ya existe: no lo toco. Puedes cambiar proveedor y key desde el botón «Modelo» del panel.' }
elseif (Test-Path '.env.example') { Copy-Item '.env.example' '.env'; Ok 'Creé .env. Tu proveedor y tu key los eliges en el panel la primera vez.' }
else { Fallo 'falta .env.example en esta carpeta. Vuelve a descargar Yupana.' }

# ---------- 3) Certificado HTTPS local (Excel exige HTTPS, también en localhost) ----------
Paso 3 'Certificado de localhost'
Write-Host '  Windows puede mostrar un aviso para instalar el certificado de «localhost». Acéptalo para continuar.'
$env:npm_config_cache = Join-Path $env:LOCALAPPDATA 'npm-cache-glm'   # la caché normal de npm puede dar «Lock compromised»
$ErrorActionPreference = 'Continue'
& npx --yes office-addin-dev-certs install
$codigo = $LASTEXITCODE
$ErrorActionPreference = 'Stop'
if ($codigo -ne 0) { Fallo 'no se instaló el certificado. Vuelve a abrir Instalar-Yupana.cmd y acepta el aviso de Windows.' }
Ok 'Certificado instalado.'

# ---------- 4) Accesos directos en el escritorio ----------
Paso 4 'Accesos directos'
$escritorio = [Environment]::GetFolderPath('Desktop')
$icono = Join-Path $raiz 'src\yupana.ico'
$shell = New-Object -ComObject WScript.Shell
function Acceso($nombre, $destino) {
  $lnk = $shell.CreateShortcut((Join-Path $escritorio "$nombre.lnk"))
  $lnk.TargetPath = $destino
  $lnk.WorkingDirectory = Split-Path -Parent $destino
  if (Test-Path $icono) { $lnk.IconLocation = $icono }
  $lnk.Save()
}
Acceso 'Yupana para Excel' (Join-Path $raiz 'Abrir-Asistente-GLM.cmd')
Ok 'Escritorio: «Yupana para Excel».'
if (Test-Path $word) { Acceso 'Yupana para Word' $word; Ok 'Escritorio: «Yupana para Word» (usa la misma configuración).' }
if (Test-Path $ppt) { Acceso 'Yupana para PowerPoint' $ppt; Ok 'Escritorio: «Yupana para PowerPoint» (usa la misma configuración).' }

# ---------- 5) Abrir Excel con el panel ----------
Paso 5 'Abrir Excel'
Start-Process -FilePath (Join-Path $raiz 'Abrir-Asistente-GLM.cmd') -WorkingDirectory $raiz
Write-Host ''
Write-Host 'Listo. En Excel ve a Inicio > Yupana > Abrir chat.' -ForegroundColor Green
Write-Host 'La primera vez, el panel te pide tu proveedor y tu API key. Desde ahora abre Yupana con el acceso directo del escritorio.'
Start-Sleep -Seconds 4
