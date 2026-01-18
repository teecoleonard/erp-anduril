import { app, BrowserWindow, dialog, shell, ipcMain } from 'electron';
import * as path from 'path';
import { spawn, ChildProcess } from 'child_process';
import * as fs from 'fs';
import * as http from 'http';

let mainWindow: BrowserWindow | null = null;
let backendProcess: ChildProcess | null = null;
let errorWindow: BrowserWindow | null = null; // Mantém referência para evitar garbage collection

const isDev = process.env.NODE_ENV === 'development' || !app.isPackaged;
const BACKEND_PORT = 3000;
const FRONTEND_PORT = 5173;

/**
 * Valida se o executável Node.js é válido e pode ser executado
 * Verifica: existência, permissões, tamanho, assinatura
 */
function validateNodeExecutable(nodePath: string): { valid: boolean; error?: string } {
  try {
    if (!fs.existsSync(nodePath)) {
      return { valid: false, error: `Arquivo não existe: ${nodePath}` };
    }

    const stat = fs.statSync(nodePath);
    if (stat.isDirectory()) {
      return { valid: false, error: `É um diretório, não um executável: ${nodePath}` };
    }

    // Verifica tamanho mínimo (Node.exe deve ter pelo menos 30MB)
    const sizeInMb = stat.size / (1024 * 1024);
    if (stat.size < 30 * 1024 * 1024) {
      return { 
        valid: false, 
        error: `Arquivo muito pequeno (${sizeInMb.toFixed(1)}MB). Pode estar corrompido ou incompleto.` 
      };
    }

    // Verifica permissões de leitura
    try {
      fs.accessSync(nodePath, fs.constants.R_OK);
    } catch {
      return { valid: false, error: `Sem permissão de leitura: ${nodePath}` };
    }

    // Verifica permissões de execução (Windows usa R_OK + X_OK)
    if (process.platform !== 'win32') {
      try {
        fs.accessSync(nodePath, fs.constants.X_OK);
      } catch {
        return { valid: false, error: `Sem permissão de execução: ${nodePath}` };
      }
    }

    // Verifica se começa com assinatura de executável
    const buffer = Buffer.alloc(2);
    const fd = fs.openSync(nodePath, 'r');
    fs.readSync(fd, buffer, 0, 2, 0);
    fs.closeSync(fd);

    // Executáveis Windows começam com "MZ", executáveis Unix com "\x7fELF" ou similar
    const magicNumber = buffer.toString('hex');
    if (process.platform === 'win32') {
      if (magicNumber !== '4d5a') { // "MZ"
        if (loggingInitialized) {
          log(`Aviso: Magic number inesperado para executável Windows: ${magicNumber}`, 'warn');
        }
      }
    }

    return { valid: true };
  } catch (error) {
    return { 
      valid: false, 
      error: `Erro ao validar: ${error instanceof Error ? error.message : String(error)}` 
    };
  }
}

/**
 * Obtém o caminho do executável Node.js a ser usado
 * Tenta usar o Node.js incluído no build primeiro, depois o do sistema
 */
function getNodeExecutablePath(): string {
  if (isDev) {
    // Em desenvolvimento, sempre usa o Node.js do sistema
    if (loggingInitialized) {
      log('Modo desenvolvimento: usando Node.js do sistema');
    }
    return 'node';
  }

  // Em produção, tenta usar o Node.js incluído no build
  const possibleNodePaths = [
    path.join(process.resourcesPath, 'node', 'node.exe'), // Windows - Node.js standalone (PRIORIDADE)
    path.join(process.resourcesPath, 'node', 'bin', 'node.exe'), // Windows - Node.js completo
    path.join(process.resourcesPath, 'node', 'node'), // Linux/Mac - Node.js standalone
    path.join(process.resourcesPath, 'node', 'bin', 'node'), // Linux/Mac - Node.js completo
  ];

  if (loggingInitialized) {
    log(`Procurando Node.js incluído em: ${process.resourcesPath}/node/`);
    possibleNodePaths.forEach((p, i) => {
      log(`  ${i + 1}. ${p} ${fs.existsSync(p) ? '✓' : '✗'}`);
    });
  }

  // Tenta encontrar o Node.js incluído
  for (const nodePath of possibleNodePaths) {
    if (fs.existsSync(nodePath)) {
      if (loggingInitialized) {
        log(`✓ Node.js incluído encontrado: ${nodePath}`);
      }
      return nodePath;
    }
  }

  // Se não encontrou o Node.js incluído, tenta usar o do sistema
  if (loggingInitialized) {
    log('Node.js incluído não encontrado, tentando usar o Node.js do sistema', 'warn');
  }
  
  // Verifica se o Node.js do sistema está disponível
  try {
    const { execSync } = require('child_process');
    execSync('node --version', { stdio: 'ignore', timeout: 2000 });
    if (loggingInitialized) {
      log('✓ Node.js do sistema encontrado e funcionando');
    }
    return 'node';
  } catch (error) {
    // Se não encontrou nem o incluído nem o do sistema, retorna o caminho mais provável
    // e deixa o erro aparecer no spawn
    const fallbackPath = process.platform === 'win32' 
      ? path.join(process.resourcesPath, 'node', 'node.exe')
      : path.join(process.resourcesPath, 'node', 'node');
    
    if (loggingInitialized) {
      log(`✗ Node.js não encontrado (nem incluído nem do sistema)`, 'error');
      log(`  Tentando usar fallback: ${fallbackPath}`, 'warn');
      log(`  process.resourcesPath: ${process.resourcesPath}`, 'warn');
      log(`  Verifique se o Node.js foi incluído no build executando: npm run prepare:node`, 'warn');
    }
    return fallbackPath;
  }
}

// Sistema de logging em arquivo
let logDir: string = '';
let logFile: string = '';
let loggingInitialized = false;

