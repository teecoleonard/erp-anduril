#!/usr/bin/env node

/**
 * Script de Diagnóstico para Produção - ERP Anduril
 * 
 * Use este script para diagnosticar problemas de execução do Node.js em produção.
 * 
 * Uso:
 *   node diagnose-production.js
 * 
 * Este script verifica:
 * 1. Estrutura de diretórios do aplicativo
 * 2. Integridade do executável Node.js
 * 3. Permissões de arquivo
 * 4. Dependências do backend
 * 5. Integridade de arquivos críticos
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

function log(msg, level = 'info') {
  const prefix = {
    error: `${colors.red}❌${colors.reset}`,
    warn: `${colors.yellow}⚠️ ${colors.reset}`,
    success: `${colors.green}✓${colors.reset}`,
    info: `${colors.blue}ℹ${colors.reset}`,
  }[level] || '';
  
  console.log(`${prefix} ${msg}`);
}

function section(title) {
  console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
  console.log(`${colors.cyan}${title}${colors.reset}`);
  console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}`);
}

function getAppPath() {
  // Se estiver rodando como um arquivo extraído do app.asar
  // Tenta encontrar a pasta de instalação do app
  const possiblePaths = [
    // Windows: Program Files
    'C:\\Program Files\\ERP Anduril',
    'C:\\Program Files (x86)\\ERP Anduril',
    // Current working directory (se rodado manualmente lá)
    process.cwd(),
    // Resources path (rodando dentro do Electron)
    process.resourcesPath,
    // AppData (desenvolvimento/cache)
    process.env.APPDATA ? path.join(process.env.APPDATA, 'erp-anduril-electron') : null,
  ].filter(Boolean);

  // Primeiro, procura por um que tenha 'resources/node' (indicador de pasta de instalação)
  for (const dir of possiblePaths) {
    if (fs.existsSync(path.join(dir, 'resources', 'node'))) {
      return path.join(dir, 'resources');
    }
    // Ou se houver 'node' diretamente (cwd é a pasta raiz)
    if (fs.existsSync(path.join(dir, 'node'))) {
      return dir;
    }
  }

  // Se não encontrou, retorna o current working directory
  return process.cwd();
}

function checkFileSize(filePath) {
  try {
    const stat = fs.statSync(filePath);
    return {
      exists: true,
      size: stat.size,
      sizeInMb: (stat.size / (1024 * 1024)).toFixed(2),
      isFile: stat.isFile(),
      isDirectory: stat.isDirectory(),
    };
  } catch (error) {
    return { exists: false, error: error.message };
  }
}

function checkFilePermissions(filePath) {
  try {
    // Verifica leitura
    fs.accessSync(filePath, fs.constants.R_OK);
    
    // Verifica execução (só em Unix)
    if (process.platform !== 'win32') {
      fs.accessSync(filePath, fs.constants.X_OK);
      return { readable: true, executable: true };
    }
    return { readable: true, executable: true };
  } catch (error) {
    return { error: error.message };
  }
}

function validateExecutable(filePath) {
  try {
    if (!fs.existsSync(filePath)) {
      return { valid: false, error: 'Arquivo não existe' };
    }

    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return { valid: false, error: 'Não é um arquivo' };
    }

    if (stat.size < 30 * 1024 * 1024) {
      return { 
        valid: false, 
        error: `Arquivo muito pequeno (${(stat.size / (1024 * 1024)).toFixed(1)}MB)` 
      };
    }

    // Verifica assinatura do executável
    const buffer = Buffer.alloc(2);
    const fd = fs.openSync(filePath, 'r');
    fs.readSync(fd, buffer, 0, 2);
    fs.closeSync(fd);
    
    const magic = buffer.toString('hex');
    if (process.platform === 'win32' && magic !== '4d5a') {
      return { valid: false, error: `Assinatura inválida (${magic}, esperado 4d5a)` };
    }

    return { valid: true, size: stat.size };
  } catch (error) {
    return { valid: false, error: error.message };
  }
}

function main() {
  console.clear();
  console.log(`${colors.cyan}Diagnóstico de Produção - ERP Anduril${colors.reset}`);
  console.log(`Plataforma: ${process.platform} ${process.arch}`);
  console.log(`Node.js: ${process.version}`);
  console.log();

  // ========== SEÇÃO 1: Estrutura de Diretórios ==========
  section('1. ESTRUTURA DE DIRETÓRIOS');

  const appPath = getAppPath();
  log(`Diretório de aplicação: ${appPath}`);
  log(`process.resourcesPath: ${process.resourcesPath || 'Não disponível'}`);
  log(`process.cwd(): ${process.cwd()}`);
  console.log();

  const dirs = [
    { path: path.join(appPath, 'node'), name: 'Node.js' },
    { path: path.join(appPath, 'backend'), name: 'Backend' },
    { path: path.join(appPath, 'backend', 'dist'), name: 'Backend (dist)' },
    { path: path.join(appPath, 'backend', 'node_modules'), name: 'Backend (node_modules)' },
  ];

  dirs.forEach(({ path: dirPath, name }) => {
    const exists = fs.existsSync(dirPath);
    if (exists) {
      const files = fs.readdirSync(dirPath, { withFileTypes: true });
      log(`${name}: ${colors.green}Existe${colors.reset} (${files.length} itens)`, 'success');
    } else {
      log(`${name}: ${colors.red}NÃO ENCONTRADO${colors.reset}`, 'error');
    }
  });
  console.log();

  // ========== SEÇÃO 2: Node.js ==========
  section('2. EXECUTÁVEL NODE.JS');

  const nodeExe = process.platform === 'win32'
    ? path.join(appPath, 'node', 'node.exe')
    : path.join(appPath, 'node', 'bin', 'node');

  const nodeInfo = checkFileSize(nodeExe);
  if (nodeInfo.exists) {
    log(`Node.js encontrado: ${nodeExe}`, 'success');
    log(`Tamanho: ${nodeInfo.sizeInMb}MB`);
    
    const validation = validateExecutable(nodeExe);
    if (validation.valid) {
      log(`Validação: ${colors.green}VÁLIDO${colors.reset}`, 'success');
    } else {
      log(`Validação: ${colors.red}INVÁLIDO${colors.reset} - ${validation.error}`, 'error');
    }

    const perms = checkFilePermissions(nodeExe);
    if (perms.error) {
      log(`Permissões: ${colors.red}ERRO${colors.reset} - ${perms.error}`, 'error');
    } else {
      log(`Permissões: Leitura ✓, Execução ✓`, 'success');
    }
  } else {
    log(`Node.js NÃO ENCONTRADO em: ${nodeExe}`, 'error');
    log(`Erro: ${nodeInfo.error}`);
  }
  console.log();

  // Tenta executar Node.js
  log('Testando execução do Node.js...');
  try {
    const version = execSync(`"${nodeExe}" --version`, { 
      encoding: 'utf8',
      timeout: 5000 
    }).trim();
    log(`Versão: ${version}`, 'success');
  } catch (error) {
    log(`Erro ao executar Node.js: ${error.message}`, 'error');
  }
  console.log();

  // ========== SEÇÃO 3: Backend ==========
  section('3. ARQUIVOS DO BACKEND');

  const backendFiles = [
    path.join(appPath, 'backend', 'dist', 'main.js'),
    path.join(appPath, 'backend', 'package.json'),
  ];

  backendFiles.forEach((filePath) => {
    const info = checkFileSize(filePath);
    const name = path.basename(filePath);
    if (info.exists && info.isFile) {
      log(`${name}: ${colors.green}OK${colors.reset} (${info.sizeInMb}MB)`, 'success');
    } else {
      log(`${name}: ${colors.red}NÃO ENCONTRADO${colors.reset}`, 'error');
    }
  });
  console.log();

  // ========== SEÇÃO 4: Dependências ==========
  section('4. DEPENDÊNCIAS DO BACKEND');

  const criticalDeps = [
    'better-sqlite3',
    '@nestjs/common',
    '@nestjs/core',
    'rxjs',
  ];

  const nodeModulesPath = path.join(appPath, 'backend', 'node_modules');
  if (fs.existsSync(nodeModulesPath)) {
    log(`Node modules encontrado`, 'success');
    
    criticalDeps.forEach(dep => {
      const depPath = path.join(nodeModulesPath, dep.replace('/', path.sep));
      if (fs.existsSync(depPath)) {
        log(`  ${dep}: ✓`, 'success');
      } else {
        log(`  ${dep}: ${colors.red}✗${colors.reset}`, 'error');
      }
    });
  } else {
    log(`Node modules NÃO ENCONTRADO em: ${nodeModulesPath}`, 'error');
  }
  console.log();

  // ========== SEÇÃO 5: Verificação de Espaço em Disco ==========
  section('5. ESPAÇO EM DISCO');

  try {
    if (process.platform === 'win32') {
      // Windows
      const drive = appPath.charAt(0);
      const result = execSync(`fsutil volume diskfree ${drive}:`, { encoding: 'utf8' });
      const lines = result.split('\n');
      if (lines.length >= 2) {
        const freeBytesLine = lines[1];
        const freeBytes = parseInt(freeBytesLine.split(':')[1].trim());
        const freeGb = (freeBytes / (1024 * 1024 * 1024)).toFixed(2);
        if (freeBytes > 1024 * 1024 * 100) { // > 100MB
          log(`Espaço disponível: ${freeGb}GB`, 'success');
        } else {
          log(`Espaço insuficiente: ${freeGb}GB`, 'error');
        }
      }
    } else {
      // Unix/Linux
      const result = execSync(`df ${appPath} | tail -1`, { encoding: 'utf8' });
      const parts = result.split(/\s+/);
      if (parts.length >= 4) {
        const available = parseInt(parts[3]);
        const availableGb = (available / 1024 / 1024).toFixed(2);
        if (available > 100 * 1024) { // > 100MB
          log(`Espaço disponível: ${availableGb}GB`, 'success');
        } else {
          log(`Espaço insuficiente: ${availableGb}GB`, 'error');
        }
      }
    }
  } catch (error) {
    log(`Erro ao verificar espaço: ${error.message}`, 'warn');
  }
  console.log();

  // ========== SEÇÃO 6: Recomendações ==========
  section('6. RECOMENDAÇÕES');

  const issues = [];
  
  if (!fs.existsSync(nodeExe)) {
    issues.push('Node.js não encontrado no diretório esperado');
  }
  
  if (!fs.existsSync(path.join(appPath, 'backend', 'dist', 'main.js'))) {
    issues.push('Backend não compilado ou não incluído no build');
  }

  if (!fs.existsSync(path.join(appPath, 'backend', 'node_modules'))) {
    issues.push('Dependências do backend não incluídas no build');
  }

  if (issues.length === 0) {
    log(`${colors.green}Nenhum problema detectado!${colors.reset}`, 'success');
  } else {
    log(`Problemas detectados: ${issues.length}`, 'error');
    issues.forEach((issue, i) => {
      console.log(`  ${i + 1}. ${issue}`);
    });
    
    console.log(`\n${colors.yellow}Como resolver:${colors.reset}`);
    console.log(`  1. Abra o terminal (cmd ou PowerShell)`);
    console.log(`  2. Navegue para o diretório do projeto: cd C:\\caminho\\para\\erp`);
    console.log(`  3. Execute: cd electron && npm run prepare:all`);
    console.log(`  4. Depois: npm run package:win`);
    console.log(`  5. Desinstale o aplicativo anterior e reinstale o novo`);
  }

  console.log(`\n${colors.cyan}${'='.repeat(60)}${colors.reset}`);
  console.log(`Data: ${new Date().toLocaleString()}`);
  console.log(`${colors.cyan}${'='.repeat(60)}${colors.reset}\n`);
}

if (require.main === module) {
  main();
}

module.exports = { validateExecutable, checkFileSize, getAppPath };
