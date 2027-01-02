# Instalador de Yupana para Windows. Lo abre Instalar-Yupana.cmd; no hace falta correrlo a mano.
# No pide nada técnico: Node.js viene dentro del paquete, el certificado de localhost lo crea Yupana
# mismo y los complementos quedan registrados en Office sin npm.
#
# Pasos: 1) copiar a %LOCALAPPDATA%\Programs\Yupana sin perder la configuración, 2) certificado de
# localhost, 3) registrar los complementos en Office, 4) accesos directos, inicio con Windows y
# «Aplicaciones instaladas», 5) arrancar Yupana y abrir Excel.
# No pide la API key: el panel la pide la primera vez (botón «Modelo») y la guarda cifrada.
#
# Para la CI: -Prueba (o YUPANA_PRUEBA=1) no pide confirmar el certificado ni abre Excel.
# YUPANA_DESTINO cambia la carpeta de instalación.
param([switch]$Prueba)
$ErrorActionPreference = 'Stop'
if ($env:YUPANA_PRUEBA -eq '1') { $Prueba = $true }
$excelOrigen = Split-Path -Parent $PSScriptRoot           # ...\glm-excel del paquete
$paquete = Split-Path -Parent $excelOrigen                 # carpeta con glm-excel, glm-word, glm-ppt y node
$destino = if ($env:YUPANA_DESTINO) { $env:YUPANA_DESTINO } else { Join-Path $env:LOCALAPPDATA 'Programs\Yupana' }
$datos = Join-Path $env:APPDATA 'Yupana'                   # aquí ya vive la key cifrada
$conservado = Join-Path $datos 'conservado'                 # lo que el desinstalador guardó aparte

function Paso($n, $texto) { Write-Host ''; Write-Host "[$n/5] $texto" -ForegroundColor Cyan }
function Ok($texto) { Write-Host "  OK  $texto" -ForegroundColor Green }
function Aviso($texto) { Write-Host "  !   $texto" -ForegroundColor Yellow }
function Fallo($texto) { Write-Host ''; Write-Host "  No pude terminar: $texto" -ForegroundColor Red; exit 1 }
# Corre Node sin que sus avisos por stderr corten el script; el código de salida queda en $LASTEXITCODE.
function Nativo([string]$exe, [string[]]$argumentos) {
  $antes = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  try { $out = & $exe @argumentos 2>&1 | ForEach-Object { "$_" } } finally { $ErrorActionPreference = $antes }
  return ($out -join "`n")
}
function VersionNode($exe) {
  try { $v = & $exe -v 2>$null; if ($v -match '^v(\d+)\.(\d+)') { return [version]"$($Matches[1]).$($Matches[2])" } } catch { }
  return [version]'0.0'
}

Write-Host 'Yupana para Excel, Word y PowerPoint: instalación' -ForegroundColor White

# Node.js: el del paquete. Si se instala desde el código (sin la carpeta node), el de la PC, 20.6 o superior.
$nodeOrigen = Join-Path $paquete 'node\node.exe'
if (Test-Path $nodeOrigen) { $nodeInstalador = $nodeOrigen }
else {
  $cmd = Get-Command node -ErrorAction SilentlyContinue
  if (-not $cmd -or (VersionNode $cmd.Source) -lt [version]'20.6') {
    Fallo 'este paquete no trae Node.js. Descarga Yupana-Windows.zip desde https://github.com/Fjgl96/glm-excel/releases/latest y ábrelo desde ahí.'
  }
  $nodeInstalador = $cmd.Source
}
$scripts = Join-Path $excelOrigen 'scripts\instalador'

