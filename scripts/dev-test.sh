#!/bin/bash
# Script Bash para executar frontend e backend para testes
# Uso: ./scripts/dev-test.sh

echo "========================================"
echo "  ERP Anduril - Modo Teste (Web)"
echo "  Backend + Frontend"
echo "========================================"
echo ""

# Verifica se o Node.js está instalado
if ! command -v node &> /dev/null; then
    echo "❌ Node.js não encontrado. Por favor, instale o Node.js primeiro."
    exit 1
fi

# Verifica se as dependências estão instaladas
if [ ! -d "node_modules" ]; then
    echo "⚠️  Dependências não encontradas. Instalando..."
    npm install
fi

if [ ! -d "backend/node_modules" ]; then
    echo "⚠️  Dependências do backend não encontradas. Instalando..."
    cd backend
    npm install
    cd ..
fi

if [ ! -d "frontend/node_modules" ]; then
    echo "⚠️  Dependências do frontend não encontradas. Instalando..."
    cd frontend
    npm install
    cd ..
fi

echo "✅ Iniciando Backend e Frontend..."
echo ""
echo "Backend: http://localhost:3000"
echo "Frontend: http://localhost:5173"
echo ""
echo "Pressione Ctrl+C para parar os servidores"
echo ""

# Função para limpar processos ao sair
cleanup() {
    echo ""
    echo "Parando servidores..."
    kill $BACKEND_PID $FRONTEND_PID 2>/dev/null
    wait $BACKEND_PID $FRONTEND_PID 2>/dev/null
    echo "✅ Servidores parados."
    exit 0
}

# Configura o trap para limpar ao receber SIGINT ou SIGTERM
trap cleanup SIGINT SIGTERM

# Inicia o backend em background
cd backend
npm run start:dev &
BACKEND_PID=$!
cd ..

# Inicia o frontend em background
cd frontend
npm run dev &
FRONTEND_PID=$!
cd ..

# Aguarda os processos
wait $BACKEND_PID $FRONTEND_PID

