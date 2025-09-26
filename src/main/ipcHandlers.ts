import { ipcMain } from 'electron'
import fs from 'fs'
import path from 'path'
import { app } from 'electron'

const projectsPath = path.join(app.getPath('userData'), 'projects.json')
console.log('Projects file location:', projectsPath)

// Ensure projects file exists
if (!fs.existsSync(projectsPath)) {
  fs.writeFileSync(projectsPath, JSON.stringify([]))
}

// Load projects from file
ipcMain.handle('load-projects', async () => {
  try {
    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    return JSON.parse(data)
  } catch (error) {
    console.error('Failed to load projects:', error)
    return []
  }
})

// Save project to file
ipcMain.handle('save-project', async (_, project) => {
  try {
    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)

    // Check if project already exists
    const index = projects.findIndex((p) => p.id === project.id)
    if (index !== -1) {
      // Update existing project
      projects[index] = { ...projects[index], ...project }
    } else {
      // Add new project
      projects.push(project)
    }

    // Save to file
    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    return index !== -1 ? projects[index] : project
  } catch (error) {
    console.error('Failed to save project:', error)
    throw error
  }
})

// Delete project from file
ipcMain.handle('delete-project', async (_, projectId) => {
  try {
    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)
    projects = projects.filter((p) => p.id !== projectId)
    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    return true
  } catch (error) {
    console.error('Failed to delete project:', error)
    throw error
  }
})
