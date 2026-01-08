# Script PowerShell para verificar logs do Electron
# Execute: .\verificar-logs.ps1

$logDir = "$env:USERPROFILE\AppData\Roaming\erp-anduril-electron\logs"
$today = Get-Date -Format 'yyyy-MM-dd'
$logFile = Join-Path $logDir "electron-$today.log"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "Verificacao de Logs - ERP Anduril" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

if (Test-Path $logDir) {
    Write-Host "OK Pasta de logs encontrada: $logDir" -ForegroundColor Green
    Write-Host ""
    
    $logFiles = Get-ChildItem -Path $logDir -Filter "electron-*.log" | Sort-Object LastWriteTime -Descending
    
    if ($logFiles.Count -gt 0) {
        Write-Host "Arquivos de log encontrados:" -ForegroundColor Yellow
        foreach ($file in $logFiles) {
            $fileSize = $file.Length
            $fileDate = $file.LastWriteTime
            Write-Host "  - $($file.Name) ($fileSize bytes, modificado em $fileDate)" -ForegroundColor White
        }
        Write-Host ""
        
        if (Test-Path $logFile) {
            Write-Host "Ultimas 50 linhas do log de hoje ($today):" -ForegroundColor Yellow
            Write-Host "----------------------------------------" -ForegroundColor Gray
            Get-Content $logFile -Tail 50
            Write-Host "----------------------------------------" -ForegroundColor Gray
        } else {
            Write-Host "AVISO Log de hoje nao encontrado. Mostrando ultimo log disponivel:" -ForegroundColor Yellow
            Write-Host "----------------------------------------" -ForegroundColor Gray
            Get-Content $logFiles[0].FullName -Tail 50
            Write-Host "----------------------------------------" -ForegroundColor Gray
        }
    } else {
        Write-Host "AVISO Nenhum arquivo de log encontrado na pasta." -ForegroundColor Yellow
        Write-Host "  Isso pode significar que o aplicativo ainda nao foi executado." -ForegroundColor Yellow
    }
} else {
    Write-Host "ERRO Pasta de logs nao encontrada: $logDir" -ForegroundColor Red
    Write-Host "  Isso pode significar que o aplicativo ainda nao foi executado." -ForegroundColor Yellow
}

Write-Host ""
Write-Host "Para abrir a pasta de logs, execute:" -ForegroundColor Cyan
Write-Host "  explorer '$logDir'" -ForegroundColor White
Write-Host ""