function initializeLogging() {
  if (loggingInitialized) {
    return; // Já inicializado
  }

  try {
    // IMPORTANTE: app.getPath() deve ser chamado APÓS app.whenReady()
    // Para produção, usa o diretório de dados do usuário do Electron (baseado no appId/name)
    // Para desenvolvimento, usa o diretório atual
    const userDataDir = app.getPath('userData');
    logDir = isDev 
      ? path.join(process.cwd(), 'electron-logs')
      : path.join(userDataDir, 'logs');

    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }

    logFile = path.join(logDir, `electron-${new Date().toISOString().split('T')[0]}.log`);
    loggingInitialized = true;
  } catch (error) {
    // Fallback: usa diretório temporário se app.getPath() falhar
    logDir = isDev 
      ? path.join(process.cwd(), 'electron-logs')
      : path.join(process.env.TEMP || process.env.TMP || process.cwd(), 'electron-logs');
    
    if (!fs.existsSync(logDir)) {
      fs.mkdirSync(logDir, { recursive: true });
    }
    
    logFile = path.join(logDir, `electron-${new Date().toISOString().split('T')[0]}.log`);
    loggingInitialized = true;
    console.error('Erro ao inicializar logging com app.getPath(), usando fallback:', error);
  }
}

function log(message: string, level: 'info' | 'error' | 'warn' = 'info') {
  const timestamp = new Date().toISOString();
  const logMessage = `[${timestamp}] [${level.toUpperCase()}] ${message}\n`;
  
  // Log no console (visível no terminal em dev)
  if (level === 'error') {
    console.error(logMessage.trim());
  } else if (level === 'warn') {
    console.warn(logMessage.trim());
  } else {
    console.log(logMessage.trim());
  }
  
  // Log em arquivo (apenas se logging foi inicializado)
  if (loggingInitialized && logFile) {
    try {
      fs.appendFileSync(logFile, logMessage);
    } catch (error) {
      console.error('Erro ao escrever no log:', error);
    }
  }
}

/**
 * Escapa caracteres especiais HTML para prevenir XSS
 */
function escapeHtml(text: string): string {
  const map: { [key: string]: string } = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;',
  };
  return text.replace(/[&<>"']/g, (m) => map[m]);
}

function showErrorDialog(title: string, content: string, details?: string) {
  // Garante que logFile e logDir tenham valores válidos mesmo se logging não foi inicializado
  const safeLogFile = logFile || 'N/A (logging não inicializado)';
  const safeLogDir = logDir || process.cwd();
  
  if (mainWindow) {
    dialog.showMessageBox(mainWindow, {
      type: 'error',
      title,
      message: content,
      detail: details || `Verifique o arquivo de log: ${safeLogFile}`,
      buttons: ['OK', 'Abrir Pasta de Logs'],
    }).then((result) => {
      if (result.response === 1 && safeLogDir) {
        // Abrir pasta de logs (usa safeLogDir que tem fallback válido)
        shell.openPath(safeLogDir);
      }
    });
  } else {
    // Se a janela ainda não existe, criar uma temporária para mostrar o erro
    // IMPORTANTE: Usar variável de módulo para evitar garbage collection
    if (errorWindow) {
      errorWindow.focus();
      return;
    }
    
    errorWindow = new BrowserWindow({
      width: 600,
      height: 400,
      show: false,
    });
    
    // IMPORTANTE: Valores são inseridos em um template literal TypeScript e depois codificados via encodeURIComponent()
    // 1. Escapar HTML para prevenir XSS quando o HTML for renderizado no navegador
    // 2. NÃO precisamos de escapeJsTemplateLiteral() porque:
    //    - O template literal TypeScript já lida corretamente com interpolação
    //    - encodeURIComponent() codifica tudo de forma segura
    //    - Escapar template literals causaria backslashes literais no HTML renderizado
    const escapedTitle = escapeHtml(title);
    const escapedContent = escapeHtml(content);
    const escapedDetails = details ? escapeHtml(details) : '';
    const escapedLogFile = escapeHtml(safeLogFile);
    
    errorWindow.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>Erro - ERP Anduril</title>
        <style>
          body { font-family: Arial, sans-serif; padding: 20px; }
          h1 { color: #d32f2f; }
          pre { background: #f5f5f5; padding: 10px; border-radius: 4px; overflow: auto; }
        </style>
      </head>
      <body>
        <h1>${escapedTitle}</h1>
        <p>${escapedContent}</p>
        ${escapedDetails ? '<pre>' + escapedDetails + '</pre>' : ''}
        <p><strong>Arquivo de log:</strong> ${escapedLogFile}</p>
      </body>
      </html>
    `)}`);
    
    errorWindow.show();
    
    // Limpar referência quando a janela for fechada
    errorWindow.on('closed', () => {
      errorWindow = null;
    });
  }
}

// Buffer para armazenar mensagens antes da janela estar pronta
let statusBuffer: Array<{ status: 'loading' | 'ready' | 'error'; message: string; progress?: number }> = [];

/**
 * Envia status do backend para o frontend
 */
function sendBackendStatus(status: 'loading' | 'ready' | 'error', message: string, progress?: number) {
  const statusData = { status, message, progress };
  
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
    try {
      mainWindow.webContents.send('backend:status', statusData);
    } catch (error) {
      log(`Erro ao enviar status para frontend: ${error instanceof Error ? error.message : String(error)}`, 'error');
    }
  } else {
    // Se a janela ainda não está pronta, armazena no buffer
    statusBuffer.push(statusData);
    log(`Status armazenado no buffer (janela não pronta): ${message}`, 'info');
  }
}

/**
 * Envia todas as mensagens do buffer quando a janela estiver pronta
 */
function flushStatusBuffer() {
  if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents && statusBuffer.length > 0) {
    log(`Enviando ${statusBuffer.length} mensagens do buffer para o frontend`, 'info');
    const messagesToSend = [...statusBuffer]; // Copia o array antes de limpar
    statusBuffer = []; // Limpa o buffer antes de enviar
    
    messagesToSend.forEach((statusData) => {
      try {
        if (mainWindow && !mainWindow.isDestroyed() && mainWindow.webContents) {
          mainWindow.webContents.send('backend:status', statusData);
        }
      } catch (error) {
        log(`Erro ao enviar mensagem do buffer: ${error instanceof Error ? error.message : String(error)}`, 'error');
      }
    });
  }
}

