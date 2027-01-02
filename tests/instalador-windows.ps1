# Prueba completa del instalador en Windows (la corre la CI). Primero, que se detenga si otro programa usa el
# puerto de Excel. Después, con un Yupana viejo abierto desde otra carpeta (con su .env, su acceso directo y su
# registro en Office): que lo cierre, traiga su configuración y quede respondiendo por HTTPS sin ventana. Que el
# vigilante lo levante si se cae, que una actualización no pierda nada, y desinstalar y reinstalar. No agrega el
# certificado a los de confianza ni abre Office (modo de prueba).
param([Parameter(Mandatory = $true)][string]$Paquete)
$ErrorActionPreference = 'Stop'
$env:YUPANA_PRUEBA = '1'
$env:YUPANA_DESTINO = Join-Path $env:RUNNER_TEMP 'YupanaInstalado'
$destino = $env:YUPANA_DESTINO
$instalar = Join-Path $Paquete 'glm-excel\scripts\instalar.ps1'
$fallos = 0
function Comprobar($cond, $texto) { if ($cond) { Write-Host "  ✓ $texto" -ForegroundColor Green } else { Write-Host "  ✗ $texto" -ForegroundColor Red; $script:fallos++ } }
# Solo se captura la salida cuando el instalador debe fallar (antes de arrancar nada). Si arranca Yupana, el
# vigilante queda corriendo y hereda el tubo de la salida: PowerShell esperaría a que se cierre, y no se cierra.
function Instalar([switch]$DebeFallar) {
  if (-not $DebeFallar) {
    & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $instalar -Prueba
    if ($LASTEXITCODE -ne 0) { throw "el instalador terminó con $LASTEXITCODE" }
    return
  }
  $antes = $ErrorActionPreference; $ErrorActionPreference = 'Continue'
  $salida = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $instalar -Prueba 2>&1 | ForEach-Object { "$_" }
  $ErrorActionPreference = $antes
  $salida | Write-Host
  return ,@($LASTEXITCODE, ($salida -join "`n"))
}
function Desinstalar([switch]$Todo) {
  $a = @('-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', (Join-Path $destino 'glm-excel\scripts\desinstalar.ps1'), '-Prueba')
  if ($Todo) { $a += '-BorrarTodo' }
  & powershell.exe @a; if ($LASTEXITCODE -ne 0) { throw "el desinstalador terminó con $LASTEXITCODE" }
}
$node = Join-Path $destino 'node\node.exe'
# La ruta del módulo va por variable de entorno: si fuera el primer argumento, abrir.mjs se creería llamado
# desde la línea de comandos y ejecutaría su parte principal.
function Salud($puerto, $app) {
  $env:YUPANA_ABRIR = (Join-Path $destino 'glm-excel\scripts\instalador\abrir.mjs')
  & $node -e "import('file:///' + process.env.YUPANA_ABRIR.replace(/\\/g, '/')).then(async m => process.exit((await m.salud(+process.argv[1], process.argv[2])) ? 0 : 1))" $puerto $app
  return $LASTEXITCODE -eq 0
}
function Corriendo { @(Get-Process node -ErrorAction SilentlyContinue | Where-Object { $_.Path -and $_.Path.StartsWith($destino, [StringComparison]::OrdinalIgnoreCase) }) }
$dev = 'HKCU:\Software\Microsoft\Office\16.0\WEF\Developer'
$escritorio = [Environment]::GetFolderPath('Desktop')

$nodePaquete = Join-Path $Paquete 'node\node.exe'
function EsperarPuerto($puerto, $segundos = 30) {
  for ($i = 0; $i -lt $segundos * 2; $i++) { if (Get-NetTCPConnection -State Listen -LocalPort $puerto -ErrorAction SilentlyContinue) { return $true }; Start-Sleep -Milliseconds 500 }
  return $false
}

