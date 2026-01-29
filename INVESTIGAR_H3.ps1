#!/usr/bin/env pwsh
# Script de Investigação: Por que h3 não está recebendo Roboto

Write-Host "`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  INVESTIGAÇÃO: Font Roboto não aplicada em h3             ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝`n" -ForegroundColor Cyan

$global_css = "e:\coisas\SI\projets\erp\frontend\src\styles\global.css"
$cnab_css = "e:\coisas\SI\projets\erp\frontend\src\pages\CNAB\CNAB.css"
$empresa_css = "e:\coisas\SI\projets\erp\frontend\src\pages\Empresa\Empresa.css"
$index_css = "e:\coisas\SI\projets\erp\frontend\src\index.css"

Write-Host "1️⃣  BUSCANDO TODAS AS DEFINIÇÕES DE h3" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray

$files = @($global_css, $cnab_css, $empresa_css, $index_css)
$h3_definitions = @()

foreach ($file in $files) {
    if (Test-Path $file) {
        $content = Get-Content $file -Raw
        $lines = Get-Content $file
        
        $file_name = Split-Path $file -Leaf
        
        # Procurar por h3 ou .form-section h3
        $pattern_simple = "^\s*h3\s*\{"
        $pattern_form_section = "\.form-section\s+h3\s*\{"
        
        $match_count = 0
        
        for ($i = 0; $i -lt $lines.Count; $i++) {
            if ($lines[$i] -match $pattern_simple -or $lines[$i] -match $pattern_form_section) {
                $match_count++
                $match_count_str = if ($match_count -eq 1) { "✓" } else { "⚠" }
                
                # Extrair o bloco CSS
                $start = $i
                $brace_count = 0
                $block = ""
                
                for ($j = $i; $j -lt $lines.Count; $j++) {
                    $block += $lines[$j] + "`n"
                    $brace_count += ($lines[$j] -split '\{').Count - 1
                    $brace_count -= ($lines[$j] -split '\}').Count - 1
                    
                    if ($brace_count -eq 0 -and $j -gt $i) {
                        break
                    }
                }
                
                Write-Host ""
                Write-Host "  📄 $file_name (Linha $($i+1)) $match_count_str" -ForegroundColor Magenta
                Write-Host "  " -NoNewline
                Write-Host ("─" * 54) -ForegroundColor Gray
                Write-Host $block -ForegroundColor White
                
                $h3_definitions += @{
                    File = $file_name
                    Line = $i + 1
                    Block = $block
                }
            }
        }
        
        if ($match_count -eq 0) {
            Write-Host "  ✗ $file_name - SEM DEFINIÇÃO h3" -ForegroundColor Red
        }
    } else {
        Write-Host "  ✗ Arquivo não encontrado: $file_name" -ForegroundColor Red
    }
}

Write-Host "`n`n2️⃣  VERIFICANDO HERANÇA E CASCATA CSS" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray

$global_content = Get-Content $global_css -Raw

# Procurar por Bebas Neue que pode estar sobrescrevendo
if ($global_content -match "h3.*Bebas\s+Neue") {
    Write-Host "  ⚠️  ACHADO: h3 com Bebas Neue em global.css!" -ForegroundColor Yellow
    $match = [regex]::Match($global_content, "h3\s*\{[^}]*Bebas\s+Neue[^}]*\}")
    if ($match.Success) {
        Write-Host "  " + ($match.Value -replace "`n", "`n  ") -ForegroundColor Yellow
    }
}

# Procurar por font-family cursive que pode estar em Bebas Neue
if ($global_content -match "h3.*cursive") {
    Write-Host "  ⚠️  ACHADO: h3 com 'cursive' em global.css!" -ForegroundColor Yellow
}

Write-Host "`n`n3️⃣  BUSCANDO POSSÍVEIS CONFLITOS" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray

$all_content = @()
foreach ($file in $files) {
    if (Test-Path $file) {
        $all_content += Get-Content $file -Raw
    }
}

$combined = $all_content -join "`n"

# Contar quantas vezes 'h3' aparece
$h3_count = ($combined | Select-String -Pattern "\bh3\b" -AllMatches).Matches.Count
Write-Host "  Total de menções a 'h3': $h3_count" -ForegroundColor Cyan

# Contar Bebas Neue
$bebas_count = ($combined | Select-String -Pattern "Bebas\s+Neue" -AllMatches).Matches.Count
Write-Host "  Total de menções a 'Bebas Neue': $bebas_count" -ForegroundColor Cyan

# Contar Roboto
$roboto_count = ($combined | Select-String -Pattern "Roboto" -AllMatches).Matches.Count
Write-Host "  Total de menções a 'Roboto': $roboto_count" -ForegroundColor Cyan

Write-Host "`n`n4️⃣  ORDEM DE CARREGAMENTO DOS CSS" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray

$index_content = Get-Content $index_css
Write-Host "  Em index.css:" -ForegroundColor Cyan
$index_content | ForEach-Object {
    if ($_ -match "@import") {
        Write-Host "    → $_" -ForegroundColor Gray
    }
}

Write-Host "`n`n5️⃣  CHECKLIST" -ForegroundColor Yellow
Write-Host "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" -ForegroundColor Gray

$global = Get-Content $global_css -Raw

$checks = @(
    ("global.css tem 'h3 { font-family: Roboto'", $global -match "h3\s*\{\s*font-family:\s*['\"]Roboto"),
    ("Não há 'Bebas Neue' no h3 global", -not ($global -match "h3[^}]*Bebas\s+Neue")),
    ("Fontes do Google importadas", (Get-Content $index_css | Select-String -Pattern "googleapis").Count -gt 0),
    ("global.css é importado primeiro", (Get-Content $index_css)[0] -match "global.css" -or (Get-Content $index_css)[1] -match "global.css")
)

foreach ($check in $checks) {
    $name, $result = $check
    $symbol = if ($result) { "✓" } else { "✗" }
    $color = if ($result) { "Green" } else { "Red" }
    Write-Host "  $symbol $name" -ForegroundColor $color
}

Write-Host "`n`n╔════════════════════════════════════════════════════════════╗" -ForegroundColor Cyan
Write-Host "║  AÇÕES RECOMENDADAS                                        ║" -ForegroundColor Cyan
Write-Host "╚════════════════════════════════════════════════════════════╝" -ForegroundColor Cyan

Write-Host @"
1. Hard Refresh (Ctrl+Shift+R) no navegador
2. Limpar cache: F12 → Application → Clear Storage
3. Reiniciar o servidor: Ctrl+C (terminal) e depois npm start
4. Abrir DevTools (F12) → Elements → Procurar por h3
5. Ver Applied Styles para identificar qual CSS está prevalecendo

Se ainda não funcionar:
- Verifique se há um 'h3' dentro de '.boletos-header h3' que está sobrescrevendo
- Remova qualquer !important de outros arquivos
- Certifique-se que global.css é carregado ANTES de página específica

"@ -ForegroundColor Yellow

Write-Host "Script gerado em: $(Get-Date -Format 'dd/MM/yyyy HH:mm:ss')" -ForegroundColor Gray