/**
 * Registra handlers IPC para comunicação com o frontend
 */
function registerIpcHandlers() {
  // Backend: Solicitar status atual
  ipcMain.on('backend:getStatus', () => {
    if (backendProcess && !backendProcess.killed && backendProcess.exitCode === null) {
      sendBackendStatus('ready', 'Backend está rodando', 100);
    } else {
      sendBackendStatus('loading', 'Verificando status do backend...', 0);
    }
  });
  // Dialog: Abrir diálogo de save (salvar arquivo)
  ipcMain.handle('dialog:showSaveDialog', async (_event, options) => {
    if (!mainWindow) {
      throw new Error('Janela principal não inicializada');
    }
    
    const result = await dialog.showSaveDialog(mainWindow, options);
    return result;
  });

  // Dialog: Abrir diálogo de open (selecionar arquivo)
  ipcMain.handle('dialog:showOpenDialog', async (_event, options) => {
    if (!mainWindow) {
      throw new Error('Janela principal não inicializada');
    }
    
    const result = await dialog.showOpenDialog(mainWindow, options);
    return result;
  });

  // Dialog: Abrir diálogo para selecionar pasta
  ipcMain.handle('dialog:showOpenDirectoryDialog', async (_event, options = {}) => {
    if (!mainWindow) {
      throw new Error('Janela principal não inicializada');
    }
    
    const result = await dialog.showOpenDialog(mainWindow, {
      ...options,
      properties: ['openDirectory'],
    });
    return result;
  });

  // File: Salvar arquivo no sistema de arquivos
  ipcMain.handle('file:save', async (_event, { filePath, data }) => {
    try {
      // Importar validações
      const { validateFilePath, ALLOWED_EXTENSIONS } = await import('./src/utils/file-validation');
      
      // Validar path para segurança
      const filename = path.basename(filePath);
      const pathErrors = validateFilePath(filePath, filename);
      
      if (pathErrors.length > 0) {
        const errorMsg = pathErrors.join('; ');
        log(`Validação de path falhou: ${errorMsg}`, 'error');
        throw new Error(`Caminho de arquivo inválido: ${errorMsg}`);
      }

      // Validar extensão (permitir extensões comuns de CNAB)
      const ext = path.extname(filename).toLowerCase();
      const allowedExts = [
        ...ALLOWED_EXTENSIONS.CNAB,
        ...ALLOWED_EXTENSIONS.RETORNO,
        ...ALLOWED_EXTENSIONS.BACKUP,
      ] as string[];
      
      if (!allowedExts.includes(ext)) {
        const exts = allowedExts.join(', ');
        throw new Error(`Extensão não permitida: ${ext}. Permitidas: ${exts}`);
      }

      // Validar tamanho (limite 50MB)
      const maxSize = 50 * 1024 * 1024;
      if (data.length > maxSize) {
        throw new Error(`Arquivo muito grande. Máximo: 50MB. Atual: ${(data.length / 1024 / 1024).toFixed(2)}MB`);
      }

      // Garante que o diretório existe
      const dirPath = path.dirname(filePath);
      if (!fs.existsSync(dirPath)) {
        fs.mkdirSync(dirPath, { recursive: true });
      }

      // Salva o arquivo (usar promises para não bloquear event loop)
      const fsPromises = require('fs/promises');
      await fsPromises.writeFile(filePath, data, 'utf-8');
      
      log(`Arquivo salvo com sucesso: ${filePath}`);
      return { success: true, filePath };
    } catch (error) {
      const errorMsg = error instanceof Error ? error.message : String(error);
      log(`Erro ao salvar arquivo: ${errorMsg}`, 'error');
      throw error;
    }
  });

  log('IPC handlers registrados com sucesso');
}

