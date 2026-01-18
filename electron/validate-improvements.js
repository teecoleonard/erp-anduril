#!/usr/bin/env node

/**
 * Script de Validação de Build - ERP Anduril
 * Verifica se todas as dependências e arquivos necessários existem
 */

const fs = require('fs');
const path = require('path');

const checks = [];
const errors = [];

function check(name, condition, details = '') {
  if (condition) {
    checks.push(`✅ ${name}`);
  } else {
    errors.push(`❌ ${name}${details ? ': ' + details : ''}`);
  }
}

function section(name) {
  console.log(`\n${'='.repeat(60)}`);
  console.log(`📋 ${name}`);
  console.log('='.repeat(60));
}

// ===== VALIDAÇÕES =====

section('1. TypeScript e Tipos');

check(
  'electron.d.ts existe',
  fs.existsSync(path.join(__dirname, '../frontend/src/types/electron.d.ts')),
  'Arquivo de tipos TypeScript'
);

check(
  'electron.d.ts corrigido',
  fs.existsSync(path.join(__dirname, '../frontend/src/types/electron.d.ts')) &&
  fs.readFileSync(path.join(__dirname, '../frontend/src/types/electron.d.ts'), 'utf-8').includes('electronAPI: ElectronAPI | undefined'),
  'Tipo deve ser não-opcional'
);

check(
  'electron-dialog.service sem "as any"',
  fs.existsSync(path.join(__dirname, '../frontend/src/services/electron-dialog.service.ts')) &&
  !fs.readFileSync(path.join(__dirname, '../frontend/src/services/electron-dialog.service.ts'), 'utf-8').includes('(window as any)'),
  'Deve usar type-safe access'
);

check(
  'download.service sem "as any"',
  fs.existsSync(path.join(__dirname, '../frontend/src/services/download.service.ts')) &&
  !fs.readFileSync(path.join(__dirname, '../frontend/src/services/download.service.ts'), 'utf-8').includes('(window as any)'),
  'Deve usar type-safe access'
);

section('2. Módulos Refatorados');

const modules = [
  path.join(__dirname, 'modules/logger.ts'),
  path.join(__dirname, 'modules/backend-manager.ts'),
  path.join(__dirname, 'modules/window-manager.ts'),
  path.join(__dirname, 'modules/ipc-handlers.ts'),
  path.join(__dirname, 'utils/node-validator.ts'),
  path.join(__dirname, 'main-refactored.ts'),
];

modules.forEach((module) => {
  check(`${path.basename(module)} existe`, fs.existsSync(module));
});

section('3. Backend Build');

check(
  'backend/dist/main.js existe',
  fs.existsSync(path.join(__dirname, '../backend/dist/main.js')),
  'Backend deve estar compilado'
);

check(
  'backend/node_modules existe',
  fs.existsSync(path.join(__dirname, '../backend/node_modules')),
  'Dependências do backend instaladas'
);

check(
  'better-sqlite3 existe',
  fs.existsSync(path.join(__dirname, '../backend/node_modules/better-sqlite3')),
  'Módulo nativo necessário'
);

section('4. Frontend Build');

check(
  'frontend/dist/index.html existe',
  fs.existsSync(path.join(__dirname, '../frontend/dist/index.html')),
  'Frontend deve estar compilado'
);

check(
  'frontend package.json existe',
  fs.existsSync(path.join(__dirname, '../frontend/package.json')),
  'Configuração do frontend'
);

section('5. Configuração Electron');

check(
  'electron/package.json existe',
  fs.existsSync(path.join(__dirname, 'package.json')),
  'Configuração do Electron'
);

check(
  'electron/tsconfig.json existe',
  fs.existsSync(path.join(__dirname, 'tsconfig.json')),
  'TypeScript config'
);

check(
  'Preload script existe',
  fs.existsSync(path.join(__dirname, 'preload.ts')),
  'Script de preload necessário'
);

section('6. Node.js Incluído (Produção)');

check(
  'Diretório node build existe',
  fs.existsSync(path.join(__dirname, 'build/node')),
  'Node.js deve estar na pasta build/'
);

const nodeExe = fs.existsSync(path.join(__dirname, 'build/node/node.exe'));
const nodeUnix = fs.existsSync(path.join(__dirname, 'build/node/bin/node'));

check(
  'Node.js executável disponível',
  nodeExe || nodeUnix,
  nodeExe ? 'Windows' : nodeUnix ? 'Unix' : 'Nenhum encontrado'
);

section('7. Documentação');

const docs = [
  path.join(__dirname, 'MELHORIAS_IMPLEMENTADAS.md'),
  path.join(__dirname, 'BUILD_CHECKLIST.md'),
  path.join(__dirname, 'BUILD.md'),
];

docs.forEach((doc) => {
  check(`${path.basename(doc)} existe`, fs.existsSync(doc));
});

section('8. Verificações de Tamanho');

if (fs.existsSync(path.join(__dirname, '../backend/dist/main.js'))) {
  const size = fs.statSync(path.join(__dirname, '../backend/dist/main.js')).size;
  check(
    'backend/dist/main.js não vazio',
    size > 1000,
    `${(size / 1024).toFixed(1)}KB`
  );
}

if (fs.existsSync(path.join(__dirname, '../frontend/dist/index.html'))) {
  const size = fs.statSync(path.join(__dirname, '../frontend/dist/index.html')).size;
  check(
    'frontend/dist/index.html não vazio',
    size > 100,
    `${(size / 1024).toFixed(1)}KB`
  );
}

// ===== RESULTADOS =====

section('📊 RESUMO');

console.log(`\n✅ Checados com sucesso: ${checks.length}`);
checks.forEach((c) => console.log('   ' + c));

if (errors.length > 0) {
  console.log(`\n❌ Erros encontrados: ${errors.length}`);
  errors.forEach((e) => console.log('   ' + e));

  console.log('\n⚠️  FIX RECOMENDADO:');
  console.log('   1. npm run build         # Compilar tudo');
  console.log('   2. npm run prepare:all   # Preparar Node.js/deps');
  console.log('   3. npm run validate-build  # Revalidar');
  process.exit(1);
} else {
  console.log('\n✅ TUDO PRONTO PARA PRODUÇÃO!');
  console.log('   Próximo: npm run package:win');
  process.exit(0);
}
