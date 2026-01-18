#!/bin/bash
# Script de Preparação e Build - ERP Anduril
# Este arquivo mostra os comandos exatos a executar

# ============================================================================
# PASSO 1: Preparar Node.js e Dependências (FUNDAMENTAL!)
# ============================================================================
echo "PASSO 1: Preparando Node.js e dependências..."
cd electron
npm run prepare:all

# Verificar resultado
if [ $? -ne 0 ]; then
  echo "❌ Erro ao preparar. Verifique os logs acima."
  exit 1
fi

echo "✓ Node.js e dependências preparados com sucesso"

# ============================================================================
# PASSO 2: Validar Estrutura de Build
# ============================================================================
echo ""
echo "PASSO 2: Validando estrutura de build..."
npm run validate:build

# Verificar resultado
if [ $? -ne 0 ]; then
  echo "❌ Validação falhou. Leia as instruções acima para resolver."
  exit 1
fi

echo "✓ Validação passou com sucesso"

# ============================================================================
# PASSO 3: Compilar Backend
# ============================================================================
echo ""
echo "PASSO 3: Compilando backend..."
cd ../backend
npm run build

if [ $? -ne 0 ]; then
  echo "❌ Erro ao compilar backend."
  exit 1
fi

echo "✓ Backend compilado com sucesso"

# ============================================================================
# PASSO 4: Compilar Frontend
# ============================================================================
echo ""
echo "PASSO 4: Compilando frontend..."
cd ../frontend
npm run build

if [ $? -ne 0 ]; then
  echo "❌ Erro ao compilar frontend."
  exit 1
fi

echo "✓ Frontend compilado com sucesso"

# ============================================================================
# PASSO 5: Fazer o Build do Instalador
# ============================================================================
echo ""
echo "PASSO 5: Fazendo build do instalador..."
cd ../electron
npm run package:win

if [ $? -ne 0 ]; then
  echo "❌ Erro ao fazer build. Leia os erros acima."
  exit 1
fi

echo ""
echo "✓ BUILD CONCLUÍDO COM SUCESSO!"
echo ""
echo "Arquivo gerado:"
echo "  electron/release/ERP Anduril-*.exe"
echo ""
echo "Próximos passos:"
echo "  1. Testar em máquina limpa (sem Node.js instalado)"
echo "  2. Verificar que C:\\Program Files\\ERP Anduril\\resources\\node\\node.exe existe"
echo "  3. Validar que aplicação abre e conecta corretamente"
echo "  4. Distribuir para usuários"