Write-Host '0a) Otro programa en el puerto 3000: el instalador se detiene y dice cuál'
$ajeno = Start-Process -FilePath $nodePaquete -ArgumentList '-e', "require('net').createServer().listen(3000,'localhost')" -WindowStyle Hidden -PassThru
[void](EsperarPuerto 3000)
$r = Instalar -DebeFallar
Comprobar ($r[0] -ne 0) 'el instalador no sigue'
Comprobar ($r[1] -match 'puerto 3000' -and $r[1] -match 'node') 'y nombra el puerto y el programa'
Comprobar (-not (Test-Path $destino)) 'sin copiar nada'
Stop-Process -Id $ajeno.Id -Force
Start-Sleep -Seconds 1

Write-Host '0b) Un Yupana viejo abierto desde otra carpeta'
$viejo = Join-Path $env:RUNNER_TEMP 'YupanaViejo'
foreach ($parte in 'glm-excel', 'glm-word', 'glm-ppt') { Copy-Item (Join-Path $Paquete $parte) (Join-Path $viejo $parte) -Recurse -Force }
Set-Content (Join-Path $viejo 'glm-excel\.env') "LLM_BASE_URL=https://api.deepseek.com/v1`nLLM_MODEL=modelo-del-viejo"
Set-Content (Join-Path $viejo 'glm-excel\memoria.md') 'memoria del viejo'
$shellCom = New-Object -ComObject WScript.Shell
$lnk = $shellCom.CreateShortcut((Join-Path $escritorio 'Yupana para Excel.lnk'))
$lnk.TargetPath = Join-Path $viejo 'glm-excel\Abrir-Asistente-GLM.cmd'
$lnk.Save()
New-Item -Path $dev -Force | Out-Null
New-ItemProperty -Path $dev -Name 'registro-viejo' -Value (Join-Path $viejo 'glm-excel\manifest.xml') -PropertyType String -Force | Out-Null
& $nodePaquete (Join-Path $Paquete 'glm-excel\scripts\instalador\certificado.mjs') | Out-Null
$servidorViejo = Start-Process -FilePath $nodePaquete -ArgumentList 'yupana.mjs' -WorkingDirectory (Join-Path $viejo 'glm-excel') -WindowStyle Hidden -PassThru
Comprobar (EsperarPuerto 3000) 'el Yupana viejo está escuchando'

Write-Host '1) Instalación nueva'
Instalar
Comprobar ((Get-Process -Id $servidorViejo.Id -ErrorAction SilentlyContinue) -eq $null) 'cerró el Yupana viejo'
Comprobar ((Get-Content (Join-Path $destino 'glm-excel\.env') -Raw) -match 'modelo-del-viejo') 'trajo el .env de la carpeta vieja'
Comprobar ((Get-Content (Join-Path $destino 'glm-excel\memoria.md') -Raw) -match 'memoria del viejo') 'trajo la memoria'
Comprobar ($null -eq (Get-ItemProperty $dev -Name 'registro-viejo' -ErrorAction SilentlyContinue)) 'quitó el registro viejo de Office'
Comprobar ((Test-Path (Join-Path $viejo 'glm-excel\.env'))) 'no tocó la carpeta vieja'
Set-Content (Join-Path $destino 'glm-excel\.env') ''   # lo que sigue parte de una configuración vacía
Comprobar (Test-Path $node) 'Node.js queda dentro de la instalación'
$registrados = (Get-ItemProperty $dev).PSObject.Properties | Where-Object { [string]$_.Value -like "$destino*manifest.xml" }
Comprobar (@($registrados).Count -eq 3) 'Excel, Word y PowerPoint registrados en Office'
foreach ($n in 'Excel', 'Word', 'PowerPoint') { Comprobar (Test-Path (Join-Path $escritorio "Yupana para $n.lnk")) "acceso directo de $n" }
Comprobar (Test-Path (Join-Path ([Environment]::GetFolderPath('Startup')) 'Yupana.lnk')) 'arranca con Windows'
Comprobar (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Yupana') 'aparece en Aplicaciones instaladas'
Comprobar ((Corriendo).Count -ge 1) 'Yupana corre desde la instalación, en segundo plano'
Comprobar (Salud 3000 'glm-excel') 'Excel responde por HTTPS con el certificado de Yupana'
Comprobar (-not (Salud 3012 'glm-word')) 'Word espera la key (todavía no hay)'
Comprobar (Test-Path (Join-Path $env:LOCALAPPDATA 'Yupana\yupana.log')) 'lo que escribe queda en yupana.log'

Write-Host '1b) Si Yupana se cae, el vigilante lo vuelve a levantar'
$servidor = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'yupana\.mjs' -and $_.ExecutablePath -and $_.ExecutablePath.StartsWith($destino, [StringComparison]::OrdinalIgnoreCase) }
Comprobar (@($servidor).Count -eq 1) 'hay un solo servidor'
$vigilante = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'abrir\.mjs"? vigilar' }
Comprobar (@($vigilante).Count -eq 1) 'hay un solo vigilante'
Stop-Process -Id @($servidor)[0].ProcessId -Force
$volvio = $false
for ($i = 0; $i -lt 40 -and -not $volvio; $i++) { Start-Sleep -Milliseconds 500; $volvio = Salud 3000 'glm-excel' }
Comprobar $volvio 'Excel vuelve a responder solo'
$nodeDestino = Join-Path $destino 'node\node.exe'
& $nodeDestino (Join-Path $destino 'glm-excel\scripts\instalador\abrir.mjs') servidor
$vigilantes = Get-CimInstance Win32_Process -Filter "Name='node.exe'" | Where-Object { $_.CommandLine -match 'abrir\.mjs"? vigilar' }
Comprobar (@($vigilantes).Count -eq 1) 'abrir el acceso directo otra vez no crea otro vigilante'

