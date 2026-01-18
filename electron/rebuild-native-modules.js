/**
 * Script para recompilar módulos nativos (como better-sqlite3) para a versão correta do Node.js
 * 
 * Este script é necessário porque módulos nativos precisam ser compilados para a versão
 * específica do Node.js que será usada. O better-sqlite3 compilado no desenvolvimento
 * pode não funcionar com o Node.js incluído no build.
 */

const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const BUILD_DIR = path.join(__dirname, 'build');
const NODE_DIR = path.join(BUILD_DIR, 'node');
const BACKEND_NODE_MODULES = path.join(__dirname, '..', 'backend', 'node_modules');
const BETTER_SQLITE3_PATH = path.join(BACKEND_NODE_MODULES, 'better-sqlite3');

// Determina o executável do Node.js
const nodeExe = process.platform === 'win32' 
  ? path.join(NODE_DIR, 'node.exe')
  : path.join(NODE_DIR, 'bin', 'node');

// O Node.js standalone pode não ter npm, então vamos usar o npm do sistema
// mas apontando para o Node.js do build

console.log('Recompilando módulos nativos para o Node.js do build...');

// Verifica se o Node.js do build existe
if (!fs.existsSync(nodeExe)) {
  console.error('❌ Node.js do build não encontrado!');
  console.error(`   Caminho esperado: ${nodeExe}`);
  console.error('   Execute "npm run prepare:node" primeiro.');
  process.exit(1);
}

// Verifica se o better-sqlite3 existe
if (!fs.existsSync(BETTER_SQLITE3_PATH)) {
  console.warn('⚠️  better-sqlite3 não encontrado. Pulando recompilação.');
  console.warn(`   Caminho esperado: ${BETTER_SQLITE3_PATH}`);
  console.warn('   Execute "npm run prepare:backend-deps" primeiro.');
  process.exit(0);
}

console.log(`Node.js do build: ${nodeExe}`);
console.log(`Versão do Node.js:`);
try {
  const nodeVersion = execSync(`"${nodeExe}" --version`, { encoding: 'utf8' }).trim();
  console.log(`  ${nodeVersion}`);
} catch (error) {
  console.error('❌ Erro ao verificar versão do Node.js:', error.message);
  process.exit(1);
}

// Usa npm do sistema, mas com o Node.js do build
console.log('Usando npm do sistema com Node.js do build...');

// Recompila o better-sqlite3
console.log('\nRecompilando better-sqlite3...');
const betterSqlite3PackageJson = path.join(BETTER_SQLITE3_PATH, 'package.json');

if (!fs.existsSync(betterSqlite3PackageJson)) {
  console.error('❌ package.json do better-sqlite3 não encontrado!');
  process.exit(1);
}

try {
  // Usa npm do sistema, mas aponta para o Node.js do build
  // Define variáveis de ambiente para usar o Node.js do build
  const env = {
    ...process.env,
    // Adiciona o diretório do Node.js do build ao PATH (prioridade)
    PATH: process.platform === 'win32' 
      ? `${path.dirname(nodeExe)};${process.env.PATH}`
      : `${path.dirname(nodeExe)}:${process.env.PATH}`,
    // Força o uso do Node.js do build
    npm_config_node: nodeExe,
  };

  // Comando para recompilar usando npm do sistema, mas com Node.js do build
  const rebuildCommand = `npm rebuild better-sqlite3 --build-from-source`;

  console.log(`Executando: ${rebuildCommand}`);
  console.log(`Usando Node.js: ${nodeExe}`);
  console.log(`Diretório: ${BACKEND_NODE_MODULES}`);
  
  // Executa o rebuild
  execSync(rebuildCommand, {
    cwd: BACKEND_NODE_MODULES,
    env: env,
    stdio: 'inherit',
    shell: true
  });

  console.log('✅ better-sqlite3 recompilado com sucesso!');
  
  // Verifica se o arquivo .node foi gerado
  const buildReleasePath = path.join(BETTER_SQLITE3_PATH, 'build', 'Release');
  const nodeFile = process.platform === 'win32'
    ? path.join(buildReleasePath, 'better_sqlite3.node')
    : path.join(buildReleasePath, 'better_sqlite3.node');
  
  if (fs.existsSync(nodeFile)) {
    console.log(`✅ Arquivo nativo encontrado: ${nodeFile}`);
  } else {
    console.warn('⚠️  Arquivo nativo não encontrado após recompilação!');
  }
  
} catch (error) {
  console.error('❌ Erro ao recompilar better-sqlite3:', error.message);
  console.error('\nTentando método alternativo...');
  
  // Método alternativo: usar node-gyp diretamente
  try {
    const nodeGypPath = path.join(BACKEND_NODE_MODULES, 'better-sqlite3', 'node_modules', '.bin', 
      process.platform === 'win32' ? 'node-gyp.cmd' : 'node-gyp');
    
    if (fs.existsSync(nodeGypPath)) {
      const rebuildGypCommand = `"${nodeExe}" "${nodeGypPath}" rebuild`;
      console.log(`Executando: ${rebuildGypCommand}`);
      
      execSync(rebuildGypCommand, {
        cwd: BETTER_SQLITE3_PATH,
        env: {
          ...process.env,
          npm_config_node_gyp: nodeGypPath,
        },
        stdio: 'inherit',
        shell: true
      });
      
      console.log('✅ Recompilação alternativa concluída!');
    } else {
      throw new Error('node-gyp não encontrado');
    }
  } catch (altError) {
    console.error('❌ Método alternativo também falhou:', altError.message);
    console.error('\n⚠️  AVISO: O better-sqlite3 pode não funcionar corretamente.');
    console.error('   Tente executar manualmente:');
    console.error(`   cd "${BACKEND_NODE_MODULES}/better-sqlite3"`);
    console.error(`   "${nodeExe}" -e "require('child_process').execSync('npm rebuild', {stdio:'inherit'})"`);
    process.exit(1);
  }
}

console.log('\n✅ Recompilação de módulos nativos concluída!');
