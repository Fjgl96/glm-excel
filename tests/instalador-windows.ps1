# Prueba completa del instalador en Windows (la corre la CI): instala el paquete armado, comprueba que Yupana
# arranca sin ventana y responde por HTTPS, actualiza sin perder la configuración, desinstala guardando lo de
# la persona, reinstala recuperándolo y desinstala borrando todo. No agrega el certificado a los de confianza
# ni abre Office (modo de prueba).
param([Parameter(Mandatory = $true)][string]$Paquete)
$ErrorActionPreference = 'Stop'
$env:YUPANA_PRUEBA = '1'
$env:YUPANA_DESTINO = Join-Path $env:RUNNER_TEMP 'YupanaInstalado'
$destino = $env:YUPANA_DESTINO
$instalar = Join-Path $Paquete 'glm-excel\scripts\instalar.ps1'
$fallos = 0
function Comprobar($cond, $texto) { if ($cond) { Write-Host "  ✓ $texto" -ForegroundColor Green } else { Write-Host "  ✗ $texto" -ForegroundColor Red; $script:fallos++ } }
function Instalar { & powershell.exe -NoProfile -ExecutionPolicy Bypass -File $instalar -Prueba; if ($LASTEXITCODE -ne 0) { throw "el instalador terminó con $LASTEXITCODE" } }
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

Write-Host '1) Instalación nueva'
Instalar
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
