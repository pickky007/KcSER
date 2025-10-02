import { contextBridge, ipcRenderer } from 'electron'
import { electronAPI } from '@electron-toolkit/preload'

// Custom APIs for renderer
const api = {}

interface ProjectData {
  id?: string | number
  project_name: string
  description: string
  diagramData: {
    diagrams: Array<{
      id: string
      name: string
      entities: any[]
      relationships: any[]
      attributes: any[]
    }>
  }
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('electron', electronAPI)
    contextBridge.exposeInMainWorld('api', api)
    // สร้าง context bridge สำหรับการเรียกใช้ IPC APIs
    contextBridge.exposeInMainWorld('electronAPI', {
      // บันทึกโปรเจค
      saveProject: (projectData: ProjectData) => ipcRenderer.invoke('save-project', projectData),

      // โหลดโปรเจคทั้งหมด
      loadProjects: () => ipcRenderer.invoke('load-projects'),

      // ลบโปรเจค
      deleteProject: (projectId: string | number) => ipcRenderer.invoke('delete-project', projectId)

      // APIs อื่นๆ ที่มีอยู่แล้ว...
    })
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.electron = electronAPI
  // @ts-ignore (define in dts)
  window.api = api
}
// ประกาศ global type สำหรับ TypeScript
declare global {
  interface Window {
    electronAPI: {
      saveProject: (projectData: ProjectData) => Promise<any>
      loadProjects: () => Promise<any[]>
      deleteProject: (projectId: string | number) => Promise<boolean>
    }
  }
}
