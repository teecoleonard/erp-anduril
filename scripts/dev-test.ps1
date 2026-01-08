# Script PowerShell para executar frontend e backend para testes
# Uso: .\scripts\dev-test.ps1
# Ou: npm run dev:test

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "  ERP Anduril - Modo Teste (Web)" -ForegroundColor Cyan
Write-Host "  Backend + Frontend" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Verifica se o Node.js está instalado
if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
    Write-Host "❌ Node.js não encontrado. Por favor, instale o Node.js primeiro." -ForegroundColor Red
    exit 1
}

# Verifica se as dependências estão instaladas
if (-not (Test-Path "node_modules")) {
    Write-Host "⚠️  Dependências não encontradas. Instalando..." -ForegroundColor Yellow
    npm install
}

if (-not (Test-Path "backend/node_modules")) {
    Write-Host "⚠️  Dependências do backend não encontradas. Instalando..." -ForegroundColor Yellow
    Push-Location backend
    npm install
    Pop-Location
}

if (-not (Test-Path "frontend/node_modules")) {
    Write-Host "⚠️  Dependências do frontend não encontradas. Instalando..." -ForegroundColor Yellow
    Push-Location frontend
    npm install
    Pop-Location
}

Write-Host "✅ Iniciando Backend e Frontend..." -ForegroundColor Green
Write-Host ""
Write-Host "Backend: http://localhost:3000" -ForegroundColor Blue
Write-Host "Frontend: http://localhost:5173" -ForegroundColor Green
Write-Host ""
Write-Host "Pressione Ctrl+C para parar os servidores" -ForegroundColor Yellow
Write-Host ""

# Usa concurrently se disponível, senão executa manualmente
if (Get-Command npx -ErrorAction SilentlyContinue) {
    # Usa o script npm que já usa concurrently
    npm run dev:test
} else {
    # Fallback: executa manualmente
    Write-Host "⚠️  npx não encontrado. Executando manualmente..." -ForegroundColor Yellow
    
    $backendJob = Start-Job -ScriptBlock {
        Set-Location $using:PWD
        Push-Location backend
        npm run start:dev
        Pop-Location
    }
    
    $frontendJob = Start-Job -ScriptBlock {
        Set-Location $using:PWD
        Push-Location frontend
        npm run dev
        Pop-Location
    }
    
    # Aguarda os jobs e mostra a saída
    try {
        while ($backendJob.State -eq "Running" -or $frontendJob.State -eq "Running") {
            $backendOutput = Receive-Job -Job $backendJob -ErrorAction SilentlyContinue
            $frontendOutput = Receive-Job -Job $frontendJob -ErrorAction SilentlyContinue
            
            if ($backendOutput) {
                Write-Host "[BACKEND] $backendOutput" -ForegroundColor Blue
            }
            if ($frontendOutput) {
                Write-Host "[FRONTEND] $frontendOutput" -ForegroundColor Green
            }
            
            Start-Sleep -Milliseconds 500
        }
    } finally {
        Write-Host ""
        Write-Host "Parando servidores..." -ForegroundColor Yellow
        Stop-Job -Job $backendJob, $frontendJob -ErrorAction SilentlyContinue
        Remove-Job -Job $backendJob, $frontendJob -ErrorAction SilentlyContinue
        Write-Host "✅ Servidores parados." -ForegroundColor Green
    }
}

