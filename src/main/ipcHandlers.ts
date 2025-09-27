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

// Helper function to migrate old projects
function migrateProject(project: any) {
  const now = new Date().toISOString()

  return {
    ...project,
    createdAt: project.createdAt && isValidDate(project.createdAt) ? project.createdAt : now,
    updatedAt: project.updatedAt && isValidDate(project.updatedAt) ? project.updatedAt : now
  }
}

// Helper function to check if a date string is valid
function isValidDate(dateString: any): boolean {
  if (!dateString || typeof dateString !== 'string') return false
  const date = new Date(dateString)
  return !isNaN(date.getTime())
}

// Load projects from file
ipcMain.handle('load-projects', async () => {
  try {
    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)

    // Migrate any projects that have invalid dates
    let needsMigration = false
    projects = projects.map((project: any) => {
      if (!project.createdAt || !isValidDate(project.createdAt)) {
        needsMigration = true
        return migrateProject(project)
      }
      return project
    })

    // Save migrated data back to file if needed
    if (needsMigration) {
      await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
      console.log('Migrated projects with missing/invalid dates')
    }

    return projects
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

    // Ensure the project has valid dates
    const now = new Date().toISOString()
    const projectToSave = {
      ...project,
      createdAt: project.createdAt || now,
      updatedAt: now
    }

    // Check if project already exists
    const index = projects.findIndex((p: any) => p.id === projectToSave.id)
    if (index !== -1) {
      // Update existing project, preserve original createdAt
      projects[index] = {
        ...projects[index],
        ...projectToSave,
        createdAt: projects[index].createdAt || now // Keep original createdAt
      }
    } else {
      // Add new project
      projects.push(projectToSave)
    }

    // Save to file
    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    return index !== -1 ? projects[index] : projectToSave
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
    projects = projects.filter((p: any) => p.id !== projectId)
    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    return true
  } catch (error) {
    console.error('Failed to delete project:', error)
    throw error
  }
})
