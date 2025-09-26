import { useState, useEffect, useRef, useCallback, JSX } from 'react'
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

interface DiagramEditorProps {
  diagram: Diagram
  connections: Connection[]
  selectedDiagramId?: string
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
export default function DiagramEditor({
  diagram,
  connections: initialConnections,
  selectedDiagramId: initialSelectedDiagramId
}: DiagramEditorProps): JSX.Element {
  // ===== State Management =====
  const [selectedComponent, setSelectedComponent] = useState<DiagramComponent | null>(null)
  const [diagrams, setDiagrams] = useState<Diagram[]>([])
  const [selectedDiagramId, setSelectedDiagramId] = useState('1')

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

  // ===== Validation =====
  const validateDiagram = (): boolean => {
    if (shapes.length === 0) {
      console.warn('Diagram validation error: No shapes found')
      return false
    }
    return true
  } // ===== Render =====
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
            saveToJSON()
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
            saveProject()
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
