import { type SavedDiagramData } from '@shared/models/types'

export interface Project {
  id: number
  project_name: string
  description: string
  createdAt: string
  updatedAt: string
  diagramData?: SavedDiagramData
}