Write-Host '2) Actualizar sin perder la configuración'
Add-Content (Join-Path $destino 'glm-excel\.env') 'LLM_MODEL=modelo-de-la-prueba'
Set-Content (Join-Path $destino 'glm-excel\memoria.md') 'recuerdo de la prueba'
Instalar
Comprobar ((Get-Content (Join-Path $destino 'glm-excel\.env') -Raw) -match 'modelo-de-la-prueba') 'el .env sigue igual'
Comprobar ((Get-Content (Join-Path $destino 'glm-excel\memoria.md') -Raw) -match 'recuerdo') 'la memoria sigue igual'
Comprobar (Salud 3000 'glm-excel') 'Yupana vuelve a responder después de actualizar'

Write-Host '3) Desinstalar guardando lo de la persona'
Desinstalar
Comprobar (-not (Test-Path $destino)) 'se borra la carpeta de instalación'
Comprobar ((Corriendo).Count -eq 0) 'Yupana queda cerrado'
$quedan = (Get-ItemProperty $dev -ErrorAction SilentlyContinue).PSObject.Properties | Where-Object { [string]$_.Value -like "$destino*" }
Comprobar (@($quedan).Count -eq 0) 'se quitan los complementos de Office'
Comprobar (-not (Test-Path (Join-Path $escritorio 'Yupana para Excel.lnk'))) 'se quitan los accesos directos'
Comprobar (-not (Test-Path 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\Yupana')) 'sale de Aplicaciones instaladas'
Comprobar (Test-Path (Join-Path $env:APPDATA 'Yupana\conservado\glm-excel\.env')) 'la configuración queda guardada aparte'

Write-Host '4) Reinstalar recupera lo guardado'
Instalar
Comprobar ((Get-Content (Join-Path $destino 'glm-excel\.env') -Raw) -match 'modelo-de-la-prueba') 'recupera el .env'
Comprobar ((Get-Content (Join-Path $destino 'glm-excel\memoria.md') -Raw) -match 'recuerdo') 'recupera la memoria'
Comprobar (-not (Test-Path (Join-Path $env:APPDATA 'Yupana\conservado'))) 'y ya no queda copia aparte'

Write-Host '5) Desinstalar borrando todo'
Desinstalar -Todo
Comprobar (-not (Test-Path $destino)) 'se borra la instalación'
Comprobar (-not (Test-Path (Join-Path $env:APPDATA 'Yupana'))) 'se borra la configuración guardada'

if ($fallos) { Write-Host "$fallos comprobaciones fallaron" -ForegroundColor Red; exit 1 }
Write-Host 'Instalador: todo bien' -ForegroundColor Green