# ---------- 1) Copiar ----------
Paso 1 "Copiar Yupana a $destino"
# Si Yupana ya está corriendo desde esa carpeta, se cierra para poder reemplazarlo (se vuelve a abrir al final).
$corriendo = Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($destino, [StringComparison]::OrdinalIgnoreCase) }
if ($corriendo) { $corriendo | Stop-Process -Force; Start-Sleep -Milliseconds 800; Ok 'Cerré el Yupana que estaba abierto para actualizarlo.' }
$salida = Nativo $nodeInstalador @((Join-Path $scripts 'instalar.mjs'), 'copiar', $paquete, $destino, $conservado)
if ($LASTEXITCODE -ne 0) { Fallo "no pude copiar los archivos: $salida" }
$copia = $salida | ConvertFrom-Json
Ok "Yupana $($copia.version): $($copia.partes -join ', ')."
foreach ($d in $copia.datos) { if ($d.de -ne 'instalacion') { Ok "Recuperé $($d.parte)\$($d.item) ($($d.de))." } }
if (Test-Path $conservado) { Remove-Item $conservado -Recurse -Force }
$excel = Join-Path $destino 'glm-excel'
$node = if (Test-Path (Join-Path $destino 'node\node.exe')) { Join-Path $destino 'node\node.exe' } else { $nodeInstalador }
$abrir = Join-Path $excel 'scripts\instalador\abrir.mjs'
if (-not (Test-Path (Join-Path $excel '.env')) -and (Test-Path (Join-Path $excel '.env.example'))) {
  Copy-Item (Join-Path $excel '.env.example') (Join-Path $excel '.env')
}

# ---------- 2) Certificado de localhost ----------
Paso 2 'Certificado de localhost (Office exige HTTPS también en tu PC)'
$salida = Nativo $node @((Join-Path $excel 'scripts\instalador\certificado.mjs'))
if ($LASTEXITCODE -ne 0) { Fallo "no pude crear el certificado: $salida" }
$cert = $salida | ConvertFrom-Json
$enAlmacen = Get-ChildItem Cert:\CurrentUser\Root -ErrorAction SilentlyContinue | Where-Object { $_.Thumbprint -eq $cert.huella }
if ($enAlmacen) { Ok 'El certificado ya era de confianza en esta PC.' }
elseif ($Prueba) { Aviso 'Modo de prueba: no agrego el certificado a los de confianza.' }
else {
  Write-Host '  Windows te va a preguntar si instalas el certificado «Yupana localhost (solo esta PC)». Responde Sí.'
  Write-Host '  Solo sirve para localhost en esta PC: no puede usarse para ningún sitio de internet.'
  try { Import-Certificate -FilePath $cert.ca -CertStoreLocation Cert:\CurrentUser\Root | Out-Null }
  catch { Fallo 'no se agregó el certificado. Vuelve a abrir Instalar-Yupana.cmd y responde Sí en el aviso de Windows.' }
  Ok 'Certificado de confianza para esta PC.'
}

# ---------- 3) Registrar los complementos en Office ----------
Paso 3 'Registrar los complementos en Office'
$clave = 'HKCU:\Software\Microsoft\Office\16.0\WEF\Developer'
if (-not (Test-Path $clave)) { New-Item -Path $clave -Force | Out-Null }
$apps = @(
  @{ carpeta = 'glm-excel'; nombre = 'Excel'; acceso = 'Yupana para Excel'; que = 'excel' },
  @{ carpeta = 'glm-word'; nombre = 'Word'; acceso = 'Yupana para Word'; que = 'word' },
  @{ carpeta = 'glm-ppt'; nombre = 'PowerPoint'; acceso = 'Yupana para PowerPoint'; que = 'powerpoint' }
)
$registrados = @()
foreach ($a in $apps) {
  $manifiesto = Join-Path $destino "$($a.carpeta)\manifest.xml"
  if (-not (Test-Path $manifiesto)) { continue }
  $id = ([xml](Get-Content $manifiesto -Raw -Encoding UTF8)).OfficeApp.Id
  New-ItemProperty -Path $clave -Name $id -Value $manifiesto -PropertyType String -Force | Out-Null
  $registrados += $a
  Ok "$($a.nombre): registrado."
}

