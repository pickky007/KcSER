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

  const handleAddDiagram = () => {
    const newDiagram: Diagram = {
      id: crypto.randomUUID(),
      name: `name`,
      entities: [],
      relationships: [],
      attributes: []
    }

    setSaveDiagramData((prev) => ({
      ...prev,
      diagrams: [...prev.diagrams, newDiagram],
      connections: [...prev.connections]
    }))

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
        />
      </div>
    </div>
  )
}

export default ProjectDetail