function startBackend(): Promise<void> {
  return new Promise((resolve, reject) => {
    let timeoutId: NodeJS.Timeout | null = null;
    let hasResolvedOrRejected = false;

    let progressIntervalId: NodeJS.Timeout | null = null;
    
    const cleanup = () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
      if (progressIntervalId) {
        clearInterval(progressIntervalId);
        progressIntervalId = null;
      }
    };

    const safeReject = (error: Error) => {
      if (!hasResolvedOrRejected) {
        hasResolvedOrRejected = true;
        cleanup();
        reject(error);
      }
    };

    const safeResolve = () => {
      if (!hasResolvedOrRejected) {
        hasResolvedOrRejected = true;
        cleanup();
        resolve();
      }
    };

    if (isDev) {
      // Em desenvolvimento, verifica se o backend está rodando ou tenta iniciá-lo
      sendBackendStatus('loading', 'Verificando backend...', 10);
      
      const backendPath = path.join(__dirname, '../backend');
      const backendMainPath = path.join(backendPath, 'dist/main.js');
      
      // Verifica se o backend já está compilado
      if (!fs.existsSync(backendMainPath)) {
        log('Backend não compilado. Verificando se está rodando separadamente...', 'warn');
        sendBackendStatus('loading', 'Backend não compilado. Verificando se está rodando...', 20);
        
        // Tenta verificar se o backend está rodando na porta 3000
        // Usa qualquer endpoint para verificar se o servidor está respondendo
        const checkBackendRunning = (): Promise<boolean> => {
          return new Promise((resolve) => {
            sendBackendStatus('loading', 'Conectando ao backend...', 30);
            const req = http.get(`http://localhost:${BACKEND_PORT}/clientes`, { timeout: 2000 }, (res) => {
              // Qualquer resposta HTTP indica que o servidor está rodando
              // (mesmo 404 ou 500 significa que o servidor está ativo)
              resolve(res.statusCode !== undefined);
            });
            
            req.on('error', () => {
              resolve(false);
            });
            
            req.on('timeout', () => {
              req.destroy();
              resolve(false);
            });
          });
        };
        
        // Verifica se o backend está rodando
        checkBackendRunning().then((isRunning) => {
          if (isRunning) {
            log('Backend detectado rodando separadamente');
            sendBackendStatus('ready', 'Backend conectado com sucesso!', 100);
            safeResolve();
          } else {
            // Em desenvolvimento, permite que o app abra mesmo sem backend
            // para permitir testar a interface
            const warningMsg = 'Backend não está disponível. O aplicativo abrirá, mas algumas funcionalidades podem não funcionar.\n\nPara iniciar o backend:\n1. cd backend\n2. npm run build\n3. npm run start:dev';
            log(warningMsg, 'warn');
            sendBackendStatus('ready', 'Aplicativo iniciado (backend não disponível)', 100);
            // Resolve mesmo sem backend para permitir testar
            safeResolve();
          }
        });
        
        return;
      }

      sendBackendStatus('loading', 'Iniciando backend...', 40);
      const nodeExecutable = getNodeExecutablePath();
      backendProcess = spawn(nodeExecutable, [backendMainPath], {
        cwd: backendPath,
        stdio: 'inherit',
        env: { ...process.env, PORT: String(BACKEND_PORT) },
      });

      backendProcess.on('error', (error: Error) => {
        const errorMsg = `Erro ao iniciar backend: ${error.message}`;
        log(errorMsg, 'error');
        log(`Stack: ${error.stack}`, 'error');
        sendBackendStatus('error', errorMsg, 0);
        safeReject(error);
      });

      backendProcess.on('exit', (code) => {
        // Limpa o timeout quando o backend sai
        cleanup();
        
        // Se o backend sair antes do timeout, isso indica falha na inicialização
        // Mesmo código 0 é problemático se ocorrer durante a inicialização
        if (!hasResolvedOrRejected) {
          if (code !== 0 && code !== null) {
            const errorMsg = `Backend encerrado com código ${code}`;
            log(errorMsg, 'error');
            sendBackendStatus('error', errorMsg, 0);
            safeReject(new Error(`Backend falhou ao iniciar com código de saída ${code}`));
          } else {
            const errorMsg = `Backend encerrado inesperadamente durante a inicialização (código ${code})`;
            log(errorMsg, 'error');
            sendBackendStatus('error', errorMsg, 0);
            safeReject(new Error('Backend encerrou antes de completar a inicialização'));
          }
        } else {
          log(`Backend encerrado com código ${code}`, 'warn');
        }
      });

      // Aguarda um pouco para o backend iniciar
      sendBackendStatus('loading', 'Aguardando backend iniciar...', 60);
      
      // Atualiza progresso gradualmente
      let progressCounter = 60;
      progressIntervalId = setInterval(() => {
        if (progressCounter < 90) {
          progressCounter += 5;
          sendBackendStatus('loading', 'Inicializando módulos do backend...', progressCounter);
        }
      }, 500);
      
      timeoutId = setTimeout(() => {
        cleanup();
        // Verifica se o processo ainda está rodando antes de resolver
        if (backendProcess && !backendProcess.killed && backendProcess.exitCode === null) {
          // Verifica se o processo realmente está rodando
          try {
            // Se chegou aqui sem erro de exit, assume que está rodando
            log('Backend iniciado com sucesso');
            sendBackendStatus('loading', 'Verificando conexão...', 95);
            sendBackendStatus('ready', 'Backend iniciado com sucesso!', 100);
            safeResolve();
          } catch (error) {
            sendBackendStatus('error', `Erro: ${error instanceof Error ? error.message : String(error)}`, 0);
            safeReject(error as Error);
          }
        } else {
          const errorMsg = 'Backend não está rodando após o timeout de 5 segundos';
          log(errorMsg, 'error');
          sendBackendStatus('error', errorMsg, 0);
          safeReject(new Error(errorMsg));
        }
      }, 5000); // Timeout de 5 segundos para dar tempo suficiente ao backend iniciar
    } else {
      // Em produção, sempre inicia o backend
      // Em produção empacotada, os arquivos estão em resources/app.asar ou resources/app
      // __dirname aponta para resources/app.asar/dist ou resources/app/dist
      let backendMainPath: string;
      
      sendBackendStatus('loading', 'Localizando arquivos do backend...', 10);
      
      // Tenta diferentes caminhos possíveis
      // IMPORTANTE: O backend está em extraResources (fora do asar) para poder ser executado
      const possiblePaths = [
        path.join(__dirname, '../backend/dist/main.js'), // Desenvolvimento
        path.join(process.resourcesPath, 'backend', 'dist', 'main.js'), // Produção - extraResources (PRIORIDADE)
        path.join(process.resourcesPath, 'app.asar.unpacked', 'backend', 'dist', 'main.js'), // Fallback - asarUnpack
        path.join(process.resourcesPath, 'app', 'backend', 'dist', 'main.js'), // Fallback alternativo
        path.join(app.getAppPath(), 'backend', 'dist', 'main.js'), // Último recurso
      ];
      
      log(`Procurando backend em: ${possiblePaths.join(', ')}`);
      sendBackendStatus('loading', 'Verificando caminhos do backend...', 20);
      
      backendMainPath = possiblePaths.find(p => fs.existsSync(p)) || '';
      
      if (!backendMainPath || !fs.existsSync(backendMainPath)) {
        const errorMsg = `Backend não encontrado. Caminhos testados:\n${possiblePaths.join('\n')}\n__dirname: ${__dirname}\nprocess.resourcesPath: ${process.resourcesPath}\napp.getAppPath(): ${app.getAppPath()}`;
        log(errorMsg, 'error');
        sendBackendStatus('error', 'Backend não encontrado nos caminhos esperados', 0);
        reject(new Error(errorMsg));
        return;
      }
      
      log(`Backend encontrado em: ${backendMainPath}`);
      sendBackendStatus('loading', 'Backend encontrado. Verificando dependências...', 30);
      
      // Deriva o diretório raiz do backend a partir do caminho encontrado
      // backendMainPath está em: .../backend/dist/main.js
      // backendRoot deve ser: .../backend (diretório pai de dist/)
      const backendDir = path.dirname(backendMainPath); // .../backend/dist
      const backendRoot = path.dirname(backendDir); // .../backend (raiz do backend)
      const backendNodeModules = path.join(backendRoot, 'node_modules');
      
      log(`Diretório raiz do backend (derivado): ${backendRoot}`);
      log(`Diretório de trabalho do backend: ${backendDir}`);
      log(`Node modules esperado em: ${backendNodeModules}`);
      
      // Verifica se node_modules existe
      if (!fs.existsSync(backendNodeModules)) {
        const errorMsg = `Node modules não encontrado em: ${backendNodeModules}\nCertifique-se de que as dependências do backend foram instaladas e incluídas no build.`;
        log(errorMsg, 'error');
        sendBackendStatus('error', 'Dependências do backend não encontradas', 0);
        reject(new Error(errorMsg));
        return;
      }
      
      log(`Node modules encontrado: ${backendNodeModules}`);
      sendBackendStatus('loading', 'Dependências verificadas. Localizando Node.js...', 50);

      // Captura stdout e stderr para logging
      // IMPORTANTE: Especificar stdio como 'pipe' para capturar stdout/stderr
      // O cwd é o diretório raiz do backend para que o Node.js encontre node_modules automaticamente
      // NOTA: NODE_PATH não é necessário aqui porque o Node.js procura node_modules automaticamente
      // no diretório atual (cwd) e nos diretórios pais quando cwd está correto
      const nodeExecutable = getNodeExecutablePath();
      log(`Usando Node.js: ${nodeExecutable}`);
      sendBackendStatus('loading', 'Node.js encontrado. Iniciando backend...', 60);
      
      // Verifica se o executável existe antes de tentar spawnar
      if (!fs.existsSync(nodeExecutable) && nodeExecutable !== 'node') {
        const errorMsg = `Node.js não encontrado em: ${nodeExecutable}\n\n` +
          `O Node.js não foi incluído no build ou não está no caminho esperado.\n` +
          `Para incluir o Node.js no build, execute:\n` +
          `  cd electron && npm run prepare:node\n\n` +
          `process.resourcesPath: ${process.resourcesPath}\n` +
          `Caminhos testados:\n` +
          `  - ${path.join(process.resourcesPath, 'node', 'node.exe')}\n` +
          `  - ${path.join(process.resourcesPath, 'node', 'bin', 'node.exe')}`;
        log(errorMsg, 'error');
        sendBackendStatus('error', 'Node.js não encontrado', 0);
        reject(new Error(errorMsg));
        return;
      }
      
      sendBackendStatus('loading', 'Iniciando processo do backend...', 70);
      
      // Valida o executável Node.js antes de tentar spawnar
      const nodeValidation = validateNodeExecutable(nodeExecutable);
      if (!nodeValidation.valid) {
        const errorMsg = `❌ Node.js inválido ou corrompido:\n${nodeValidation.error}\n\nResposta:\n1. Verifique se o build incluiu o Node.js: npm run prepare:node\n2. Reconstrua o instalador: npm run package:win\n3. Reinstale o aplicativo`;
        log(errorMsg, 'error');
        sendBackendStatus('error', 'Node.js corrompido ou inválido', 0);
        reject(new Error(errorMsg));
        return;
      }

      log(`✓ Node.js validado: ${nodeExecutable} (${(fs.statSync(nodeExecutable).size / (1024 * 1024)).toFixed(1)}MB)`);
      sendBackendStatus('loading', 'Node.js validado. Iniciando processo...', 72);
      
      backendProcess = spawn(nodeExecutable, [backendMainPath], {
        cwd: backendRoot, // Usa o diretório raiz - Node.js procura node_modules aqui automaticamente
        env: { 
          ...process.env, 
          NODE_ENV: 'production', 
          PORT: String(BACKEND_PORT)
          // NODE_PATH removido - não é necessário quando cwd está correto
        },
        stdio: ['ignore', 'pipe', 'pipe'], // stdin: ignore, stdout: pipe, stderr: pipe
      });
      
      log(`Backend iniciando com cwd: ${backendRoot}`);
      sendBackendStatus('loading', 'Backend iniciando. Carregando módulos...', 75);
      
      // Captura primeira linha de erro do stderr para diagnóstico
      let firstStderrLine: string | null = null;
      let stderrCollected = false;
      
      // Log de stdout (agora funciona porque stdio está configurado como 'pipe')
      if (backendProcess.stdout) {
        backendProcess.stdout.on('data', (data) => {
          const output = data.toString().trim();
          log(`Backend stdout: ${output}`);
          // Envia logs importantes para o frontend
          if (output.includes('Application is running') || output.includes('listening')) {
            sendBackendStatus('loading', 'Backend carregando módulos...', 85);
          }
        });
      }
      
      // Log de stderr (agora funciona porque stdio está configurado como 'pipe')
      if (backendProcess.stderr) {
        backendProcess.stderr.on('data', (data) => {
          const output = data.toString().trim();
          log(`Backend stderr: ${output}`, 'error');
          
          // Captura a primeira linha de erro para diagnóstico
          if (!stderrCollected && output.length > 0) {
            firstStderrLine = output;
            stderrCollected = true;
          }
          
          // Não envia todos os stderr como erro, apenas os críticos
          if (output.toLowerCase().includes('error') && !output.toLowerCase().includes('warn')) {
            sendBackendStatus('loading', `Aviso: ${output.substring(0, 50)}...`, 80);
          }
        });
      }

      backendProcess.on('error', (error: Error) => {
        const errorMsg = `Erro ao iniciar backend: ${error.message}`;
        log(errorMsg, 'error');
        log(`Stack: ${error.stack}`, 'error');
        sendBackendStatus('error', errorMsg, 0);
        safeReject(error);
      });

      backendProcess.on('exit', (code) => {
        // Limpa o timeout quando o backend sai
        cleanup();
        
        // Se o backend sair antes do timeout, isso indica falha na inicialização
        // Mesmo código 0 é problemático se ocorrer durante a inicialização
        if (!hasResolvedOrRejected) {
          if (code !== 0 && code !== null) {
            let detailedError = `Backend encerrado com código ${code}`;
            
            // Tenta adicionar a primeira linha de erro do stderr para diagnóstico
            if (firstStderrLine) {
              detailedError += `\n\nPrimeira linha de erro:\n${firstStderrLine}`;
            }
            
            // Adiciona sugestões baseadas no código de erro
            if (code === 1) {
              detailedError += `\n\nPossíveis causas:\n` +
                `1. Módulo não encontrado (melhor-sqlite3, axios, etc.)\n` +
                `2. Erro ao conectar ao banco de dados\n` +
                `3. Porta ${BACKEND_PORT} já está em uso\n` +
                `4. Arquivo de configuração corrompido\n\n` +
                `Solução:\n` +
                `- Verifique os logs completos em: ${logFile}\n` +
                `- Recrie o instalador: cd electron && npm run prepare:all && npm run package:win`;
            } else if (code === 127) {
              detailedError += `\n\nCódigo 127: Comando não encontrado\n` +
                `Provavelmente o Node.js ou suas dependências não foram encontradas.`;
            }
            
            log(detailedError, 'error');
            sendBackendStatus('error', detailedError, 0);
            safeReject(new Error(detailedError));
          } else {
            const errorMsg = `Backend encerrado inesperadamente durante a inicialização (código ${code})`;
            log(errorMsg, 'error');
            sendBackendStatus('error', errorMsg, 0);
            safeReject(new Error('Backend encerrou antes de completar a inicialização'));
          }
        } else {
          log(`Backend encerrado com código ${code}`, 'warn');
        }
      });

      // Atualiza progresso gradualmente
      let progressCounter = 80;
      progressIntervalId = setInterval(() => {
        if (progressCounter < 95) {
          progressCounter += 3;
          sendBackendStatus('loading', 'Aguardando backend inicializar...', progressCounter);
        }
      }, 400);
      
      timeoutId = setTimeout(() => {
        cleanup();
        // Verifica se o processo ainda está rodando antes de resolver
        if (backendProcess && !backendProcess.killed && backendProcess.exitCode === null) {
          log('Backend iniciado com sucesso');
          sendBackendStatus('loading', 'Verificando conexão...', 98);
          sendBackendStatus('ready', 'Backend iniciado com sucesso!', 100);
          safeResolve();
        } else {
          const errorMsg = 'Backend não está rodando após o timeout de 5 segundos';
          log(errorMsg, 'error');
          sendBackendStatus('error', errorMsg, 0);
          safeReject(new Error(errorMsg));
        }
      }, 5000); // Timeout de 5 segundos para dar tempo suficiente ao backend iniciar
    }
  });
}

