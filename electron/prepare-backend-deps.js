/**
 * Script para preparar dependências de RUNTIME do backend para o build do Electron
 * 
 * Copia TODAS as dependências necessárias recursivamente desde node_modules root,
 * garantindo que dependências transitivas sejam incluídas completamente.
 */

const fs = require('fs');
const path = require('path');

const rootNodeModules = path.join(__dirname, '..', 'node_modules');
const backendNodeModules = path.join(__dirname, '..', 'backend', 'node_modules');
const backendPackageJson = path.join(__dirname, '..', 'backend', 'package.json');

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

// Dependências de runtime (não devDependencies)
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

// Conjunto de pacotes já processados
const processedPackages = new Set();
let totalCopied = 0;

// Função para copiar um pacote e suas dependências transitivas
function copyPackageAndDependencies(packageName) {
  if (processedPackages.has(packageName)) {
    return; // Já processado
  }
  
  processedPackages.add(packageName);
  
  const sourcePath = path.join(rootNodeModules, packageName);
  const destPath = path.join(backendNodeModules, packageName);
  
  // Verifica se o pacote existe
  if (!fs.existsSync(sourcePath)) {
    console.warn(`⚠️  Pacote não encontrado: ${packageName}`);
    return;
  }
  
  try {
    // Copia o pacote recursivamente
    copyPackageRecursively(sourcePath, destPath);
    totalCopied++;
    process.stdout.write(`\rCopiados ${totalCopied} pacotes...`);
    
    // Lê o package.json do pacote para identificar dependências transitivas
    const packageJsonPath = path.join(sourcePath, 'package.json');
    if (fs.existsSync(packageJsonPath)) {
      try {
        const packageJson = JSON.parse(fs.readFileSync(packageJsonPath, 'utf8'));
        const deps = packageJson.dependencies || {};
        
        // Processa dependências transitivas (apenas runtime)
        Object.keys(deps).forEach(dep => {
          if (!processedPackages.has(dep)) {
            copyPackageAndDependencies(dep);
          }
        });
      } catch (error) {
        console.warn(`\n⚠️  Erro ao ler package.json de ${packageName}:`, error.message);
      }
    }
  } catch (error) {
    console.warn(`\n⚠️  Erro ao copiar ${packageName}:`, error.message);
  }
}

// Processa todas as dependências de runtime e suas transitivas
console.log('Identificando dependências transitivas...');
runtimeDepNames.forEach(dep => {
  copyPackageAndDependencies(dep);
});

console.log(`\n✅ Copiados ${totalCopied} pacotes, ${processedPackages.size} processados no total`);

function copyPackageRecursively(src, dest) {
  // Cria diretório de destino
  if (!fs.existsSync(dest)) {
    fs.mkdirSync(dest, { recursive: true });
  }
  
  // Lista itens no source
  fs.readdirSync(src).forEach(item => {
    const srcPath = path.join(src, item);
    const destPath = path.join(dest, item);
    
    // Ignora certos diretórios/arquivos desnecessários
    const ignoredItems = [
      '.bin', '.cache', '.git', '.github', '.vscode', 
      'test', 'tests', '__tests__', 'spec', 'docs', 'examples', 
      'coverage', '.nyc_output'
    ];
    
    if (ignoredItems.includes(item)) {
      return;
    }
    
    // Se é diretório, copia recursivamente
    try {
      const stats = fs.statSync(srcPath);
      if (stats.isDirectory()) {
        copyPackageRecursively(srcPath, destPath);
      } else {
        // Se é arquivo, copia
        fs.copyFileSync(srcPath, destPath);
      }
    } catch (error) {
      console.warn(`\n⚠️  Erro ao copiar ${srcPath}:`, error.message);
    }
  });
}

