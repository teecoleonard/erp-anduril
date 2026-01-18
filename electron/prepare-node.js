/**
 * Script para preparar o Node.js para inclusão no build do Electron
 * 
 * Este script baixa o Node.js portable (standalone) e o prepara para ser incluído
 * no build do aplicativo, permitindo que o app funcione sem Node.js instalado no sistema.
 */

const fs = require('fs');
const path = require('path');
const https = require('https');
const { execSync } = require('child_process');

const NODE_VERSION = '20.11.0'; // Versão do Node.js (ajuste conforme necessário)
const BUILD_DIR = path.join(__dirname, 'build');
const NODE_DIR = path.join(BUILD_DIR, 'node');

// URLs para download do Node.js portable
const NODE_URLS = {
  win32: {
    x64: `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-win-x64.zip`,
    ia32: `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-win-x86.zip`
  },
  darwin: {
    x64: `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-darwin-x64.tar.gz`,
    arm64: `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-darwin-arm64.tar.gz`
  },
  linux: {
    x64: `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x64.tar.xz`,
    ia32: `https://nodejs.org/dist/v${NODE_VERSION}/node-v${NODE_VERSION}-linux-x86.tar.xz`
  }
};

function downloadFile(url, dest) {
  return new Promise((resolve, reject) => {
    const file = fs.createWriteStream(dest);
    https.get(url, (response) => {
      if (response.statusCode === 302 || response.statusCode === 301) {
        // Segue redirects
        return downloadFile(response.headers.location, dest).then(resolve).catch(reject);
      }
      if (response.statusCode !== 200) {
        reject(new Error(`Falha ao baixar: ${response.statusCode}`));
        return;
      }
      response.pipe(file);
      file.on('finish', () => {
        file.close();
        resolve();
      });
    }).on('error', (err) => {
      fs.unlinkSync(dest);
      reject(err);
    });
  });
}

function extractZip(zipPath, extractTo) {
  // Usa unzip no Linux/Mac ou PowerShell no Windows
  const platform = process.platform;
  if (platform === 'win32') {
    // Windows: usa PowerShell Expand-Archive
    try {
      execSync(`powershell -Command "Expand-Archive -Path '${zipPath.replace(/'/g, "''")}' -DestinationPath '${extractTo.replace(/'/g, "''")}' -Force"`, { stdio: 'inherit' });
      // Move o conteúdo da pasta node-v* para node
      const files = fs.readdirSync(extractTo);
      const extractedDir = files.find(dir => dir.startsWith('node-v'));
      if (extractedDir) {
        const extractedPath = path.join(extractTo, extractedDir);
        const tempNodePath = path.join(extractTo, 'temp_node');
        if (fs.existsSync(tempNodePath)) {
          fs.rmSync(tempNodePath, { recursive: true, force: true });
        }
        fs.renameSync(extractedPath, tempNodePath);
        // Remove node se existir
        if (fs.existsSync(NODE_DIR)) {
          fs.rmSync(NODE_DIR, { recursive: true, force: true });
        }
        fs.renameSync(tempNodePath, NODE_DIR);
      } else {
        throw new Error('Pasta node-v* não encontrada após extração');
      }
    } catch (error) {
      throw new Error(`Erro ao extrair ZIP: ${error.message}`);
    }
  } else {
    // Linux/Mac: usa tar
    try {
      if (zipPath.endsWith('.tar.xz')) {
        execSync(`tar -xJf '${zipPath}' -C '${extractTo}'`, { stdio: 'inherit' });
      } else {
        execSync(`tar -xzf '${zipPath}' -C '${extractTo}'`, { stdio: 'inherit' });
      }
      // Move o conteúdo
      const files = fs.readdirSync(extractTo);
      const extractedDir = files.find(dir => dir.startsWith('node-v'));
      if (extractedDir) {
        const extractedPath = path.join(extractTo, extractedDir);
        if (fs.existsSync(NODE_DIR)) {
          fs.rmSync(NODE_DIR, { recursive: true, force: true });
        }
        fs.renameSync(extractedPath, NODE_DIR);
      } else {
        throw new Error('Pasta node-v* não encontrada após extração');
      }
    } catch (error) {
      throw new Error(`Erro ao extrair arquivo: ${error.message}`);
    }
  }
}