/**
 * Para o processo do backend
 */
function stopBackend() {
  if (backendProcess) {
    log('Encerrando backend...');
    backendProcess.kill('SIGTERM');
    backendProcess = null;
  }
}

/**
 * Cria a janela principal da aplicação
 */
function createWindow() {
  // Determina o caminho do ícone baseado no ambiente
  let iconPath: string | undefined;
  if (isDev) {
    // Em desenvolvimento, usa o caminho relativo ao diretório do projeto
    const devIconPath = path.join(__dirname, '../build/icon.ico');
    if (fs.existsSync(devIconPath)) {
      iconPath = devIconPath;
      log(`Ícone encontrado em desenvolvimento: ${iconPath}`);
    } else {
      log(`Ícone não encontrado em desenvolvimento: ${devIconPath}`, 'warn');
    }
  } else {
    // Em produção, tenta múltiplos caminhos possíveis
    // O ícone está em extraResources, então fica em process.resourcesPath/build/icon.ico
    const possibleIconPaths = [
      path.join(process.resourcesPath, 'build', 'icon.ico'), // Prioridade: extraResources
      path.join(__dirname, '../build/icon.ico'), // Fallback 1
      path.join(app.getAppPath(), 'build', 'icon.ico'), // Fallback 2
    ];
    
    log(`Procurando ícone em produção nos seguintes caminhos:`);
    possibleIconPaths.forEach((p, i) => {
      log(`  ${i + 1}. ${p}`);
    });
    
    for (const testPath of possibleIconPaths) {
      if (fs.existsSync(testPath)) {
        iconPath = testPath;
        log(`Ícone encontrado em produção: ${iconPath}`);
        break;
      }
    }
    
    if (!iconPath) {
      log(`Ícone não encontrado em nenhum dos caminhos testados`, 'warn');
    }
  }

  mainWindow = new BrowserWindow({
    width: 1200,
    height: 800,
    minWidth: 800,
    minHeight: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      preload: path.join(__dirname, 'preload.js'),
      webSecurity: true, // Mantém segurança em produção
    },
    icon: iconPath, // Ícone do aplicativo (janela)
    show: false, // Não mostra até carregar
  });

  // Mostra a janela quando estiver pronta
  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  // IMPORTANTE: Registrar event listeners ANTES de iniciar qualquer operação de carregamento
  // para garantir que eventos rápidos sejam capturados
  
  // Evento quando a página termina de carregar
  mainWindow.webContents.on('did-finish-load', () => {
    log('Página terminou de carregar');
    
    // Envia todas as mensagens do buffer que foram armazenadas antes da janela estar pronta
    flushStatusBuffer();
    
    // Se o backend já estiver rodando, envia status 'ready' imediatamente
    // Isso garante que o frontend saiba que o backend está pronto mesmo se a mensagem foi perdida
    if (backendProcess && !backendProcess.killed && backendProcess.exitCode === null) {
      log('Backend já está rodando. Enviando status ready para frontend...');
      sendBackendStatus('ready', 'Backend está rodando', 100);
    }
    
    // Verifica se o conteúdo foi realmente carregado e registra listeners de erro
    if (!isDev) {
      mainWindow?.webContents.executeJavaScript(`
        (function() {
          // Registra listeners de erro globalmente
          window.addEventListener('error', (event) => {
            console.error('Erro JavaScript:', event.error || event.message, 'em', event.filename, 'linha', event.lineno);
          });
          
          window.addEventListener('unhandledrejection', (event) => {
            console.error('Promise rejeitada:', event.reason);
          });
          
          // Verifica estado da página
          const root = document.getElementById('root');
          const scripts = document.querySelectorAll('script[src]');
          const styles = document.querySelectorAll('link[rel="stylesheet"]');
          
          // Verifica se React está funcionando
          const reactWorking = root && root.children.length > 0;
          
          return {
            rootExists: !!root,
            rootHasContent: root ? root.innerHTML.length > 0 : false,
            reactWorking: reactWorking,
            scriptsCount: scripts.length,
            stylesCount: styles.length,
            scripts: Array.from(scripts).map(s => s.src),
            styles: Array.from(styles).map(s => s.href),
            bodyHTML: document.body ? document.body.innerHTML.substring(0, 200) : 'no body',
            documentTitle: document.title,
            windowLocation: window.location.href
          };
        })();
      `).then((result: any) => {
        log(`Estado da página após carregamento: ${JSON.stringify(result, null, 2)}`);
        
        // Se o root não tem conteúdo, pode ser um problema de carregamento de recursos
        if (result && !result.rootHasContent && result.scriptsCount === 0) {
          log('AVISO: Página carregou mas não há scripts ou conteúdo no root. Possível problema com recursos estáticos.', 'warn');
        }
        
        // Se React não está funcionando, pode ser um problema de inicialização
        if (result && result.rootHasContent && !result.reactWorking) {
          log('AVISO: Root tem conteúdo mas React não parece estar renderizando componentes. Possível erro de JavaScript.', 'warn');
        }
      }).catch((error) => {
        log(`Erro ao verificar estado da página: ${error instanceof Error ? error.message : String(error)}`, 'error');
      });
    }
  });
  
  // Evento quando o DOM está pronto
  mainWindow.webContents.on('dom-ready', () => {
    log('DOM está pronto');
  });
  
  // Evento quando há erros de console (JavaScript)
  mainWindow.webContents.on('console-message', (_event, level, message, line, sourceId) => {
    const logLevel = level === 0 ? 'info' : level === 1 ? 'warn' : 'error';
    log(`Console [${logLevel}]: ${message} (${sourceId}:${line})`, logLevel);
  });
  
  // Evento quando recursos falham ao carregar
  mainWindow.webContents.on('did-fail-load', (_event, errorCode, errorDescription, validatedURL, isMainFrame) => {
    const errorMsg = `Erro ao carregar ${isMainFrame ? '[MAIN FRAME]' : '[SUB-RESOURCE]'}: ${errorCode} - ${errorDescription} (URL: ${validatedURL})`;
    log(errorMsg, 'error');
    
    if (isMainFrame) {
      // Erro no frame principal (a página HTML)
      if (isDev) {
        // IMPORTANTE: Valores são inseridos em um template literal JavaScript (backticks), então precisamos:
        // 1. Escapar HTML para prevenir XSS quando inserido via innerHTML
        // 2. Escapar backticks e backslashes para prevenir quebra do template literal JavaScript
        // NOTA: A ordem é crítica - backslashes devem ser escapados ANTES de backticks para evitar duplo escape
        const escapedErrorCode = escapeHtml(String(errorCode)).replace(/\\/g, '\\\\').replace(/`/g, '\\`');
        const escapedErrorDescription = escapeHtml(errorDescription).replace(/\\/g, '\\\\').replace(/`/g, '\\`');
        
        mainWindow?.webContents.executeJavaScript(`
          document.body.innerHTML = \`<div style="padding: 20px; font-family: Arial;">
            <h1>Erro ao conectar ao frontend</h1>
            <p>Certifique-se de que o Vite está rodando na porta ${FRONTEND_PORT}</p>
            <p>Execute: cd frontend && npm run dev</p>
            <p><strong>Erro:</strong> ${escapedErrorCode} - ${escapedErrorDescription}</p>
          </div>\`;
        `);
      } else {
        showErrorDialog(
          'Erro ao Carregar Aplicação',
          'Não foi possível carregar a interface do aplicativo.',
          `Código: ${errorCode}\nDescrição: ${errorDescription}\nURL: ${validatedURL}`
        );
      }
    } else {
      // Erro em um recurso (JS, CSS, imagem, etc.)
      log(`Recurso falhou ao carregar: ${validatedURL}`, 'warn');
    }
  });

  // Agora inicia o carregamento APÓS registrar os event listeners
  // Em desenvolvimento: carrega do Vite
  if (isDev) {
    const viteUrl = `http://localhost:${FRONTEND_PORT}`;
    log(`Carregando frontend de: ${viteUrl}`);
    mainWindow.loadURL(viteUrl);
    mainWindow.webContents.openDevTools();
  } else {
    // Em produção: carrega arquivo estático
    // O frontend está dentro do .asar (arquivo compactado)
    // app.getAppPath() retorna o caminho do .asar: resources/app.asar
    const appPath = app.getAppPath();
    
    // Tenta múltiplos caminhos possíveis onde o frontend pode estar
    // O frontend é incluído no array "files" do electron-builder como "../frontend/dist/**/*"
    // então fica em frontend/dist/ dentro do .asar
    const possibleFrontendPaths = [
      path.join(appPath, 'frontend', 'dist', 'index.html'), // Caminho principal (dentro do .asar)
      path.join(__dirname, '..', 'frontend', 'dist', 'index.html'), // Relativo ao __dirname (app.asar/dist -> app.asar/frontend/dist)
    ];
    
    log(`Procurando frontend nos seguintes caminhos:`);
    possibleFrontendPaths.forEach((p, i) => {
      log(`  ${i + 1}. ${p}`);
    });
    log(`app.getAppPath(): ${appPath}`);
    log(`__dirname: ${__dirname}`);
    log(`process.resourcesPath: ${process.resourcesPath}`);
    
    // NOTA: fs.existsSync pode não funcionar corretamente com arquivos dentro do .asar
    // O Electron tem suporte nativo para arquivos dentro do .asar, mas existsSync pode falhar
    // A melhor abordagem é tentar carregar diretamente e deixar o did-fail-load capturar erros
    let frontendPath: string | null = null;
    let found = false;
    
    // Tenta verificar se algum caminho existe (pode falhar para arquivos dentro do .asar)
    for (const testPath of possibleFrontendPaths) {
      try {
        if (fs.existsSync(testPath)) {
          frontendPath = testPath;
          found = true;
          log(`Frontend encontrado via existsSync em: ${frontendPath}`);
          break;
        }
      } catch (error) {
        // Ignora erros de verificação
        log(`Erro ao verificar caminho ${testPath}: ${error instanceof Error ? error.message : String(error)}`, 'warn');
      }
    }
    
    // Se não encontrou via existsSync, usa o caminho principal
    // O loadFile() do Electron pode funcionar mesmo que existsSync falhe para arquivos dentro do .asar
    if (!found) {
      frontendPath = possibleFrontendPaths[0];
      log(`existsSync não encontrou o arquivo, tentando carregar diretamente: ${frontendPath}`);
      log(`(loadFile() pode funcionar mesmo que existsSync falhe para arquivos dentro do .asar)`);
    }
    
    // Valida que temos um caminho antes de tentar carregar
    if (!frontendPath) {
      const errorMsg = `Nenhum caminho válido encontrado para o frontend.\nCaminhos testados:\n${possibleFrontendPaths.join('\n')}`;
      log(errorMsg, 'error');
      showErrorDialog(
        'Erro ao Carregar Frontend',
        'Não foi possível determinar o caminho do frontend.',
        errorMsg
      );
      return;
    }
    
    // Tenta carregar o arquivo
    // Se falhar, o evento did-fail-load (registrado acima) será capturado e mostrará o erro
    try {
      mainWindow.loadFile(frontendPath);
      log(`Comando loadFile() executado para: ${frontendPath}`);
    } catch (error) {
      const errorMsg = `Erro ao executar loadFile() para: ${frontendPath}\nErro: ${error instanceof Error ? error.message : String(error)}`;
      log(errorMsg, 'error');
      showErrorDialog(
        'Erro ao Carregar Frontend',
        'Não foi possível carregar o arquivo do frontend.',
        errorMsg
      );
    }
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single instance lock - evita múltiplas instâncias
const gotTheLock = app.requestSingleInstanceLock();

if (!gotTheLock) {
  log('Outra instância já está rodando. Encerrando...', 'warn');
  app.quit();
} else {
  app.on('second-instance', () => {
    // Quando outra instância tenta abrir, foca na janela existente
    if (mainWindow) {
      if (mainWindow.isMinimized()) {
        mainWindow.restore();
      }
      mainWindow.focus();
    }
  });

  // Quando o app está pronto
  app.whenReady().then(async () => {
    // IMPORTANTE: Inicializa logging APÓS app.whenReady() para garantir que app.getPath() retorne valores corretos
    initializeLogging();
    
    // Registra handlers IPC ANTES de criar a janela
    registerIpcHandlers();
    
    log('Aplicação iniciando...');
    log(`Modo: ${isDev ? 'Desenvolvimento' : 'Produção'}`);
    log(`app.getName(): ${app.getName()}`);
    log(`app.getPath('userData'): ${app.getPath('userData')}`);
    log(`__dirname: ${__dirname}`);
    log(`process.resourcesPath: ${process.resourcesPath}`);
    log(`app.getAppPath(): ${app.getAppPath()}`);
    log(`app.isPackaged: ${app.isPackaged}`);
    log(`Logs salvos em: ${logFile}`);
    
    // Em desenvolvimento, sempre cria a janela para permitir testar
    // O loading screen mostrará o status do backend
    if (isDev) {
      log('Modo desenvolvimento: criando janela imediatamente');
      createWindow();
      
      // Tenta iniciar o backend em background (não bloqueia)
      startBackend().then(() => {
        log('Backend iniciado com sucesso');
      }).catch((error) => {
        const errorMsg = error instanceof Error ? error.message : String(error);
        log(`Backend não iniciado: ${errorMsg}`, 'warn');
        log('Aplicativo continuará funcionando, mas o backend não está disponível', 'warn');
      });
    } else {
      // Em produção, backend é obrigatório
      try {
        log('Iniciando backend...');
        await startBackend();
        log('Backend iniciado com sucesso');
        
        // Cria a janela imediatamente após o backend estar pronto
        // O flushStatusBuffer enviará todas as mensagens quando a janela carregar
        log('Criando janela principal...');
        createWindow();
      } catch (error) {
        const errorMsg = error instanceof Error ? error.message : String(error);
        const errorStack = error instanceof Error ? error.stack : undefined;
        log(`Erro ao iniciar aplicação: ${errorMsg}`, 'error');
        if (errorStack) {
          log(`Stack: ${errorStack}`, 'error');
        }
        
        showErrorDialog(
          'Erro ao Iniciar Aplicação',
          'Não foi possível iniciar o aplicativo.',
          errorMsg + (errorStack ? `\n\n${errorStack}` : '')
        );
        
        // Aguarda um pouco antes de fechar para o usuário ver a mensagem
        setTimeout(() => {
          app.quit();
        }, 5000);
      }
    }
  });

  // Quando todas as janelas são fechadas
  app.on('window-all-closed', () => {
    // No macOS, apps geralmente continuam rodando mesmo sem janelas
    if (process.platform !== 'darwin') {
      stopBackend();
      app.quit();
    }
  });

  // No macOS, quando o app é reativado
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });

  // Antes de encerrar, para o backend
  app.on('before-quit', () => {
    stopBackend();
  });

  // Tratamento de erros não capturados
  process.on('uncaughtException', (error) => {
    log(`Erro não capturado: ${error.message}`, 'error');
    log(`Stack: ${error.stack}`, 'error');
    showErrorDialog(
      'Erro Crítico',
      'Ocorreu um erro inesperado no aplicativo.',
      error.message + (error.stack ? `\n\n${error.stack}` : '')
    );
  });

  process.on('unhandledRejection', (reason) => {
    const reasonStr = reason instanceof Error ? reason.message : String(reason);
    log(`Promise rejeitada não tratada: ${reasonStr}`, 'error');
    if (reason instanceof Error && reason.stack) {
      log(`Stack: ${reason.stack}`, 'error');
    }
  });
}
