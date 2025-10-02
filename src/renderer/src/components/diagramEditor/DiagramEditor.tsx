import {
  useState,
  useEffect,
  useRef,
  useCallback,
  type ForwardRefRenderFunction,
  forwardRef,
  useImperativeHandle
} from 'react'
import Konva from 'konva'

import { debounce } from 'lodash'
import {
  type Entity,
  type Relationship,
  type Attribute,
  type DiagramComponent,
  type Diagram,
  type SavedDiagramData,
  type Connection
} from '@shared/models/types'

// Custom hooks สำหรับการจัดการ stage และ canvas

// Utilities
import { ShapeFactory } from '@renderer/utils/ShapeFactory'
import { SQLGenerator } from './utils/SQLGenerator'
import PropertiesPanel from '../diagram/PropertiesPanel'
import ShapeSidebar from '../diagram/ShapeSidebar'
import { useKonvaStage } from '@renderer/hooks/useKonvaStage'
import { useShapeManagement } from '@renderer/hooks/useShapeManagement'
import { useConnectionManagement } from '@renderer/hooks/useConnectionManagement'
import { useFileOperations } from '@renderer/hooks/useFileOperations'
import { ShapeComponent } from '../diagram/ShapeComponent'

interface DiagramEditorRef {
  saveProject: () => Promise<void>
}

interface DiagramEditorProps {
  diagram: Diagram
  connections: Connection[]
  selectedProjectId: string | number // Project ที่ user เลือก
  selectedDiagramId: string // Diagram ที่ user เลือก
}

/**
 * DiagramEditor - Main component สำหรับการสร้างและแก้ไข ER Diagram
 *
 * คุณสมบัติหลัก:
 * - สร้าง Entity, Relationship, Attribute shapes
 * - เชื่อมต่อ shapes ด้วยเส้น
 * - แก้ไข properties ของแต่ละ component
 * - บันทึกและโหลด diagram
 * - แปลงเป็น SQL script
 */
