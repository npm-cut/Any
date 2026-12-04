import { app, BrowserWindow, dialog, session, shell } from 'electron'
import { autoUpdater } from 'electron-updater'
import path from 'node:path'

const devUrl = process.env.VITE_DEV_SERVER_URL

function createWindow() {
  const win = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 640,
    title: 'Any',
    backgroundColor: '#1B3550',
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  })

  // Los enlaces externos (target="_blank") se abren en el navegador, no dentro de la app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  // La ventana nunca navega fuera de la propia app
  win.webContents.on('will-navigate', (event, url) => {
    const allowed = devUrl ? url.startsWith(devUrl) : url.startsWith('file://')
    if (allowed) return
    event.preventDefault()
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
  })

  if (devUrl) {
    win.loadURL(devUrl)
  } else {
    win.loadFile(path.join(__dirname, '../dist/index.html'))
  }
}

// Actualizaciones automaticas: busca versiones nuevas en GitHub Releases, las baja en segundo plano
// y pregunta cuando estan listas. Solo en la app instalada (no en desarrollo).
function setupAutoUpdate() {
  if (!app.isPackaged) return
  autoUpdater.on('update-downloaded', async (info) => {
    const { response } = await dialog.showMessageBox({
      type: 'info',
      title: 'Actualización lista',
      message: `Hay una versión nueva de Any (${info.version}).`,
      detail: 'Reinicia para instalarla. Si prefieres, se instalará sola al cerrar la app.',
      buttons: ['Reiniciar ahora', 'Más tarde'],
      defaultId: 0,
      cancelId: 1,
    })
    if (response === 0) autoUpdater.quitAndInstall()
  })
  autoUpdater.on('error', () => {
    // Sin internet o sin versiones nuevas publicadas: se intenta de nuevo mas tarde
  })
  const check = () => void autoUpdater.checkForUpdates().catch(() => undefined)
  check()
  setInterval(check, 4 * 60 * 60 * 1000)
}

app.whenReady().then(() => {
  // Necesario en Windows para que los avisos salgan con el nombre de la app
  app.setAppUserModelId('com.tuapp.desktop')
  // Solo se permite microfono y camara (notas de voz y llamadas) y avisos de mensajes; el resto se niega
  session.defaultSession.setPermissionRequestHandler((_wc, permission, callback) => {
    callback(permission === 'media' || permission === 'notifications')
  })
  createWindow()
  setupAutoUpdate()
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
