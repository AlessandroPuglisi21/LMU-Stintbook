import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron'
import { IPC, type AppSettings, type FolderChangeEvent, type LmuApi, type LogLevel } from '@shared/api'

const api: LmuApi = {
  listResultFiles: () => ipcRenderer.invoke(IPC.listResultFiles),
  readResultFile: (name: string) => ipcRenderer.invoke(IPC.readResultFile, name),
  getSettings: () => ipcRenderer.invoke(IPC.getSettings),
  setSettings: (patch: Partial<AppSettings>) => ipcRenderer.invoke(IPC.setSettings, patch),
  pickFolder: () => ipcRenderer.invoke(IPC.pickFolder),
  onFolderChanged: (cb: (event: FolderChangeEvent) => void) => {
    const listener = (_e: IpcRendererEvent, payload: FolderChangeEvent): void => cb(payload)
    ipcRenderer.on(IPC.folderChanged, listener)
    return () => {
      ipcRenderer.removeListener(IPC.folderChanged, listener)
    }
  },
  getOwnedDlc: () => ipcRenderer.invoke(IPC.getOwnedDlc),
  log: (level: LogLevel, message: string) => ipcRenderer.send(IPC.log, level, message)
}

contextBridge.exposeInMainWorld('lmu', api)
