const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('electronAPI', {
  /**
   * Envia um pedido para imprimir um cupom.
   * @param {object} data - Um objeto contendo a URL do cupom a ser impresso.
   */
  printReceipt: (data) => ipcRenderer.send('print-receipt', data)
});