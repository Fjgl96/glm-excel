# Desinstala Yupana: lo abre «Desinstalar Yupana» en el menú Inicio o Configuración > Aplicaciones.
# Cierra Yupana, quita los complementos de Office, los accesos directos, el inicio con Windows y la carpeta
# de instalación. Pregunta antes de borrar lo de la persona: la configuración con la key y su trabajo
# (memoria, archivos, valoraciones) quedan guardados aparte si dice que no, y una instalación nueva los recupera.
#
# Para la CI: -Prueba (o YUPANA_PRUEBA=1) no pregunta; con -BorrarTodo borra también lo de la persona.
param([switch]$Prueba, [switch]$BorrarTodo, [string]$Destino)
$ErrorActionPreference = 'Stop'
if ($env:YUPANA_PRUEBA -eq '1') { $Prueba = $true }
if (-not $Destino) {
  $Destino = if ($env:YUPANA_DESTINO) { $env:YUPANA_DESTINO } else { Join-Path $env:LOCALAPPDATA 'Programs\Yupana' }
}
# Este script vive dentro de la carpeta que va a borrar: se copia a una carpeta temporal y sigue desde ahí.
if ($PSScriptRoot.StartsWith($Destino, [StringComparison]::OrdinalIgnoreCase)) {
  $copia = Join-Path $env:TEMP "desinstalar-yupana-$PID.ps1"
  Copy-Item $PSCommandPath $copia -Force
  $argumentos = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', $copia, '-Destino', $Destino)
  if ($Prueba) { $argumentos += '-Prueba' }
  if ($BorrarTodo) { $argumentos += '-BorrarTodo' }
  & powershell.exe @argumentos
  exit $LASTEXITCODE
}

function Ok($texto) { Write-Host "  OK  $texto" -ForegroundColor Green }
function Pregunta($texto) { if ($Prueba) { return [bool]$BorrarTodo } ; return (Read-Host "  $texto [S/N]") -match '^[sSyY]' }
Write-Host 'Desinstalar Yupana' -ForegroundColor White

# 1) Cerrar Yupana si está abierto desde esa carpeta.
$corriendo = Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($Destino, [StringComparison]::OrdinalIgnoreCase) }
if ($corriendo) { $corriendo | Stop-Process -Force; Start-Sleep -Milliseconds 800; Ok 'Cerré Yupana.' }

# 2) Complementos de Office: solo los que apuntan a esta instalación.
$clave = 'HKCU:\Software\Microsoft\Office\16.0\WEF\Developer'
if (Test-Path $clave) {
  $props = Get-ItemProperty -Path $clave
  foreach ($p in $props.PSObject.Properties) {
    if ($p.Name -like 'PS*') { continue }
    if ([string]$p.Value -and ([string]$p.Value).StartsWith($Destino, [StringComparison]::OrdinalIgnoreCase)) {
      Remove-ItemProperty -Path $clave -Name $p.Name -Force
    }
  }
  Ok 'Quité los complementos de Office.'
}

# 3) Accesos directos, inicio con Windows y «Aplicaciones instaladas».
$escritorio = [Environment]::GetFolderPath('Desktop')
foreach ($n in 'Yupana para Excel', 'Yupana para Word', 'Yupana para PowerPoint') {
  $f = Join-Path $escritorio "$n.lnk"; if (Test-Path $f) { Remove-Item $f -Force }
}
$menu = Join-Path ([Environment]::GetFolderPath('Programs')) 'Yupana'
if (Test-Path $menu) { Remove-Item $menu -Recurse -Force }
$inicio = Join-Path ([Environment]::GetFolderPath('Startup')) 'Yupana.lnk'
if (Test-Path $inicio) { Remove-Item $inicio -Force }
$app = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Yupana'
if (Test-Path $app) { Remove-Item $app -Recurse -Force }
Ok 'Quité los accesos directos y el inicio con Windows.'

# 4) Lo de la persona.
$datos = Join-Path $env:APPDATA 'Yupana'
$conservado = Join-Path $datos 'conservado'
$borrar = Pregunta '¿Borro también tu configuración (incluida tu API key guardada) y tu trabajo en Yupana? Si dices que no, quedan guardados para cuando vuelvas a instalar.'
$lista = @{ 'glm-excel' = @('.env', 'memoria.md', 'feedback.jsonl', 'trabajo', 'logs'); 'glm-word' = @('.env', 'logs'); 'glm-ppt' = @('.env', 'logs') }
if ($borrar) {
  if (Test-Path $datos) { Remove-Item $datos -Recurse -Force }
  $log = Join-Path $env:LOCALAPPDATA 'Yupana'
  if (Test-Path $log) { Remove-Item $log -Recurse -Force }
  Ok 'Borré tu configuración, tu key guardada y tu trabajo.'
} else {
  foreach ($parte in $lista.Keys) {
    foreach ($item in $lista[$parte]) {
      $de = Join-Path $Destino "$parte\$item"
      if (Test-Path $de) {
        $a = Join-Path $conservado $parte
        New-Item -ItemType Directory -Path $a -Force | Out-Null
        Copy-Item $de (Join-Path $a $item) -Recurse -Force
      }
    }
  }
  Ok "Tu configuración y tu trabajo quedan en $datos para la próxima instalación."
}

# 5) El certificado de localhost: solo si lo creó Yupana.
$certs = Join-Path $env:USERPROFILE '.office-addin-dev-certs'
$marca = Join-Path $certs 'yupana.json'
if (Test-Path $marca) {
  $m = Get-Content $marca -Raw | ConvertFrom-Json
  if ($m.creadoPor -eq 'yupana' -and (Pregunta '¿Quito también el certificado de localhost que instaló Yupana?')) {
    foreach ($h in @($m.huella) + @($m.anteriores)) {
      if (-not $h) { continue }
      Get-ChildItem Cert:\CurrentUser\Root | Where-Object { $_.Thumbprint -eq $h } | Remove-Item -Force -ErrorAction SilentlyContinue
    }
    Remove-Item $certs -Recurse -Force
    Ok 'Quité el certificado de localhost.'
  }
}

# 6) La carpeta de instalación.
if (Test-Path $Destino) { Remove-Item $Destino -Recurse -Force }
Ok 'Yupana quedó desinstalado.'
if (-not $Prueba) { Start-Sleep -Seconds 4 }
