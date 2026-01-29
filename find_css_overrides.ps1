# Script para encontrar todas as sobrecritas de CSS que afetam botões, filtros e inputs

Write-Host "============================================" -ForegroundColor Cyan
Write-Host "PROCURANDO SOBRECRITAS DE CSS" -ForegroundColor Cyan
Write-Host "============================================`n" -ForegroundColor Cyan

# Definir o diretório raiz
$rootDir = "e:\coisas\SI\projets\erp\frontend\src"

# Função para procurar padrões CSS
function Search-CSSOverrides {
    param(
        [string]$pattern,
        [string]$description
    )
    
    Write-Host "`n--- $description ---" -ForegroundColor Yellow
    
    $results = @()
    
    Get-ChildItem -Path $rootDir -Filter "*.css" -Recurse | ForEach-Object {
        $file = $_
        $content = Get-Content $file.FullName
        
        $content | Select-String -Pattern $pattern -AllMatches | ForEach-Object {
            $lineNumber = $_.LineNumber
            $line = $_.Line
            
            $results += @{
                File = $file.FullName.Replace($rootDir, "").Trim("\")
                LineNumber = $lineNumber
                Content = $line.Trim()
            }
        }
    }
    
    if ($results.Count -gt 0) {
        Write-Host "Encontrados: $($results.Count) matches`n" -ForegroundColor Green
        $results | ForEach-Object {
            Write-Host "📄 $($_.File)" -ForegroundColor Cyan
            Write-Host "   Linha $($_.LineNumber): $($_.Content)" -ForegroundColor White
        }
    } else {
        Write-Host "Nenhum encontrado" -ForegroundColor Gray
    }
    
    return $results
}

# Procurar por sobrecritas de BOTÕES
Search-CSSOverrides "\.btn-(primary|secondary|danger|cancel|edit|delete|reajustar)\s*\{" "BOTÕES - Definições que podem sobrescrever"

# Procurar por FILTROS
Search-CSSOverrides "\.filter-group" "FILTROS - Todas as regras de filter-group"

# Procurar por INPUT com padding
Search-CSSOverrides "\.form-field\s+input.*padding|\.form-field\s+select.*padding|input.*padding.*[0-9]|select.*padding.*[0-9]" "INPUTS - Regras com padding"

# Procurar especificamente por "padding: 8px" (valor que sobrescreve)
Search-CSSOverrides "padding:\s*8px" "PADDING 8px - Potenciais sobrecritas"

# Procurar por "padding: 4px 6px"
Search-CSSOverrides "padding:\s*4px\s+6px" "PADDING 4px 6px - Potenciais sobrecritas"

# Procurar por "padding: 8px 10px"
Search-CSSOverrides "padding:\s*8px\s+10px" "PADDING 8px 10px - Potenciais sobrecritas"

# Procurar por min-height em botões
Search-CSSOverrides "min-height.*[0-9]+" "MIN-HEIGHT - Potenciais restrições de altura"

# Procurar por height em inputs/buttons
Search-CSSOverrides "height:\s*[0-9]+" "HEIGHT - Altura explícita"

Write-Host "`n============================================" -ForegroundColor Cyan
Write-Host "ANÁLISE CONCLUÍDA" -ForegroundColor Cyan
Write-Host "============================================" -ForegroundColor Cyan
