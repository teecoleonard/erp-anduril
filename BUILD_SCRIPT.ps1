# Script de Preparação e Build - ERP Anduril (Windows PowerShell)
# Execute este script para fazer um build completo e validado
# 
# Uso:
#   .\BUILD_SCRIPT.ps1
#
# Se receber erro de "execution policy", execute primeiro:
#   Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser

$ErrorActionPreference = "Stop"

Write-Host "`n========================================" -ForegroundColor Cyan
Write-Host "Script de Build - ERP Anduril" -ForegroundColor Cyan
Write-Host "========================================`n" -ForegroundColor Cyan

# ============================================================================
# PASSO 1: Preparar Node.js e Dependências (FUNDAMENTAL!)
# ============================================================================
Write-Host "PASSO 1: Preparando Node.js e dependências..." -ForegroundColor Yellow

Set-Location electron

try {
    npm run prepare:all
    if ($LASTEXITCODE -ne 0) {
        Write-Host "`n❌ Erro ao preparar. Verifique os logs acima." -ForegroundColor Red
        exit 1
    }
    Write-Host "`n✓ Node.js e dependências preparados com sucesso" -ForegroundColor Green
} catch {
    Write-Host "`n❌ Erro ao executar prepare:all: $_" -ForegroundColor Red
    exit 1
}

# ============================================================================
# PASSO 2: Validar Estrutura de Build
# ============================================================================
Write-Host "`nPASSO 2: Validando estrutura de build..." -ForegroundColor Yellow

try {
    npm run validate:build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "`n❌ Validação falhou. Leia as instruções acima para resolver." -ForegroundColor Red
        exit 1
    }
    Write-Host "`n✓ Validação passou com sucesso" -ForegroundColor Green
} catch {
    Write-Host "`n❌ Erro ao validar: $_" -ForegroundColor Red
    exit 1
}

# ============================================================================
# PASSO 3: Compilar Backend
# ============================================================================
Write-Host "`nPASSO 3: Compilando backend..." -ForegroundColor Yellow

try {
    Set-Location ../backend
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "`n❌ Erro ao compilar backend." -ForegroundColor Red
        exit 1
    }
    Write-Host "`n✓ Backend compilado com sucesso" -ForegroundColor Green
} catch {
    Write-Host "`n❌ Erro: $_" -ForegroundColor Red
    exit 1
}

# ============================================================================
# PASSO 4: Compilar Frontend
# ============================================================================
Write-Host "`nPASSO 4: Compilando frontend..." -ForegroundColor Yellow

try {
    Set-Location ../frontend
    npm run build
    if ($LASTEXITCODE -ne 0) {
        Write-Host "`n❌ Erro ao compilar frontend." -ForegroundColor Red
        exit 1
    }
    Write-Host "`n✓ Frontend compilado com sucesso" -ForegroundColor Green
} catch {
    Write-Host "`n❌ Erro: $_" -ForegroundColor Red
    exit 1
}

# ============================================================================
# PASSO 5: Fazer o Build do Instalador
# ============================================================================
Write-Host "`nPASSO 5: Fazendo build do instalador..." -ForegroundColor Yellow

try {
    Set-Location ../electron
    npm run package:win
    if ($LASTEXITCODE -ne 0) {
        Write-Host "`n❌ Erro ao fazer build. Leia os erros acima." -ForegroundColor Red
        exit 1
    }
} catch {
    Write-Host "`n❌ Erro ao fazer build: $_" -ForegroundColor Red
    exit 1
}

# ============================================================================
# Sucesso!
# ============================================================================
Write-Host "`n✓ BUILD CONCLUÍDO COM SUCESSO!" -ForegroundColor Green
Write-Host "`nArquivo gerado:" -ForegroundColor Cyan

$releaseDir = ".\release"
$exeFile = Get-ChildItem -Path $releaseDir -Filter "*.exe" | Select-Object -First 1

if ($exeFile) {
    Write-Host "  📦 $($exeFile.FullName)" -ForegroundColor Green
    Write-Host "  Tamanho: $('{0:N2}' -f ($exeFile.Length / 1MB)) MB" -ForegroundColor Green
} else {
    Write-Host "  ⚠️ Arquivo .exe não encontrado em release/" -ForegroundColor Yellow
}

Write-Host "`nPróximos passos:" -ForegroundColor Cyan
Write-Host "  1. Testar em máquina limpa (sem Node.js instalado)" -ForegroundColor White
Write-Host "  2. Verificar que Node.js foi incluído:" -ForegroundColor White
Write-Host "     'C:\Program Files\ERP Anduril\resources\node\node.exe' deve existir" -ForegroundColor White
Write-Host "  3. Validar que aplicação abre e conecta corretamente" -ForegroundColor White
Write-Host "  4. Distribuir para usuários" -ForegroundColor White

Write-Host "`n========================================" -ForegroundColor Green
Write-Host "Parabéns! Build pronto para distribuição" -ForegroundColor Green
Write-Host "========================================`n" -ForegroundColor Green

# Pausa para o usuário ver a mensagem
Read-Host "Pressione Enter para fechar..."
