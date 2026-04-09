import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const rootDir = process.cwd();
const composeFile = path.join(rootDir, 'docker-compose.test.yml');
const snapshotDb = path.join(rootDir, 'backend', 'database.sqlite');
const e2eDir = path.join(rootDir, 'backend', '.e2e');
const e2eDb = path.join(e2eDir, 'database.sqlite');
const e2eCnabDir = path.join(e2eDir, 'cnab');

function fail(message) {
  console.error(`[e2e-stack] ${message}`);
  process.exit(1);
}

function run(command, args) {
  const result = spawnSync(command, args, {
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  if (result.error) {
    fail(`Falha ao executar "${command} ${args.join(' ')}": ${result.error.message}`);
  }

  if (typeof result.status === 'number' && result.status !== 0) {
    process.exit(result.status);
  }
}

function prepareSeed() {
  if (!fs.existsSync(snapshotDb)) {
    fail(`Snapshot SQLite não encontrado em: ${snapshotDb}`);
  }

  fs.mkdirSync(e2eDir, { recursive: true });
  fs.mkdirSync(e2eCnabDir, { recursive: true });
  fs.copyFileSync(snapshotDb, e2eDb);
  console.log(`[e2e-stack] Snapshot copiado para: ${e2eDb}`);
}

function up() {
  if (!fs.existsSync(composeFile)) {
    fail(`Compose de teste não encontrado em: ${composeFile}`);
  }

  prepareSeed();
  run('docker', ['compose', '-f', composeFile, 'up', '--build', '-d']);
}

function down() {
  if (!fs.existsSync(composeFile)) {
    fail(`Compose de teste não encontrado em: ${composeFile}`);
  }

  run('docker', ['compose', '-f', composeFile, 'down', '--remove-orphans']);
}

const action = process.argv[2];

switch (action) {
  case 'prepare':
    prepareSeed();
    break;
  case 'up':
    up();
    break;
  case 'down':
    down();
    break;
  default:
    fail('Use: node scripts/e2e-stack.mjs <prepare|up|down>');
}
