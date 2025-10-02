'use client'
import { useState, useEffect } from 'react'
import { Sidebar } from '@/components/Sidebar'
import { useLocation } from 'react-router'
import { Diagram, SavedDiagramData } from '@shared/models/types'
import DiagramEditor from '@renderer/components/diagramEditor/DiagramEditor'

function ProjectDetail(): React.JSX.Element {
  const location = useLocation()
  const project = location.state?.project
  const diagrams = project?.diagramData?.diagrams ?? []
  const connections = project?.diagramData?.connections ?? []

  const [selectedDiagramId, setSelectedDiagramId] = useState(
    diagrams.length > 0 ? diagrams[0].id : ''
  )

  const [SavedDiagramData, setSaveDiagramData] = useState<SavedDiagramData>(
    project?.diagramData || { diagrams: [], connections: [] }
  )

  const handleAddDiagram = async (name: string): Promise<void> => {
    const newDiagram: Diagram = {
      id: crypto.randomUUID(),
      name: name,
      entities: [],
      relationships: [],
      attributes: []
    }

    const updatedDiagramData: SavedDiagramData = {
      diagrams: [...SavedDiagramData.diagrams, newDiagram]
    }

    // Save the updated project data
    await window.electron.ipcRenderer.invoke('save-project', {
      ...project,
      diagramData: updatedDiagramData
    })

    setSaveDiagramData(updatedDiagramData)
    setSelectedDiagramId(newDiagram.id)
  }

  // const [diagramList, setDiagramList] = useState<Diagram[]>(diagrams)

  const selectedDiagram = diagrams.find((d) => d.id === selectedDiagramId)

  return (
    <div className="flex h-screen flex-col">
      <div className="flex flex-1 overflow-hidden">
        <Sidebar
          diagrams={SavedDiagramData.diagrams}
          selectedId={selectedDiagramId}
          onSelect={setSelectedDiagramId}
          onAddDiagram={handleAddDiagram}
          projectName={project?.name}
        />
        <DiagramEditor
          diagram={selectedDiagram}
          connections={connections}
          selectedDiagramId={selectedDiagramId}
          selectedProjectId={project.id}
        />
      </div>
    </div>
  )
}

export default ProjectDetail
