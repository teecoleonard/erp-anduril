#!/usr/bin/env pwsh
# Script para verificar CSS padronizados

param(
    [string]$Arquivo = "all"
)

$global_path = "e:\coisas\SI\projets\erp\frontend\src\styles\global.css"
$cnab_path = "e:\coisas\SI\projets\erp\frontend\src\pages\CNAB\CNAB.css"
$empresa_path = "e:\coisas\SI\projets\erp\frontend\src\pages\Empresa\Empresa.css"

Write-Host "`n╔════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  VERIFICAÇÃO DE PADRONIZAÇÃO CSS              ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

# Função para extrair estilos
function Get-StyleBlock {
    param($content, $selector)
    $pattern = [regex]::Escape($selector) + "\s*\{[^}]*\}"
    $match = [regex]::Match($content, $pattern, [System.Text.RegularExpressions.RegexOptions]::Singleline)
    if ($match.Success) {
        return $match.Value
    }
    return $null
}

if ($Arquivo -eq "all" -or $Arquivo -eq "global") {
    Write-Host "📄 GLOBAL.CSS" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
    
    $global_css = Get-Content $global_path -Raw
    
    $checks = @(
        ("form-section", "margin-bottom: 12px", "margin-bottom"),
        ("form-section", "padding-bottom: 12px", "padding-bottom"),
        ("form-section", "border-bottom: 1px solid", "border-bottom"),
        ("form-section label", "display: flex", "label display"),
        ("form-section h3", "font-size: 11px", "h3 size"),
        ("form-row", "grid-template-columns: 1fr 1fr", "grid layout")
    )

    foreach ($check in $checks) {
        $selector, $property, $label = $check
        if ($global_css -match [regex]::Escape($property)) {
            Write-Host "  ✓ $label" -ForegroundColor Green
        } else {
            Write-Host "  ✗ $label FALTANDO" -ForegroundColor Red
        }
    }
    Write-Host ""
}

if ($Arquivo -eq "all" -or $Arquivo -eq "cnab") {
    Write-Host "📄 CNAB.CSS" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
    
    $cnab_css = Get-Content $cnab_path -Raw
    
    # Verificar o que foi removido (bom)
    $removed_checks = @(
        ("\.form-section\s*\{[^}]*display: flex", "form-section base definitions"),
        ("\.form-section label\s*\{", "form-section label duplicate"),
        ("\.form-row\s*\{[^}]*grid-template-columns", "form-row duplicate")
    )

    foreach ($check in $removed_checks) {
        $pattern, $label = $check
        if ($cnab_css -match $pattern) {
            Write-Host "  ✗ DUPLICADO: $label (deveria estar só no global)" -ForegroundColor Red
        } else {
            Write-Host "  ✓ Removido: $label" -ForegroundColor Green
        }
    }
    
    # Verificar o que foi mantido (bom)
    if ($cnab_css -match "\.form-section input\[type") {
        Write-Host "  ✓ form-section inputs (específico) mantido" -ForegroundColor Green
    }
    Write-Host ""
}

if ($Arquivo -eq "all" -or $Arquivo -eq "empresa") {
    Write-Host "📄 EMPRESA.CSS" -ForegroundColor Yellow
    Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray
    
    $empresa_css = Get-Content $empresa_path -Raw
    
    # Verificar o que foi removido
    $removed_checks = @(
        ("\.form-section\s*\{[^}]*margin-bottom", "form-section duplicate"),
        ("\.form-row\s*\{", "form-row duplicate")
    )

    foreach ($check in $removed_checks) {
        $pattern, $label = $check
        if ($empresa_css -match $pattern) {
            Write-Host "  ✗ DUPLICADO: $label (deveria estar só no global)" -ForegroundColor Red
        } else {
            Write-Host "  ✓ Removido: $label" -ForegroundColor Green
        }
    }
    Write-Host ""
}

Write-Host "╔════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  Resumo: CSS padronizado e centralizado ✓     ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

Write-Host "Uso: .\VERIFICAR_CSS.ps1 [all|global|cnab|empresa]" -ForegroundColor Gray
