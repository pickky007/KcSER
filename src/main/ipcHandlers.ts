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

// Helper function to normalize ID for comparison
function normalizeId(id: any): string | number {
  if (typeof id === 'string' && !isNaN(parseInt(id, 10))) {
    return parseInt(id, 10)
  }
  return id
}

// Helper function to compare IDs
function compareIds(id1: any, id2: any): boolean {
  const normalized1 = normalizeId(id1)
  const normalized2 = normalizeId(id2)
  return normalized1 === normalized2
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

    console.log(`Loaded ${projects.length} projects`)
    return projects
  } catch (error) {
    console.error('Failed to load projects:', error)
    return []
  }
})

// Save project to file
ipcMain.handle('save-project', async (_, project) => {
  try {
    console.log('Saving project:', { id: project.id, name: project.project_name || project.name })

    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)

    // Ensure the project has valid dates
    const now = new Date().toISOString()

    // Find existing project using flexible ID comparison
    const existingIndex = projects.findIndex((p: any) => compareIds(p.id, project.id))

    if (existingIndex !== -1) {
      console.log(`Updating existing project at index ${existingIndex}`)

      // Update existing project - preserve original structure and metadata
      const existingProject = projects[existingIndex]

      projects[existingIndex] = {
        // Keep all original fields first
        ...existingProject,
        // Then apply updates
        ...project,
        // Preserve critical metadata
        id: existingProject.id, // Keep original ID format
        createdAt: existingProject.createdAt || now, // Never overwrite createdAt
        updatedAt: now, // Always update this
        // Preserve project metadata if not provided in update
        project_name: project.project_name || existingProject.project_name,
        description:
          project.description !== undefined ? project.description : existingProject.description
      }

      console.log('Updated project:', {
        id: projects[existingIndex].id,
        name: projects[existingIndex].project_name,
        diagramCount: projects[existingIndex].diagramData?.diagrams?.length || 0
      })
    } else {
      console.log('Creating new project')

      // Add new project
      const newProject = {
        ...project,
        createdAt: project.createdAt || now,
        updatedAt: now
      }

      projects.push(newProject)
      console.log('Created new project:', {
        id: newProject.id,
        name: newProject.project_name || newProject.name
      })
    }

    // Save to file with proper formatting
    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    console.log('Projects saved to file successfully')

    // Return the saved project
    const savedProject =
      existingIndex !== -1 ? projects[existingIndex] : projects[projects.length - 1]
    return savedProject
  } catch (error) {
    console.error('Failed to save project:', error)
    throw new Error(`Save operation failed: ${error.message}`)
  }
})

// Create new project
ipcMain.handle('create-project', async (_, projectData) => {
  try {
    console.log('Creating new project:', projectData)

    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)

    const now = new Date().toISOString()

    // Generate unique ID if not provided
    const newId = projectData.id || Date.now()

    // Check if project with this ID already exists
    const existingProject = projects.find((p: any) => compareIds(p.id, newId))
    if (existingProject) {
      throw new Error(`Project with ID ${newId} already exists`)
    }

    const newProject = {
      id: newId,
      project_name: projectData.project_name || projectData.name || 'Untitled Project',
      description: projectData.description || '',
      createdAt: now,
      updatedAt: now,
      diagramData: {
        diagrams: projectData.diagramData?.diagrams || []
      }
    }

    projects.push(newProject)

    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    console.log('New project created successfully:', {
      id: newProject.id,
      name: newProject.project_name
    })

    return newProject
  } catch (error) {
    console.error('Failed to create project:', error)
    throw error
  }
})

// Update project metadata only (without diagram data)
ipcMain.handle('update-project-metadata', async (_, projectId, metadata) => {
  try {
    console.log('Updating project metadata:', { projectId, metadata })

    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)

    const projectIndex = projects.findIndex((p: any) => compareIds(p.id, projectId))

    if (projectIndex === -1) {
      throw new Error(`Project with ID ${projectId} not found`)
    }

    // Update only metadata, preserve diagram data
    projects[projectIndex] = {
      ...projects[projectIndex],
      ...metadata,
      id: projects[projectIndex].id, // Keep original ID
      createdAt: projects[projectIndex].createdAt, // Keep original createdAt
      updatedAt: new Date().toISOString(),
      diagramData: projects[projectIndex].diagramData // Preserve diagram data
    }

    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    console.log('Project metadata updated successfully')

    return projects[projectIndex]
  } catch (error) {
    console.error('Failed to update project metadata:', error)
    throw error
  }
})

// Delete project from file
ipcMain.handle('delete-project', async (_, projectId) => {
  try {
    console.log('Deleting project:', projectId)

    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    let projects = JSON.parse(data)

    const originalLength = projects.length
    projects = projects.filter((p: any) => !compareIds(p.id, projectId))

    if (projects.length === originalLength) {
      console.warn(`Project with ID ${projectId} not found for deletion`)
      return false
    }

    await fs.promises.writeFile(projectsPath, JSON.stringify(projects, null, 2))
    console.log('Project deleted successfully')

    return true
  } catch (error) {
    console.error('Failed to delete project:', error)
    throw error
  }
})

// Get single project by ID
ipcMain.handle('get-project', async (_, projectId) => {
  try {
    const data = await fs.promises.readFile(projectsPath, 'utf-8')
    const projects = JSON.parse(data)

    const project = projects.find((p: any) => compareIds(p.id, projectId))

    if (!project) {
      throw new Error(`Project with ID ${projectId} not found`)
    }

    return project
  } catch (error) {
    console.error('Failed to get project:', error)
    throw error
  }
})

// Backup projects
ipcMain.handle('backup-projects', async () => {
  try {
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-')
    const backupPath = path.join(app.getPath('userData'), `projects-backup-${timestamp}.json`)

    await fs.promises.copyFile(projectsPath, backupPath)
    console.log('Projects backed up to:', backupPath)

    return backupPath
  } catch (error) {
    console.error('Failed to backup projects:', error)
    throw error
  }
})
