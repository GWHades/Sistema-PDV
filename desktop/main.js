const { app, BrowserWindow, ipcMain } = require('electron');
const path = require('path');

// Mantenha uma referência global do objeto da janela para evitar que seja coletado pelo lixo.
let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
    icon: path.join(__dirname, 'assets/img/favicon.ico') 
  });

  mainWindow.loadFile('index.html');

  // Remove o menu superior padrão do Electron
  mainWindow.setMenu(null);

  // Abre as Ferramentas de Desenvolvedor. Comente em produção.
  mainWindow.webContents.openDevTools();
}

app.whenReady().then(createWindow);

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    createWindow();
  }
});

// Listener para o evento de impressão vindo do frontend
ipcMain.on('print-receipt', (event, data) => {
  const printWindow = new BrowserWindow({ show: false });

  printWindow.loadURL(data.url);
  
  printWindow.webContents.on('did-finish-load', () => {
    // Para impressoras térmicas, use { silent: true } para não mostrar a caixa de diálogo.
    // Você também pode especificar o nome da impressora com "deviceName".
    printWindow.webContents.print({ silent: true }, (success, errorType) => {
        if (!success) console.log(`Erro ao imprimir: ${errorType}`);
        printWindow.close();
    });
  });
});