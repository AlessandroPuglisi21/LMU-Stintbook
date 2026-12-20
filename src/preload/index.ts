import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type AppSettings, type FolderChangeEvent, type LmuApi, type LogLevel, type UpdateStatus } from '@shared/api'

const api: LmuApi = {
  listResultFiles: () => ipcRenderer.invoke(IPC.listResultFiles),
  readResultFile: (name: string) => ipcRenderer.invoke(IPC.readResultFile, name),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke(IPC.setSettings, patch),
  pickFolder: () => ipcRenderer.invoke(IPC.pickFolder),
  copyImage: (png) => ipcRenderer.invoke(IPC.copyImage, png),
  saveImage: (png, suggestedName) => ipcRenderer.invoke(IPC.saveImage, png, suggestedName),
  onFolderChanged: (cb: (event: FolderChangeEvent) => void) => {
    const listener = (_e: IpcRendererEvent, payload: FolderChangeEvent): void => cb(payload)
    ipcRenderer.on(IPC.folderChanged, listener)
    return () => {
      ipcRenderer.removeListener(IPC.folderChanged, listener)
    }
  },
  getOwnedDlc: () => ipcRenderer.invoke(IPC.getOwnedDlc),
  getUpdateStatus: () => ipcRenderer.invoke(IPC.getUpdateStatus),
  checkForUpdates: () => ipcRenderer.invoke(IPC.checkForUpdates),
  installUpdate: () => ipcRenderer.send(IPC.installUpdate),
  onUpdateStatus: (cb: (s: UpdateStatus) => void) => {
    const listener = (_e: IpcRendererEvent, payload: UpdateStatus): void => cb(payload)
    ipcRenderer.on(IPC.updateStatus, listener)
    return () => {
      ipcRenderer.removeListener(IPC.updateStatus, listener)
    }
  },
  log: (level: LogLevel, message: string) => ipcRenderer.send(IPC.log, level, message)
}

contextBridge.exposeInMainWorld('lmu', api)