# ---------- 4) Accesos directos, inicio con Windows y «Aplicaciones instaladas» ----------
Paso 4 'Accesos directos'
$shell = New-Object -ComObject WScript.Shell
$icono = Join-Path $excel 'src\yupana.ico'
function Acceso($archivo, $argumentos, $descripcion) {
  $lnk = $shell.CreateShortcut($archivo)
  $lnk.TargetPath = $node
  $lnk.Arguments = $argumentos
  $lnk.WorkingDirectory = $excel
  $lnk.WindowStyle = 7            # minimizado: la ventana de Node se cierra sola al instante
  $lnk.Description = $descripcion
  if (Test-Path $icono) { $lnk.IconLocation = $icono }
  $lnk.Save()
}
$escritorio = [Environment]::GetFolderPath('Desktop')
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Yupana'
New-Item -ItemType Directory -Path $menu -Force | Out-Null
foreach ($a in $registrados) {
  $argumentos = "`"$abrir`" $($a.que)"
  Acceso (Join-Path $escritorio "$($a.acceso).lnk") $argumentos "Abre $($a.nombre) con Yupana"
  Acceso (Join-Path $menu "$($a.acceso).lnk") $argumentos "Abre $($a.nombre) con Yupana"
}
$desinstalar = Join-Path $excel 'scripts\desinstalar.ps1'
$lnk = $shell.CreateShortcut((Join-Path $menu 'Desinstalar Yupana.lnk'))
$lnk.TargetPath = 'powershell.exe'
$lnk.Arguments = "-NoProfile -ExecutionPolicy Bypass -File `"$desinstalar`""
if (Test-Path $icono) { $lnk.IconLocation = $icono }
$lnk.Save()
Ok 'Escritorio y menú Inicio: Yupana para Excel, Word y PowerPoint.'
# Inicio con Windows: el servidor queda listo en segundo plano, sin ventana.
Acceso (Join-Path ([Environment]::GetFolderPath('Startup')) 'Yupana.lnk') "`"$abrir`" servidor" 'Deja Yupana listo al iniciar Windows'
Ok 'Yupana arranca solo al iniciar Windows, sin ventana.'
# Aparece en Configuración > Aplicaciones, con su desinstalador (sin permisos de administrador).
$app = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Yupana'
if (-not (Test-Path $app)) { New-Item -Path $app -Force | Out-Null }
$valores = @{
  DisplayName = 'Yupana para Office'; DisplayVersion = [string]$copia.version; Publisher = 'Yupana';
  InstallLocation = $destino; DisplayIcon = $icono;
  UninstallString = "powershell.exe -NoProfile -ExecutionPolicy Bypass -File `"$desinstalar`""
}
foreach ($k in $valores.Keys) { New-ItemProperty -Path $app -Name $k -Value $valores[$k] -PropertyType String -Force | Out-Null }
New-ItemProperty -Path $app -Name NoModify -Value 1 -PropertyType DWord -Force | Out-Null
New-ItemProperty -Path $app -Name NoRepair -Value 1 -PropertyType DWord -Force | Out-Null
Ok 'Aparece en Configuración > Aplicaciones, desde donde se puede desinstalar.'

# ---------- 5) Arrancar y abrir Excel ----------
Paso 5 'Arrancar Yupana'
$que = if ($Prueba) { 'servidor' } else { 'excel' }
$salida = Nativo $node @($abrir, $que)
if ($LASTEXITCODE -ne 0) { Fallo "Yupana no arrancó ($salida). El motivo está en $env:LOCALAPPDATA\Yupana\yupana.log." }
Write-Host ''
Write-Host 'Listo. En Excel, Word o PowerPoint ve a Inicio > Yupana.' -ForegroundColor Green
Write-Host 'La primera vez, el panel te pide tu proveedor y tu API key. Ya puedes borrar la carpeta que descomprimiste.'
if (-not $Prueba) { Start-Sleep -Seconds 6 }