function DiagramEditor(
  props: DiagramEditorProps,
  ref: React.Ref<DiagramEditorRef>
): React.ReactElement {
  const {
    diagram,
    connections: initialConnections,
    selectedProjectId,
    selectedDiagramId: initialSelectedDiagramId
  } = props
  // ===== State Management =====
  const [selectedComponent, setSelectedComponent] = useState<DiagramComponent | null>(null)
  const [diagrams, setDiagrams] = useState<Diagram[]>([])
  const [selectedDiagramId, setSelectedDiagramId] = useState(initialSelectedDiagramId)

  // ===== Refs for Konva =====
  const containerRef = useRef<HTMLDivElement>(null)

  // ===== Event Handlers =====
  const handleAnchorClick = (shape: Konva.Group, anchorPos: { x: number; y: number }): void => {
    if (isDrawingLine) {
      finishConnection(anchorPos.x, anchorPos.y)
    } else {
      startConnection(shape, anchorPos)
    }
  }

  // ===== Custom Hooks =====
  const {
    stageRef,
    layerRef,
    anchorLayerRef,
    trRef,
    scale,
    initializeStage,
    handleStageClick,
    handleKeyPress
  } = useKonvaStage({
    containerRef,
    selectedComponent,
    setSelectedComponent,
    onShapeDragMove: (shape) => {
      updateConnectionPositions(shape)
    }
  })

  const {
    shapes,
    createShape,
    updateShape,
    deleteShape,
    selectShape,
    loadShapesToCanvas,
    clearCanvas
  } = useShapeManagement({
    layerRef,
    anchorLayerRef,
    trRef,
    selectedComponent,
    setSelectedComponent,
    scale,
    onAnchorClick: handleAnchorClick
  })

  const {
    connections,
    isDrawingLine,
    startConnection,
    finishConnection,
    updateConnectionPreview,
    cancelConnection,
    loadConnectionsToCanvas,
    updateConnections: updateConnectionPositions
  } = useConnectionManagement({
    layerRef,
    shapes,
    anchorLayerRef
  })

  const { saveToJSON, loadFromJSON, generateSQL } = useFileOperations({
    diagrams,
    connections,
    selectedDiagramId,
    shapes
  })

  // ===== Helper Functions =====

  /**
   * แปลง shapes เป็น entities, relationships, attributes
   */
  const convertShapesToDiagramData = () => {
    const entities: Entity[] = []
    const relationships: Relationship[] = []
    const attributes: Attribute[] = []

    console.log(shapes)

    shapes.forEach((shape) => {
      switch (shape.attrs.componentType) {
        case 'entity':
          entities.push({
            id: shape.attrs.id,
            name: shape.name || 'Unnamed Entity',
            x: shape.x || 0,
            y: shape.y || 0,
            attributes: shape.attributes || [],
            primaryKey: shape.primaryKey || '',
            foreignKeys: shape.foreignKeys || []
          } as Entity)
          break

        case 'relationship':
          relationships.push({
            id: shape.id,
            name: shape.name || 'Unnamed Relationship',
            x: shape.x || 0,
            y: shape.y || 0,
            entities: shape.connectedEntities || [],
            cardinality: shape.cardinality || '1:1'
          } as Relationship)
          break

        case 'attribute':
          attributes.push({
            id: shape.id,
            name: shape.name || 'Unnamed Attribute',
            x: shape.x || 0,
            y: shape.y || 0,
            dataType: shape.dataType || 'VARCHAR',
            isPrimaryKey: shape.isPrimaryKey || false,
            isRequired: shape.isRequired || false,
            entityId: shape.entityId || ''
          } as Attribute)
          break
      }
    })

    console.log(entities)

    return { entities, relationships, attributes }
  }

  /**
   * บันทึก diagram ที่แก้ไขไปใน project ที่เลือกไว้
   */
  const saveProject = async (): Promise<void> => {
    try {
      if (!selectedProjectId) {
        console.error('No project selected')
        return
      }

      if (!selectedDiagramId) {
        console.error('No diagram selected')
        return
      }

      console.log('Loading projects...')
      let existingProjects: Project[]
      try {
        existingProjects = await window.electron.ipcRenderer.invoke('load-projects')
        console.log('Loaded projects:', existingProjects)

        if (!existingProjects || existingProjects.length === 0) {
          throw new Error('No projects found')
        }
      } catch (err) {
        console.error('Failed to load projects:', err)
        throw new Error('Failed to load projects')
      }

      // แปลง selectedProjectId เป็น number ถ้าเป็น string
      const projectIdToMatch =
        typeof selectedProjectId === 'string' ? parseInt(selectedProjectId, 10) : selectedProjectId

      // ค้นหา project โดยเปรียบเทียบทั้ง string และ number
      const existingProject = existingProjects.find((p) => {
        const projectId = typeof p.id === 'string' ? parseInt(p.id, 10) : p.id
        return projectId === projectIdToMatch
      })

      if (!existingProject) {
        console.error(
          'Available projects:',
          existingProjects.map((p) => ({ id: p.id, name: p.name }))
        )
        throw new Error(`Selected project not found: ${selectedProjectId}`)
      }

      console.log('Found existing project:', {
        id: existingProject.id,
        project_name: existingProject.project_name || existingProject.name
      })

      // แปลง shapes เป็น diagram data
      const { entities, relationships, attributes } = convertShapesToDiagramData()

      console.log('Converted data:', { entities, relationships, attributes })

      // สร้าง diagram object ที่อัพเดทแล้ว
      const updatedDiagram: Diagram = {
        id: selectedDiagramId,
        name: diagrams.find((d) => d.id === selectedDiagramId)?.name || 'Unnamed Diagram',
        entities,
        relationships,
        attributes,
        connections
      }

      // อัพเดท diagram ใน project (รักษา diagrams อื่นไว้)
      const existingDiagrams = existingProject.diagramData?.diagrams || []
      const updatedDiagrams = existingDiagrams.map((d: Diagram) =>
        d.id === selectedDiagramId ? updatedDiagram : d
      )

      // ถ้าไม่เจอ diagram ที่ต้องการอัพเดท ให้เพิ่มใหม่
      if (!updatedDiagrams.find((d: Diagram) => d.id === selectedDiagramId)) {
        updatedDiagrams.push(updatedDiagram)
      }

      // **สำคัญ: รักษาโครงสร้างเดิมของ project และ diagrams ที่มีอยู่**
      // Create a plain serializable object without methods or circular references
      // Create a minimal data structure with only necessary fields
      // Prepare serializable project data
      const projectData = {
        id: String(existingProject.id),
        project_name: existingProject.project_name || existingProject.name || 'Untitled Project',
        diagramData: {
          diagrams: existingDiagrams.map((diagram) => {
            // Only update the selected diagram
            if (diagram.id === selectedDiagramId) {
              return {
                id: String(selectedDiagramId),
                name: diagram.name || 'Unnamed Diagram',
                entities: entities.map((e) => ({
                  id: String(e.id),
                  name: e.name || '',
                  x: e.x || 0,
                  y: e.y || 0
                })),
                relationships: relationships.map((r) => ({
                  id: String(r.id),
                  name: r.name || '',
                  x: r.x || 0,
                  y: r.y || 0
                })),
                attributes: attributes.map((a) => ({
                  id: String(a.id),
                  name: a.name || '',
                  x: a.x || 0,
                  y: a.y || 0
                }))
              }
            }
            // Keep other diagrams unchanged
            return diagram
          })
        },
        updatedAt: new Date().toISOString()
      }

      console.log('Project data to save:', {
        id: projectData.id,
        project_name: projectData.project_name,
        diagramCount: projectData.diagramData.diagrams.length
      })

      try {
        // Send a stringified version through IPC to ensure it's serializable
        const stringified = JSON.stringify(projectData)
        const savedProject = await window.electron.ipcRenderer.invoke(
          'save-project',
          JSON.parse(stringified)
        )

        if (savedProject) {
          console.log(
            `Diagram ${selectedDiagramId} saved to project ${selectedProjectId} successfully`
          )
          // แสดงข้อความสำเร็จ
          // สามารถเพิ่ม toast notification ได้ที่นี่
        } else {
          throw new Error('Save operation returned null/undefined')
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unknown error during save'
        console.error('IPC save error:', message)
        throw new Error(`Failed to save project via IPC: ${message}`)
      }
    } catch (error) {
      console.error('Failed to save diagram:', error)
      // แสดงข้อความ error ให้ผู้ใช้
      throw error
    }
  }

  // ลบฟังก์ชัน createNewProject เพราะไม่ใช้ในการแก้ไข diagram

  // ===== Effects =====

  // Handle connection drawing
  useEffect(() => {
    if (!stageRef.current) return

    const handleMouseMove = (e: MouseEvent) => {
      if (isDrawingLine) {
        const pos = stageRef.current?.getPointerPosition()
        if (pos) {
          updateConnectionPreview(pos.x, pos.y)
        }
      }
    }

    const handleMouseUp = () => {
      if (isDrawingLine) {
        const pos = stageRef.current?.getPointerPosition()
        if (!pos) {
          cancelConnection()
          return
        }
        finishConnection(pos.x, pos.y)
      }
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)

    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [isDrawingLine, updateConnectionPreview, cancelConnection, finishConnection, stageRef])

  // Initialize stage และ event listeners
  useEffect(() => {
    initializeStage()

    // Add shape drag move listener
    const handleShapeDragMove = (e: CustomEvent) => {
      if (e.detail && e.detail.shape) {
        updateConnectionPositions(e.detail.shape)
      }
    }
    window.addEventListener('shapeDragMove', handleShapeDragMove as EventListener)

    return () => {
      window.removeEventListener('shapeDragMove', handleShapeDragMove as EventListener)
    }
  }, [initializeStage, updateConnectionPositions])

  // Load initial diagram data
  useEffect(() => {
    if (diagram && initialConnections) {
      setDiagrams([diagram])
      clearCanvas()

      setTimeout(() => {
        loadShapesToCanvas(diagram)
        loadConnectionsToCanvas(initialConnections)
      }, 100)
    }
  }, [diagram, initialConnections])

  // Handle diagram selection change
  useEffect(() => {
    if (initialSelectedDiagramId && initialSelectedDiagramId !== selectedDiagramId) {
      setSelectedDiagramId(initialSelectedDiagramId)
      const targetDiagram = diagrams.find((d) => d.id === initialSelectedDiagramId)
      if (targetDiagram) {
        clearCanvas()
        setTimeout(() => {
          loadShapesToCanvas(targetDiagram)
          loadConnectionsToCanvas(connections)
        }, 100)
      }
    }
  }, [initialSelectedDiagramId])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()

        // Check if a shape is selected
        if (selectedComponent && trRef.current) {
          // Delete the shape
          deleteShape(selectedComponent.id)

          // Delete all connections associated with this shape
          if (layerRef.current) {
            const lines = layerRef.current.find('Line')
            lines.forEach((line) => {
              if (line instanceof Konva.Line) {
                const startObj = line.getAttr('startObject')
                const endObj = line.getAttr('endObject')
                if (
                  startObj?.getAttr('componentId') === selectedComponent.id ||
                  endObj?.getAttr('componentId') === selectedComponent.id
                ) {
                  line.destroy()
                }
              }
            })
            layerRef.current.draw()
          }

          setSelectedComponent(null)
          if (trRef.current) {
            trRef.current.nodes([])
          }
        }
      }

      if (e.key === 'Escape') {
        setSelectedComponent(null)
        if (trRef.current) {
          trRef.current.nodes([])
          layerRef.current?.draw()
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedComponent, deleteShape, trRef, layerRef])

  // ===== Event Handlers =====

  const handleShapeDrag = (shapeType: string): void => {
    if (!stageRef.current || !layerRef.current) return

    const stage = stageRef.current
    const layer = layerRef.current

    // Create a temporary preview shape
    const tempShape = ShapeFactory.createTempShape(shapeType)
    if (!tempShape) return

    const handleMouseMove = (e: MouseEvent): void => {
      e.preventDefault()
      const pos = stage.getPointerPosition()
      if (pos) {
        const { x, y } = pos
        tempShape.position({
          x: x - tempShape.width() / 2,
          y: y - tempShape.height() / 2
        })
        layer.batchDraw()
      }
    }

    const handleMouseUp = (e: MouseEvent): void => {
      e.preventDefault()
      const pos = stage.getPointerPosition()

      // Check if position is valid (outside sidebar)
      if (pos && pos.x > 240) {
        const x = pos.x - tempShape.width() / 2
        const y = pos.y - tempShape.height() / 2
        createShape(shapeType, x, y)
      }

      // Cleanup
      tempShape.destroy()
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      layer.batchDraw()
    }

    layer.add(tempShape)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  const handleComponentUpdate = (updatedComponent: DiagramComponent): void => {
    setSelectedComponent(updatedComponent)
    updateShape(updatedComponent)
  }

  const handleDiagramSelect = (diagramId: string): void => {
    setSelectedDiagramId(diagramId)
    const targetDiagram = diagrams.find((d) => d.id === diagramId)

    if (targetDiagram) {
      clearCanvas()
      setSelectedComponent(null)

      setTimeout(() => {
        loadShapesToCanvas(targetDiagram)
        loadConnectionsToCanvas(connections)
      }, 100)
    }
  }

  // ===== Expose methods to parent component =====
  useImperativeHandle(ref, () => ({
    saveProject
  }))

  // ===== Validation =====
  const validateDiagram = (): boolean => {
    if (shapes.length === 0) {
      console.warn('Diagram validation error: No shapes found')
      return false
    }
    return true
  }

  // ===== Render =====
  return (
    <div className="flex h-screen bg-gray-100">
      {/* Sidebar สำหรับ shapes และ diagram controls */}
      <ShapeSidebar
        diagrams={diagrams}
        selectedId={selectedDiagramId}
        onSelect={handleDiagramSelect}
        selectedComponent={selectedComponent}
        onComponentUpdate={handleComponentUpdate}
        onShapeDrag={handleShapeDrag}
        onSave={() => {
          if (validateDiagram()) {
            saveProject() // บันทึก diagram ใน project ที่เลือกไว้
          }
        }}
        onLoad={loadFromJSON}
        onTransform={() => {
          if (validateDiagram()) {
            generateSQL()
          }
        }}
        onSaveProject={() => {
          if (validateDiagram()) {
            saveProject() // บันทึก diagram ใน project ที่เลือกไว้
          }
        }}
      />

      {/* Main canvas area */}
      <div className="flex flex-1">
        <div className="relative flex-1">
          <div ref={containerRef} className="h-full w-[1200px] border-r border-gray-200 bg-white" />

          {/* Canvas info overlay */}
          <div className="bg-opacity-80 absolute top-4 right-4 rounded bg-white px-3 py-2 text-sm text-gray-600">
            Scale: {Math.round(scale * 100)}% | Shapes: {shapes.length} | Connections:{' '}
            {connections.length}
            <div className="mt-1 text-xs">
              Project: {selectedProjectId} | Diagram: {selectedDiagramId}
            </div>
          </div>
        </div>
      </div>

      {/* Properties panel */}
      <PropertiesPanel
        selectedComponent={selectedComponent}
        onComponentUpdate={handleComponentUpdate}
      />
    </div>
  )
}

const WrappedDiagramEditor = forwardRef<DiagramEditorRef, DiagramEditorProps>(DiagramEditor)
export default WrappedDiagramEditor