async function prepareNode() {
  console.log('Preparando Node.js para inclusão no build...');
  
  // Cria o diretório build se não existir
  if (!fs.existsSync(BUILD_DIR)) {
    fs.mkdirSync(BUILD_DIR, { recursive: true });
  }

  // Verifica se o Node.js já está preparado
  const nodeExe = process.platform === 'win32' 
    ? path.join(NODE_DIR, 'node.exe')
    : path.join(NODE_DIR, 'bin', 'node');
  
  if (fs.existsSync(nodeExe)) {
    console.log('Node.js já está preparado. Pulando download.');
    return;
  }

  const platform = process.platform;
  const arch = process.arch === 'x64' ? 'x64' : 'ia32';
  
  if (!NODE_URLS[platform] || !NODE_URLS[platform][arch]) {
    console.warn(`Plataforma ${platform} ${arch} não suportada. Node.js não será incluído.`);
    console.warn('O aplicativo precisará do Node.js instalado no sistema.');
    return;
  }

  const nodeUrl = NODE_URLS[platform][arch];
  const extension = platform === 'win32' ? '.zip' : platform === 'darwin' ? '.tar.gz' : '.tar.xz';
  const downloadPath = path.join(BUILD_DIR, `node${extension}`);

  console.log(`Baixando Node.js v${NODE_VERSION} para ${platform} ${arch}...`);
  console.log(`URL: ${nodeUrl}`);
  
  try {
    await downloadFile(nodeUrl, downloadPath);
    console.log('Download concluído. Extraindo...');
    
    // Cria diretório temporário para extração
    const extractDir = path.join(BUILD_DIR, 'temp_extract');
    if (fs.existsSync(extractDir)) {
      fs.rmSync(extractDir, { recursive: true, force: true });
    }
    fs.mkdirSync(extractDir, { recursive: true });
    
    extractZip(downloadPath, extractDir);
    
    // Remove arquivo baixado
    fs.unlinkSync(downloadPath);
    fs.rmSync(extractDir, { recursive: true, force: true });
    
    console.log('Node.js preparado com sucesso!');
    console.log(`Localização: ${NODE_DIR}`);
  } catch (error) {
    console.error('Erro ao preparar Node.js:', error.message);
    console.warn('O aplicativo precisará do Node.js instalado no sistema.');
    // Remove arquivo parcial se existir
    if (fs.existsSync(downloadPath)) {
      fs.unlinkSync(downloadPath);
    }
  }
}

async function validateNodePrepared() {
  const nodeExe = process.platform === 'win32' 
    ? path.join(NODE_DIR, 'node.exe')
    : path.join(NODE_DIR, 'bin', 'node');
  
  console.log('\n--- Validando Node.js Preparado ---');
  
  if (!fs.existsSync(nodeExe)) {
    console.error(`❌ Node.js não encontrado: ${nodeExe}`);
    return false;
  }

  const stat = fs.statSync(nodeExe);
  console.log(`✓ Executável existe: ${nodeExe}`);
  console.log(`✓ Tamanho: ${(stat.size / (1024 * 1024)).toFixed(1)}MB`);

  // Tenta executar para validar
  try {
    const { execSync } = require('child_process');
    const version = execSync(`"${nodeExe}" --version`, { 
      encoding: 'utf8',
      timeout: 5000 
    }).trim();
    console.log(`✓ Execução OK - Versão: ${version}`);
    
    // Testa npm se existir
    const npmPath = process.platform === 'win32'
      ? path.join(NODE_DIR, 'npm.cmd')
      : path.join(NODE_DIR, 'bin', 'npm');
    
    if (fs.existsSync(npmPath)) {
      const npmVersion = execSync(`"${npmPath}" --version`, {
        encoding: 'utf8',
        timeout: 5000
      }).trim();
      console.log(`✓ npm disponível - Versão: ${npmVersion}`);
    } else {
      console.warn(`⚠️  npm não encontrado. O Node.js standalone pode não incluir npm.`);
      console.warn(`   Localização esperada: ${npmPath}`);
    }
    
    return true;
  } catch (error) {
    console.error(`❌ Erro ao executar Node.js: ${error.message}`);
    return false;
  }
}

// Executa se chamado diretamente
if (require.main === module) {
  prepareNode().then(() => validateNodePrepared()).catch(console.error);
}

module.exports = { prepareNode, validateNodePrepared };

