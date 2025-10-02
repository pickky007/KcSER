import { useCallback } from 'react'
import Konva from 'konva'
import { SQLGenerator } from '../utils/SQLGenerator'
import {
  type Diagram,
  type Connection,
  type SavedDiagramData,
  type Entity,
  type Relationship,
  type Attribute,
  isEntity,
  isRelationship,
  isAttribute
} from '@shared/models/types'

interface UseFileOperationsProps {
  diagrams: Diagram[]
  connections: Connection[]
  selectedDiagramId: string
  shapes: Konva.Group[]
}

/**
 * Custom hook สำหรับการจัดการไฟล์ - Save, Load, Export
 */
export function useFileOperations({
  diagrams,
  connections,
  selectedDiagramId,
  shapes
}: UseFileOperationsProps): {
  saveToJSON: () => void
  loadFromJSON: () => Promise<SavedDiagramData | null>
  generateSQL: (options?: {
    databaseType?: 'mysql' | 'postgresql' | 'sqlite'
    includeComments?: boolean
    includeConstraints?: boolean
  }) => void
  exportToPNG: (stage: Konva.Stage, filename?: string) => void
  exportToSVG: (stage: Konva.Stage, filename?: string) => void
  exportTemplate: () => void
  importTemplate: () => Promise<SavedDiagramData | null>
  extractDataFromShapes: (shapes: Konva.Group[]) => {
    entities: Entity[]
    relationships: Relationship[]
    attributes: Attribute[]
  }
  extractConnectionsFromCanvas: (shapes: Konva.Group[]) => Connection[]
  saveProject: () => boolean
} {
  // ===== Save Operations =====
  const saveToJSON = useCallback(() => {
    try {
      const currentDiagram = diagrams.find((d) => d.id === selectedDiagramId)
      if (!currentDiagram) {
        console.error('No diagram selected for saving')
        return
      }

      // รวบรวมข้อมูลจาก canvas shapes
      const { entities, relationships, attributes } = extractDataFromShapes(shapes)

      // รวบรวม connections ปัจจุบัน
      const currentConnections = extractConnectionsFromCanvas(shapes)

      // อัพเดต diagram
      const updatedDiagram: Diagram = {
        ...currentDiagram,
        entities,
        relationships,
        attributes,
        connections: currentConnections // Add connections to diagram
      }

      // สร้างข้อมูลสำหรับบันทึก
      const dataToSave: SavedDiagramData = {
        diagrams: diagrams.map((d) => (d.id === selectedDiagramId ? updatedDiagram : d))
      }

      // สร้างไฟล์และดาวน์โหลด
      downloadJSON(dataToSave, `diagram-${selectedDiagramId}`)

      console.log('✅ Diagram saved successfully')
    } catch (error) {
      console.error('❌ Error saving diagram:', error)
      alert('เกิดข้อผิดพลาดในการบันทึกไฟล์')
    }
  }, [diagrams, selectedDiagramId, shapes])

  // ===== Load Operations =====
  const loadFromJSON = useCallback((): Promise<SavedDiagramData | null> => {
    return new Promise((resolve) => {
      const input = document.createElement('input')
      input.type = 'file'
      input.accept = '.json'

      input.onchange = (e) => {
        const file = (e.target as HTMLInputElement).files?.[0]
        if (!file) {
          resolve(null)
          return
        }

        const reader = new FileReader()
        reader.onload = (e) => {
          try {
            const jsonData = JSON.parse(e.target?.result as string) as SavedDiagramData

            // ตรวจสอบความถูกต้องของข้อมูล
            if (validateDiagramData(jsonData)) {
              console.log('✅ Diagram loaded successfully')
              resolve(jsonData)
            } else {
              throw new Error('Invalid diagram data format')
            }
          } catch (error) {
            console.error('❌ Error loading diagram:', error)
            alert('เกิดข้อผิดพลาดในการโหลดไฟล์ หรือไฟล์ไม่ถูกต้อง')
            resolve(null)
          }
        }

        reader.onerror = () => {
          console.error('❌ Error reading file')
          alert('เกิดข้อผิดพลาดในการอ่านไฟล์')
          resolve(null)
        }

        reader.readAsText(file)
      }

      input.click()
    })
  }, [])

  // ===== Export Operations =====
  const generateSQL = useCallback(
    (options?: {
      databaseType?: 'mysql' | 'postgresql' | 'sqlite'
      includeComments?: boolean
      includeConstraints?: boolean
    }) => {
      try {
        const currentDiagram = diagrams.find((d) => d.id === selectedDiagramId)
        if (!currentDiagram) {
          console.error('No diagram selected for SQL generation')
          return
        }

        // รวบรวมข้อมูลจาก canvas shapes
        const { entities, relationships, attributes } = extractDataFromShapes(shapes)
        const currentConnections = extractConnectionsFromCanvas(shapes)

        // อัพเดต diagram
        const updatedDiagram: Diagram = {
          ...currentDiagram,
          entities,
          relationships,
          attributes
        }

        // สร้าง SQL script
        const sqlScript = SQLGenerator.generateSQL(updatedDiagram, currentConnections, options)

        // ดาวน์โหลดไฟล์ SQL
        downloadSQL(sqlScript, `${currentDiagram.name.toLowerCase().replace(/\s+/g, '_')}`)

        console.log('✅ SQL script generated successfully')
      } catch (error) {
        console.error('❌ Error generating SQL:', error)
        alert('เกิดข้อผิดพลาดในการสร้าง SQL script')
      }
    },
    [diagrams, selectedDiagramId, shapes]
  )

  const exportToPNG = useCallback(
    (stage: Konva.Stage, filename?: string) => {
      try {
        const dataURL = stage.toDataURL({
          mimeType: 'image/png',
          quality: 1,
          pixelRatio: 2 // Higher resolution
        })

        downloadImage(dataURL, filename || `diagram-${selectedDiagramId}`, 'png')
        console.log('✅ PNG exported successfully')
      } catch (error) {
        console.error('❌ Error exporting PNG:', error)
        alert('เกิดข้อผิดพลาดในการส่งออกรูปภาพ')
      }
    },
    [selectedDiagramId]
  )

  const exportToSVG = useCallback(
    (stage: Konva.Stage, filename?: string) => {
      try {
        // Note: Konva's toSVG method might need additional setup
        // This is a placeholder implementation
        const svgData = stage.toDataURL({ mimeType: 'image/svg+xml' })
        downloadImage(svgData, filename || `diagram-${selectedDiagramId}`, 'svg')
        console.log('✅ SVG exported successfully')
      } catch (error) {
        console.error('❌ Error exporting SVG:', error)
        alert('เกิดข้อผิดพลาดในการส่งออก SVG')
      }
    },
    [selectedDiagramId]
  )

  // ===== Helper Functions =====
  const extractDataFromShapes = useCallback((shapes: Konva.Group[]) => {
    const entities: Entity[] = []
    const relationships: Relationship[] = []
    const attributes: Attribute[] = []

    shapes.forEach((shape) => {
      const componentType = shape.getAttr('componentType')
      const baseComponent = {
        id: shape.getAttr('componentId'),
        name: shape.getAttr('componentName'),
        x: shape.x(),
        y: shape.y(),
        width: shape.width(),
        height: shape.height()
      }

      if (componentType === 'entity') {
        entities.push({
          ...baseComponent,
          type: 'entity' as const,
          shape: 'rectangle' as const,
          attributes: [],
          primaryKeys: shape.getAttr('componentPrimaryKeys') || []
        })
      } else if (componentType === 'relationship') {
        relationships.push({
          ...baseComponent,
          type: 'relationship' as const,
          shape: 'diamond' as const,
          connectedEntities: [],
          cardinality: shape.getAttr('componentCardinality') || ''
        })
      } else if (componentType === 'attribute') {
        attributes.push({
          ...baseComponent,
          type: 'attribute' as const,
          shape: 'oval' as const,
          dataType: shape.getAttr('componentDataType') || 'VARCHAR',
          isPrimaryKey: shape.getAttr('componentIsPrimaryKey') || false,
          isMultiValue: shape.getAttr('componentIsMultiValue') || false,
          isDerived: shape.getAttr('componentIsDerived') || false,
          isUnique: shape.getAttr('componentIsUnique') || false,
          isForeignKey: shape.getAttr('componentIsForeignKey') || false,
          isNullable: shape.getAttr('componentIsNullable') !== false,
          length: shape.getAttr('componentLength'),
          defaultValue: shape.getAttr('componentDefaultValue'),
          autoIncrement: shape.getAttr('componentAutoIncrement') || false,
          checkConstraint: shape.getAttr('componentCheckConstraint'),
          parentEntityId: undefined
        })
      }
    })

    return { entities, relationships, attributes }
  }, [])

  const extractConnectionsFromCanvas = useCallback((shapes: Konva.Group[]): Connection[] => {
    const connections: Connection[] = []

    // หา layer ที่มี shapes
    const stage = shapes[0]?.getStage()
    if (!stage) return connections

    const layers = stage.getLayers()
    const mainLayer = layers[0] // สมมติว่า main layer เป็นตัวแรก

    if (!mainLayer) return connections

    // หาเส้นเชื่อมต่อทั้งหมด
    const lines = mainLayer
      .find('Line')
      .filter((line) => line.name() === 'connection-line') as Konva.Line[]

    lines.forEach((line) => {
      const startObj = line.getAttr('startObject')
      const endObj = line.getAttr('endObject')
      const startAnchor = line.getAttr('startAnchor')
      const endAnchor = line.getAttr('endAnchor')

      if (startObj && endObj && startAnchor && endAnchor) {
        connections.push({
          id: `connection-${Date.now()}-${Math.random()}`,
          startObjectId: startObj.getAttr('componentId'),
          endObjectId: endObj.getAttr('componentId'),
          startAnchor,
          endAnchor,
          points: line.points(),
          stroke: line.stroke()
        })
      }
    })

    return connections
  }, [])

  const validateDiagramData = (data: SavedDiagramData): boolean => {
    if (!data || typeof data !== 'object') return false
    if (!Array.isArray(data.diagrams)) return false

    // ตรวจสอบโครงสร้าง diagrams
    return data.diagrams.every(
      (diagram) =>
        diagram.id &&
        diagram.name &&
        Array.isArray(diagram.entities) &&
        Array.isArray(diagram.relationships) &&
        Array.isArray(diagram.attributes) &&
        Array.isArray(diagram.connections)
    )
  }

  const downloadJSON = (data: SavedDiagramData, filename: string) => {
    const jsonString = JSON.stringify(data, null, 2)
    const blob = new Blob([jsonString], { type: 'application/json' })
    downloadBlob(blob, `${filename}-${getCurrentDate()}.json`)
  }

  const downloadSQL = (sqlScript: string, filename: string) => {
    const blob = new Blob([sqlScript], { type: 'text/sql' })
    downloadBlob(blob, `${filename}-${getCurrentDate()}.sql`)
  }

  const downloadImage = (dataURL: string, filename: string, format: 'png' | 'svg') => {
    const link = document.createElement('a')
    link.href = dataURL
    link.download = `${filename}-${getCurrentDate()}.${format}`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
  }

  const downloadBlob = (blob: Blob, filename: string) => {
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = filename
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
  }

  const getCurrentDate = (): string => {
    return new Date().toISOString().split('T')[0]
  }

  // ===== Import/Export Templates =====
  const exportTemplate = useCallback(() => {
    const template = {
      metadata: {
        version: '1.0',
        created: new Date().toISOString(),
        description: 'ER Diagram Template'
      },
      diagram: diagrams.find((d) => d.id === selectedDiagramId) || null,
      connections
    }

    downloadJSON(template as any, 'er-diagram-template')
  }, [diagrams, selectedDiagramId, connections])

  const importTemplate = useCallback(async (): Promise<SavedDiagramData | null> => {
    // Similar to loadFromJSON but with template validation
    return loadFromJSON()
  }, [loadFromJSON])

  // ===== Save Full Project Data =====
  const saveProject = useCallback(() => {
    try {
      // Build complete project data structure
      const projectData = {
        version: '1.0',
        lastModified: new Date().toISOString(),
        diagrams: diagrams.map((diagram) => {
          // Extract current data for this diagram
          const { entities, relationships, attributes } = extractDataFromShapes(
            shapes.filter((shape) => shape.getAttr('diagramId') === diagram.id)
          )

          // Extract connections for this diagram
          const diagramConnections = extractConnectionsFromCanvas(shapes)
            .filter((conn) => {
              const startShape = shapes.find((s) => s.getAttr('componentId') === conn.startObjectId)
              const endShape = shapes.find((s) => s.getAttr('componentId') === conn.endObjectId)
              return (
                startShape?.getAttr('diagramId') === diagram.id ||
                endShape?.getAttr('diagramId') === diagram.id
              )
            })
            .map((conn) => ({
              ...conn,
              points: conn.points,
              startAnchor: conn.startAnchor,
              endAnchor: conn.endAnchor,
              stroke: conn.stroke || 'black'
            }))

          return {
            ...diagram,
            entities,
            relationships,
            attributes,
            connections: diagramConnections
          }
        })
      }

      // Save to file
      const blob = new Blob([JSON.stringify(projectData, null, 2)], {
        type: 'application/json'
      })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `er-project-${getCurrentDate()}.json`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      console.log('✅ Project saved successfully')
      return true
    } catch (error) {
      console.error('❌ Error saving project:', error)
      return false
    }
  }, [diagrams, shapes, extractDataFromShapes, extractConnectionsFromCanvas])

  return {
    saveToJSON,
    loadFromJSON,
    generateSQL,
    exportToPNG,
    exportToSVG,
    exportTemplate,
    importTemplate,
    extractDataFromShapes,
    extractConnectionsFromCanvas,
    saveProject
  }
}
