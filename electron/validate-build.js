#!/usr/bin/env node

/**
 * Script de Validação de Build - ERP Anduril
 * 
 * Este script valida se todos os pré-requisitos para um build bem-sucedido estão atendidos.
 * Execute antes de fazer npm run package para evitar problemas.
 * 
 * Uso:
 *   npm run validate:build
 *   node validate-build.js
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

// ANSI Colors
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

let errorCount = 0;
let warningCount = 0;

function log(msg, level = 'info') {
  const prefix = {
    error: `${colors.red}❌${colors.reset}`,
    warn: `${colors.yellow}⚠️ ${colors.reset}`,
    success: `${colors.green}✓${colors.reset}`,
    info: `${colors.blue}ℹ${colors.reset}`,
  }[level] || '';
  
  console.log(`${prefix} ${msg}`);
  
  if (level === 'error') errorCount++;
  if (level === 'warn') warningCount++;
}

function section(title) {
  console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.cyan}${title}${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}`);
}

function checkFileExists(filePath, description) {
  if (fs.existsSync(filePath)) {
    const stat = fs.statSync(filePath);
    const size = stat.isFile() ? ` (${(stat.size / (1024 * 1024)).toFixed(1)}MB)` : '';
    log(`${description}${size}`, 'success');
    return true;
  } else {
    log(`${description} - NÃO ENCONTRADO: ${filePath}`, 'error');
    return false;
  }
}

function checkDirectory(dirPath, description) {
  if (fs.existsSync(dirPath)) {
    const files = fs.readdirSync(dirPath);
    if (files.length > 0) {
      log(`${description} - ${files.length} itens`, 'success');
      return true;
    } else {
      log(`${description} - Diretório vazio: ${dirPath}`, 'error');
      return false;
    }
  } else {
    log(`${description} - NÃO ENCONTRADO: ${dirPath}`, 'error');
    return false;
  }
}

function checkMinimumSize(filePath, minSizeInMb, description) {
  if (fs.existsSync(filePath)) {
    const stat = fs.statSync(filePath);
    const sizeInMb = stat.size / (1024 * 1024);
    if (sizeInMb >= minSizeInMb) {
      log(`${description} (${sizeInMb.toFixed(1)}MB)`, 'success');
      return true;
    } else {
      log(`${description} - Arquivo muito pequeno (${sizeInMb.toFixed(1)}MB, esperado >= ${minSizeInMb}MB)`, 'error');
      return false;
    }
  } else {
    log(`${description} - Arquivo não encontrado: ${filePath}`, 'error');
    return false;
  }
}

function main() {
  console.clear();
  console.log(`${colors.cyan}Validação de Build - ERP Anduril${colors.reset}`);
  console.log(`Plataforma: ${process.platform} ${process.arch}`);
  console.log(`Diretório: ${process.cwd()}`);
  console.log();

  const rootDir = __dirname;
  const electronDir = path.join(rootDir);
  const backendDir = path.join(rootDir, '..', 'backend');
  const frontendDir = path.join(rootDir, '..', 'frontend');

  // ========== Node.js ==========
  section('1. NODE.JS INCLUÍDO');

  const nodeDir = path.join(electronDir, 'build', 'node');
  const nodeExe = process.platform === 'win32'
    ? path.join(nodeDir, 'node.exe')
    : path.join(nodeDir, 'bin', 'node');

  let nodeValid = false;

  if (process.platform === 'win32') {
    nodeValid = checkMinimumSize(nodeExe, 50, 'Node.js (node.exe)');
  } else {
    nodeValid = checkMinimumSize(nodeExe, 40, 'Node.js (bin/node)');
  }

  if (nodeValid) {
    try {
      const version = execSync(`"${nodeExe}" --version`, { 
        encoding: 'utf8',
        timeout: 5000
      }).trim();
      log(`Versão do Node.js: ${version}`, 'success');
    } catch (error) {
      log(`Erro ao verificar versão do Node.js: ${error.message}`, 'error');
    }
  }

  // ========== Backend ==========
  section('2. BACKEND');

  const backendDist = path.join(backendDir, 'dist');
  const backendMain = path.join(backendDist, 'main.js');
  const backendNodeModules = path.join(backendDir, 'node_modules');

  checkFileExists(backendMain, 'Backend (dist/main.js)');
  checkDirectory(backendDist, 'Backend (dist/)');
  checkDirectory(backendNodeModules, 'Backend (node_modules/)');

  // ========== Dependências Críticas do Backend ==========
  section('3. DEPENDÊNCIAS CRÍTICAS DO BACKEND');

  const criticalDeps = [
    { name: 'better-sqlite3', path: path.join(backendNodeModules, 'better-sqlite3') },
    { name: '@nestjs/common', path: path.join(backendNodeModules, '@nestjs', 'common') },
    { name: '@nestjs/core', path: path.join(backendNodeModules, '@nestjs', 'core') },
    { name: 'rxjs', path: path.join(backendNodeModules, 'rxjs') },
  ];

  let allDepsFound = true;
  criticalDeps.forEach(({ name, path: depPath }) => {
    const exists = fs.existsSync(depPath);
    if (exists) {
      log(`${name}`, 'success');
    } else {
      log(`${name} - NÃO ENCONTRADO em ${depPath}`, 'error');
      allDepsFound = false;
    }
  });

  if (!allDepsFound) {
    console.log(`\n${colors.yellow}Dica: Execute 'npm run prepare:backend-deps' para preparar dependências${colors.reset}`);
  }

  // ========== Native Modules ==========
  section('4. MÓDULOS NATIVOS');

  const betterSqlite3Build = path.join(
    backendNodeModules,
    'better-sqlite3',
    'build',
    'Release',
    process.platform === 'win32' ? 'better_sqlite3.node' : 'better_sqlite3.node'
  );

  if (fs.existsSync(betterSqlite3Build)) {
    const stat = fs.statSync(betterSqlite3Build);
    log(`better-sqlite3 compilado (${(stat.size / 1024).toFixed(1)}KB)`, 'success');
  } else {
    log(`better-sqlite3 não compilado - ${betterSqlite3Build}`, 'warn');
    console.log(`${colors.yellow}Dica: Execute 'npm run rebuild:native' para compilar módulos nativos${colors.reset}`);
  }

  // ========== Frontend ==========
  section('5. FRONTEND');

  const frontendDist = path.join(frontendDir, 'dist');
  const frontendIndex = path.join(frontendDist, 'index.html');

  checkDirectory(frontendDist, 'Frontend (dist/)');
  checkFileExists(frontendIndex, 'Frontend (index.html)');

  // ========== Configuração do Electron ==========
  section('6. CONFIGURAÇÃO DO ELECTRON');

  const electronPackageJson = path.join(electronDir, 'package.json');
  if (fs.existsSync(electronPackageJson)) {
    const pkg = JSON.parse(fs.readFileSync(electronPackageJson, 'utf8'));
    
    // Verifica se extraResources está configurado corretamente
    if (pkg.build && pkg.build.extraResources) {
      log(`extraResources configurado (${pkg.build.extraResources.length} entradas)`, 'success');
      
      // Verifica se inclui Node.js
      const hasNode = pkg.build.extraResources.some(r => 
        (r.from && r.from.includes('node')) || r.to === 'node'
      );
      if (hasNode) {
        log(`Node.js será incluído no build`, 'success');
      } else {
        log(`Node.js NÃO está configurado para incluir em extraResources`, 'error');
      }

      // Verifica se inclui backend
      const hasBackend = pkg.build.extraResources.some(r => 
        (r.from && r.from.includes('backend')) || (r.to && r.to.includes('backend'))
      );
      if (hasBackend) {
        log(`Backend será incluído no build`, 'success');
      } else {
        log(`Backend NÃO está configurado para incluir em extraResources`, 'error');
      }
    } else {
      log(`extraResources não configurado`, 'error');
    }
  } else {
    log(`package.json não encontrado`, 'error');
  }

  // ========== Compilação TypeScript ==========
  section('7. ARQUIVOS COMPILADOS');

  const electronDist = path.join(electronDir, 'dist');
  const electronMainJs = path.join(electronDist, 'main.js');

  if (fs.existsSync(electronMainJs)) {
    log(`Electron main compilado (${(fs.statSync(electronMainJs).size / 1024).toFixed(1)}KB)`, 'success');
  } else {
    log(`Electron main.js não compilado - Execute: npm run build:prod`, 'error');
  }
  
  section('8. ÍCONES E ASSETS');

  const assetsDir = path.join(electronDir, 'assets');
  const iconFile = path.join(assetsDir, 'icon.ico');

  if (fs.existsSync(assetsDir)) {
    log(`Diretório assets existe`, 'success');
  } else {
    log(`Diretório assets NÃO EXISTE: ${assetsDir}`, 'error');
    errorCount++;
  }

  if (fs.existsSync(iconFile)) {
    const stat = fs.statSync(iconFile);
    log(`Ícone encontrado (${(stat.size / 1024).toFixed(1)}KB)`, 'success');
  } else {
    log(`Ícone NÃO ENCONTRADO: ${iconFile}`, 'error');
    errorCount++;
  }

  // Validar que assets está em extraResources
  const pkg = JSON.parse(fs.readFileSync(path.join(electronDir, 'package.json'), 'utf8'));
  const hasAssetsInExtra = pkg.build?.extraResources?.some(r => 
    (r.from && r.from.includes('assets')) || r.to === 'assets'
  );

  if (hasAssetsInExtra) {
    log(`Assets incluído em extraResources`, 'success');
  } else {
    log(`Assets NÃO está em extraResources - ADICIONÁ-LO!`, 'error');
    errorCount++;
  }

  // ========== Sumário ==========
  section('SUMÁRIO');

  console.log(`\nErros: ${colors.red}${errorCount}${colors.reset}`);
  console.log(`Avisos: ${colors.yellow}${warningCount}${colors.reset}`);

  if (errorCount === 0) {
    console.log(`\n${colors.green}✓ Todos os pré-requisitos estão OK!${colors.reset}`);
    console.log(`\nVocê pode fazer o build com segurança:\n`);
    console.log(`  ${colors.cyan}npm run package${colors.reset}   (escolhe plataforma)`);
    console.log(`  ${colors.cyan}npm run package:win${colors.reset} (Windows)`);
    console.log(`  ${colors.cyan}npm run package:mac${colors.reset} (macOS)`);
    console.log(`  ${colors.cyan}npm run package:linux${colors.reset} (Linux)\n`);
    process.exit(0);
  } else {
    console.log(`\n${colors.red}✗ Existem ${errorCount} erro(s) que precisam ser corrigidos!${colors.reset}\n`);
    console.log(`${colors.yellow}Passos para resolver:${colors.reset}`);
    console.log(`  1. npm run prepare:all        # Preparar Node.js e dependências`);
    console.log(`  2. cd ../backend && npm run build  # Compilar backend`);
    console.log(`  3. cd ../frontend && npm run build # Compilar frontend`);
    console.log(`  4. cd ../electron && npm run build:prod  # Compilar Electron`);
    console.log(`  5. node validate-build.js  # Executar esta validação novamente\n`);
    process.exit(1);
  }
}

if (require.main === module) {
  try {
    main();
  } catch (error) {
    console.error(`${colors.red}Erro durante validação:${colors.reset}`, error);
    process.exit(1);
  }
}

module.exports = { checkFileExists, checkDirectory, checkMinimumSize };
