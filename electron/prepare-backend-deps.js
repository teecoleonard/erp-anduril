/**
 * Script para preparar dependências de RUNTIME do backend para o build do Electron
 * 
 * Com npm workspaces, as dependências são "hoisted" para a raiz.
 * Este script copia APENAS as dependências de runtime do backend (não devDependencies)
 * e suas dependências transitivas necessárias, excluindo:
 * - Dependências de desenvolvimento (jest, typescript, eslint, etc.)
 * - Dependências do Electron (dev tools)
 * - Dependências do frontend
 * - Outras ferramentas de desenvolvimento
 * 
 * Isso reduz significativamente o tamanho do instalador.
 */

const fs = require('fs');
const path = require('path');

const rootNodeModules = path.join(__dirname, '..', 'node_modules');
const backendNodeModules = path.join(__dirname, '..', 'backend', 'node_modules');
const backendPackageJson = path.join(__dirname, '..', 'backend', 'package.json');
const packageLockJson = path.join(__dirname, '..', 'package-lock.json');

console.log('Preparando dependências de RUNTIME do backend...');
console.log(`Origem: ${rootNodeModules}`);
console.log(`Destino: ${backendNodeModules}`);

// Verifica se node_modules da raiz existe
if (!fs.existsSync(rootNodeModules)) {
  console.error('❌ node_modules da raiz não encontrado! Execute npm install primeiro.');
  process.exit(1);
}

// Lê o package.json do backend para identificar dependências de runtime
let backendPackage;
try {
  backendPackage = JSON.parse(fs.readFileSync(backendPackageJson, 'utf8'));
} catch (error) {
  console.error('❌ Erro ao ler package.json do backend:', error);
  process.exit(1);
}

// Apenas dependências de runtime (não devDependencies)
const runtimeDeps = backendPackage.dependencies || {};
const runtimeDepNames = Object.keys(runtimeDeps);

console.log(`Encontradas ${runtimeDepNames.length} dependências de runtime:`);
runtimeDepNames.forEach(dep => console.log(`  - ${dep}`));

// Remove node_modules do backend se existir (para garantir cópia limpa)
if (fs.existsSync(backendNodeModules)) {
  console.log('Removendo node_modules antigo do backend...');
  try {
    fs.rmSync(backendNodeModules, { recursive: true, force: true });
  } catch (error) {
    console.warn('Aviso: Não foi possível remover node_modules antigo:', error.message);
  }
}

// Cria diretório de destino
if (!fs.existsSync(backendNodeModules)) {
  fs.mkdirSync(backendNodeModules, { recursive: true });
}

// Conjunto de pacotes a copiar (incluindo dependências transitivas)
const packagesToCopy = new Set();
const copiedPackages = new Set();

// Função para adicionar um pacote e suas dependências transitivas
function addPackageAndDependencies(packageName) {
  if (copiedPackages.has(packageName)) {
    return; // Já processado
  }
  
  const packagePath = path.join(rootNodeModules, packageName);
  
  // Verifica se o pacote existe
  if (!fs.existsSync(packagePath)) {
    console.warn(`⚠️  Pacote não encontrado: ${packageName}`);
    return;
  }
  
  packagesToCopy.add(packageName);
  copiedPackages.add(packageName);
  
  // Lê o package.json do pacote para identificar dependências transitivas
  const packageJsonPath = path.join(packagePath, 'package.json');
  if (fs.existsSync(packageJsonPath)) {
    try {
      const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
      const deps = packageJson.dependencies || {};
      
      // Adiciona dependências transitivas (apenas runtime)
      Object.keys(deps).forEach(dep => {
        if (!copiedPackages.has(dep)) {
          addPackageAndDependencies(dep);
        }
      });
    } catch (error) {
      console.warn(`⚠️  Erro ao ler package.json de ${packageName}:`, error.message);
    }
  }
}

// Adiciona todas as dependências de runtime e suas transitivas
console.log('Identificando dependências transitivas...');
runtimeDepNames.forEach(dep => {
  addPackageAndDependencies(dep);
});

console.log(`Total de pacotes a copiar: ${packagesToCopy.size}`);

// Copia os pacotes identificados
let copied = 0;
let skipped = 0;

packagesToCopy.forEach(packageName => {
  const sourcePath = path.join(rootNodeModules, packageName);
  const destPath = path.join(backendNodeModules, packageName);
  
  if (fs.existsSync(sourcePath)) {
    try {
      copyRecursiveSync(sourcePath, destPath);
      copied++;
      if (copied % 10 === 0) {
        process.stdout.write(`\rCopiados ${copied}/${packagesToCopy.size} pacotes...`);
      }
    } catch (error) {
      console.warn(`\n⚠️  Erro ao copiar ${packageName}:`, error.message);
      skipped++;
    }
  } else {
    skipped++;
  }
});

console.log(`\n✅ Copiados ${copied} pacotes, ${skipped} não encontrados ou ignorados`);

function copyRecursiveSync(src, dest) {
  const exists = fs.existsSync(src);
  const stats = exists && fs.statSync(src);
  const isDirectory = exists && stats.isDirectory();
  
  if (isDirectory) {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    fs.readdirSync(src).forEach(childItemName => {
      // Ignora arquivos/pastas desnecessários
      if (childItemName === '.bin' || 
          childItemName === '.cache' || 
          childItemName === 'test' ||
          childItemName === 'tests' ||
          childItemName === '__tests__' ||
          childItemName === 'spec' ||
          childItemName === 'docs' ||
          childItemName === 'examples' ||
          childItemName === '.github' ||
          childItemName === '.vscode' ||
          childItemName === 'coverage' ||
          childItemName.startsWith('.') && childItemName !== '.npmignore') {
        return;
      }
      copyRecursiveSync(
        path.join(src, childItemName),
        path.join(dest, childItemName)
      );
    });
  } else {
    // Ignora arquivos desnecessários
    const fileName = path.basename(src);
    if (fileName === '.npmignore' || 
        fileName === '.gitignore' ||
        fileName === 'README.md' ||
        fileName === 'CHANGELOG.md' ||
        fileName === 'LICENSE' ||
        fileName === 'LICENSE.txt' ||
        fileName.endsWith('.test.js') ||
        fileName.endsWith('.spec.js') ||
        fileName.endsWith('.test.ts') ||
        fileName.endsWith('.spec.ts')) {
      return;
    }
    fs.copyFileSync(src, dest);
  }
}

