import { useState, useEffect, useRef, JSX } from 'react'
import Konva from 'konva'
import ShapeSidebar from './diagram/ShapeSidebar'
import PropertiesPanel from './diagram/PropertiesPanel'
import { debounce } from 'lodash'
import {
  type Entity,
  type Relationship,
  type Attribute,
  type DiagramComponent,
  type Diagram,
  type SavedDiagramData
} from '@shared/models/types'

interface DiagramEditorProps {
  diagram: any
  connections: any[]
  selectedDiagramId?: string
}
export default function DiagramEditor({
  diagram,
  connections: initialConnections,
  selectedDiagramId: initialSelectedDiagramId
}: DiagramEditorProps): JSX.Element {
  const [connections, setConnections] = useState<
    {
      id: string
      startObjectId: string
      endObjectId: string
      startAnchor: { name: string; x: number; y: number }
      endAnchor: { name: string; x: number; y: number }
      points: number[]
      stroke: string
    }[]
  >([])
  const [scale, setScale] = useState(1)
  const [scaleBy, setScaleBy] = useState(1.05)

  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const layerRef = useRef<Konva.Layer | null>(null)
  const anchorLayerRef = useRef<Konva.Layer | null>(null)
  const trRef = useRef<Konva.Transformer | null>(null)

  const [diagrams, setDiagrams] = useState<Diagram[]>([])
  const [selectedDiagramId, setSelectedDiagramId] = useState('1')
  const [selectedComponent, setSelectedComponent] = useState<DiagramComponent | null>(null)
  const [clones, setClones] = useState<Konva.Group[]>([])
  const [isDrawingLine, setIsDrawingLine] = useState(false)
  const [currentLine, setCurrentLine] = useState<Konva.Line | null>(null)
  const [startObject, setStartObject] = useState<Konva.Group | null>(null)
  const [startAnchorPosition, setStartAnchorPosition] = useState<{ x: number; y: number } | null>(
    null
  )

  const isDrawingLineRef = useRef(false)
  const currentLineRef = useRef<Konva.Line | null>(null)
  const startObjectRef = useRef<Konva.Group | null>(null)
  const startAnchorPositionRef = useRef<{ x: number; y: number } | null>(null)

  // ฟังก์ชันรวมสำหรับสร้าง shape ทั้งแบบใหม่และจากข้อมูลที่มีอยู่
  const createUnifiedShape = (
    shapeType: string,
    x: number,
    y: number,
    componentData?: DiagramComponent
  ): Konva.Group | null => {
    if (!layerRef.current) return null

    // กำหนดขนาดตามประเภท shape
    let width = 120
    let height = 70

    if (shapeType === 'diamond') {
      width = 140
      height = 100
    } else if (shapeType === 'oval') {
      width = 100
      height = 60
    }

    // ถ้ามีข้อมูลเดิม ใช้ขนาดจากข้อมูลนั้น
    if (componentData) {
      width = componentData.width
      height = componentData.height
      x = componentData.x
      y = componentData.y
    }

    // สร้าง component ID และข้อมูลพื้นฐาน
    const componentId = componentData?.id || `${shapeType}-${Date.now()}`
    const componentType =
      shapeType === 'rectangle' ? 'entity' : shapeType === 'diamond' ? 'relationship' : 'attribute'

    const componentName =
      componentData?.name ||
      `${shapeType === 'rectangle' ? 'Entity' : shapeType === 'diamond' ? 'Relationship' : 'Attribute'}`

    // สร้าง Group
    const cloneGroup = new Konva.Group({
      x: componentData ? x : x - width / 2,
      y: componentData ? y : y - height / 2,
      draggable: true,
      name: `clone-${shapeType}`
    })

    // ตั้งค่า attributes พื้นฐาน
    cloneGroup.setAttr('componentId', componentId)
    cloneGroup.setAttr('componentType', componentType)
    cloneGroup.setAttr('componentName', componentName)

    // ตั้งค่าเฉพาะตามประเภท component
    if (componentType === 'attribute') {
      if (componentData && isAttribute(componentData)) {
        cloneGroup.setAttr('componentDataType', componentData.dataType)
        cloneGroup.setAttr('componentIsPrimaryKey', componentData.isPrimaryKey)
        cloneGroup.setAttr('componentIsMultiValue', componentData.isMultiValue)
        cloneGroup.setAttr('componentIsDerived', componentData.isDerived)
      } else {
        // ค่าเริ่มต้นสำหรับ attribute ใหม่
        cloneGroup.setAttr('componentDataType', 'String')
        cloneGroup.setAttr('componentIsPrimaryKey', false)
        cloneGroup.setAttr('componentIsMultiValue', false)
        cloneGroup.setAttr('componentIsDerived', false)
      }
    } else if (componentType === 'relationship' && componentData && isRelationship(componentData)) {
      cloneGroup.setAttr('componentCardinality', componentData.cardinality)
    } else if (componentType === 'entity' && componentData && isEntity(componentData)) {
      cloneGroup.setAttr('componentPrimaryKey', componentData.primaryKey)
    }

    // สร้าง shape ตามประเภท
    let cloneShape: Konva.Shape
    const fillColor = '#ffffff'

    switch (shapeType) {
      case 'rectangle':
        cloneShape = new Konva.Rect({
          width,
          height,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 2,
          strokeScaleEnabled: false
        })
        break
      case 'diamond': {
        const points = [width / 2, 0, width, height / 2, width / 2, height, 0, height / 2]
        cloneShape = new Konva.Line({
          points,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 2,
          strokeScaleEnabled: false,
          closed: true
        })
        break
      }
      case 'oval':
        cloneShape = new Konva.Ellipse({
          x: width / 2,
          y: height / 2,
          radiusX: width / 2,
          radiusY: height / 2,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 2,
          strokeScaleEnabled: false
        })

        // จัดการ styling สำหรับ attribute
        if (componentData && isAttribute(componentData)) {
          if (componentData.isMultiValue) {
            cloneShape.strokeWidth(3)
            cloneShape.dash([5, 5])
          } else if (componentData.isDerived) {
            cloneShape.strokeWidth(2)
            cloneShape.dash([8, 4])
          }
        }
        break
      default:
        cloneShape = new Konva.Rect({
          width,
          height,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 2,
          strokeScaleEnabled: false
        })
    }

    cloneGroup.add(cloneShape)

    // สร้าง text
    const cloneText = new Konva.Text({
      x: 5,
      y: height / 2 - 10,
      width: width - 10,
      height: 20,
      text: componentName,
      fontSize: 14,
      fontFamily: 'Arial',
      fill: 'black',
      align: 'center',
      wrap: 'word'
    })

    // จัดการ text styling สำหรับ attribute
    if (componentData && isAttribute(componentData)) {
      if (componentData.isPrimaryKey) {
        cloneText.fontStyle('bold')
        cloneText.textDecoration('underline')
      } else if (componentData.isMultiValue) {
        cloneText.fontStyle('normal')
        cloneText.shadowColor('black')
        cloneText.shadowBlur(2)
        cloneText.shadowOffset({ x: 1, y: 1 })
      } else if (componentData.isDerived) {
        cloneText.fontStyle('italic')
      }
    }

    cloneGroup.add(cloneText)

    cloneGroup.on('transformend', () => {
      const shapeNode = cloneGroup.children[0] as Konva.Shape
      const textNode = cloneGroup.findOne<Konva.Text>('Text')

      if (!shapeNode || !textNode) return

      if (shapeType === 'rectangle') {
        const newWidth = shapeNode.width() * cloneGroup.scaleX()
        const newHeight = shapeNode.height() * cloneGroup.scaleY()

        shapeNode.setAttrs({
          width: newWidth,
          height: newHeight
        })

        textNode.setAttrs({
          x: (newWidth - textNode.width()) / 2,
          y: (newHeight - textNode.height()) / 2
        })
      } else if (shapeType === 'oval') {
        const newRadiusX = shapeNode.radiusX() * cloneGroup.scaleX()
        const newRadiusY = shapeNode.radiusY() * cloneGroup.scaleY()

        shapeNode.setAttrs({
          radiusX: newRadiusX,
          radiusY: newRadiusY
        })

        textNode.setAttrs({
          x: newRadiusX - textNode.width() / 2,
          y: newRadiusY - textNode.height() / 2
        })
      } else if (shapeType === 'diamond') {
        const newWidth = width * cloneGroup.scaleX()
        const newHeight = height * cloneGroup.scaleY()
        const newPoints = [
          newWidth / 2,
          0,
          newWidth,
          newHeight / 2,
          newWidth / 2,
          newHeight,
          0,
          newHeight / 2
        ]

        shapeNode.setAttrs({
          points: newPoints
        })

        textNode.setAttrs({
          x: (newWidth - textNode.width()) / 2,
          y: (newHeight - textNode.height()) / 2
        })
      }

      cloneGroup.setAttrs({
        scaleX: 1,
        scaleY: 1
      })
    })

    // Click event handler
    const handleCloneClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
      e.cancelBubble = true
      if (isDrawingLine) return

      let component: DiagramComponent

      if (componentType === 'entity') {
        component = {
          id: componentId,
          type: 'entity',
          name: componentName,
          shape: 'rectangle',
          x: cloneGroup.x(),
          y: cloneGroup.y(),
          width: width,
          height: height,
          attributes: [],
          primaryKey: cloneGroup.getAttr('componentPrimaryKey')
        }
      } else if (componentType === 'relationship') {
        component = {
          id: componentId,
          type: 'relationship',
          name: componentName,
          shape: 'diamond',
          x: cloneGroup.x(),
          y: cloneGroup.y(),
          width: width,
          height: height,
          connectedEntities: [],
          cardinality: cloneGroup.getAttr('componentCardinality')
        }
      } else {
        component = {
          id: componentId,
          type: 'attribute',
          name: componentName,
          shape: 'oval',
          x: cloneGroup.x(),
          y: cloneGroup.y(),
          width: width,
          height: height,
          dataType: cloneGroup.getAttr('componentDataType') || 'String',
          isPrimaryKey: cloneGroup.getAttr('componentIsPrimaryKey') || false,
          isMultiValue: cloneGroup.getAttr('componentIsMultiValue') || false,
          isDerived: cloneGroup.getAttr('componentIsDerived') || false,
          parentEntityId: undefined
        }
      }

      setSelectedComponent(component)
      if (trRef.current && layerRef.current) {
        // ตรวจสอบว่า transformer ยังอยู่ใน stage หรือไม่
        if (!trRef.current.getStage()) {
          console.warn('⚠️ Transformer not in stage, recreating...')

          const newTr = new Konva.Transformer({
            ignoreStroke: true,
            enabledAnchors: ['top-left', 'top-right', 'bottom-left', 'bottom-right']
          })
          layerRef.current.add(newTr)
          trRef.current = newTr
        }

        trRef.current.nodes([cloneGroup])
        layerRef.current.draw()
        console.log('🎯 Transformer attached to:', componentName)
      } else {
        console.error('❌ Transformer or Layer not available')
      }
    }

    // Event handlers
    const handleDragMove = () => {
      updateConnectedLines(cloneGroup)
      updateAnchorPositions(cloneGroup)
    }

    const handleDragEnd = () => {
      updateAnchorPositions(cloneGroup)
      updateConnectedLines(cloneGroup)
    }

    cloneGroup.on('click', handleCloneClick)
    cloneGroup.on('dragmove', handleDragMove)
    cloneGroup.on('dragend', handleDragEnd)

    // เพิ่มเข้าสู่ layer
    layerRef.current.add(cloneGroup)
    addAnchorButtons(cloneGroup)

    return cloneGroup
  }

  const isEntity = (component: DiagramComponent): component is Entity => component.type === 'entity'
  const isRelationship = (component: DiagramComponent): component is Relationship =>
    component.type === 'relationship'
  const isAttribute = (component: DiagramComponent): component is Attribute =>
    component.type === 'attribute'

  useEffect(() => {
    if (diagram && initialConnections && initialSelectedDiagramId) {
      console.log('🔄 Loading diagram:', diagram.name, 'ID:', selectedDiagramId)

      if (layerRef.current && anchorLayerRef.current) {
        layerRef.current.destroyChildren()
        anchorLayerRef.current.destroyChildren()
        const newTransformer = new Konva.Transformer({
          ignoreStroke: true
        })
        layerRef.current.add(newTransformer)
        trRef.current = newTransformer

        if (trRef.current) {
          layerRef.current.add(trRef.current)
        }
      }
      setClones([])
      setSelectedComponent(null)

      setTimeout(() => {
        loadDiagramToCanvas(diagram, initialConnections)
      }, 100)
    }
  }, [initialSelectedDiagramId, diagram])

  // useEffect(() => {
  //   if (!stageRef.current) return

  //   const stage = stageRef.current

  //   const handleWheel = (e: WheelEvent) => {
  //     e.preventDefault()

  //     const oldScale = stage.scaleX()
  //     const pointer = stage.getPointerPosition()

  //     if (!pointer) return

  //     const mousePointTo = {
  //       x: (pointer.x - stage.x()) / oldScale,
  //       y: (pointer.y - stage.y()) / oldScale
  //     }

  //     const direction = e.deltaY > 0 ? -1 : 1

  //     // ตั้งค่าขีดจำกัดการ zoom
  //     const minScale = 0.1
  //     const maxScale = 3

  //     const newScale = direction > 0 ? oldScale * scaleBy : oldScale / scaleBy

  //     // ตรวจสอบขีดจำกัด
  //     if (newScale < minScale || newScale > maxScale) {
  //       return
  //     }

  //     stage.scale({ x: newScale, y: newScale })

  //     const newPos = {
  //       x: pointer.x - mousePointTo.x * newScale,
  //       y: pointer.y - mousePointTo.y * newScale
  //     }

  //     stage.position(newPos)
  //     setScale(newScale)
  //   }

  //   // เพิ่ม wheel event listener
  //   const container = stage.container()
  //   container.addEventListener('wheel', handleWheel)

  //   return () => {
  //     container.removeEventListener('wheel', handleWheel)
  //   }
  // }, [scaleBy]) // dependency บน scaleBy

  useEffect(() => {
    if (diagram && initialConnections && !initialSelectedDiagramId) {
      // เฉพาะตอน initial load
      console.log('🔄 Loading initial diagram data...')

      // Set the diagrams and connections
      setDiagrams([diagram]) // อัพเดตตรงนี้
      setConnections(initialConnections)

      // Clear current canvas
      if (layerRef.current && anchorLayerRef.current) {
        layerRef.current.destroyChildren()
        anchorLayerRef.current.destroyChildren()

        // Re-add transformer
        if (trRef.current) {
          layerRef.current.add(trRef.current)
        }
      }
      setClones([])

      // Load the first diagram to canvas
      setTimeout(() => {
        loadDiagramToCanvas(diagram, initialConnections)
      }, 200)
    }
  }, [diagram, initialConnections]) // dependency array

  useEffect(() => {
    isDrawingLineRef.current = isDrawingLine
    currentLineRef.current = currentLine
    startObjectRef.current = startObject
    startAnchorPositionRef.current = startAnchorPosition
  }, [isDrawingLine, currentLine, startObject, startAnchorPosition])

  useEffect(() => {
    if (!containerRef.current) return

    const updateStageDimensions = () => {
      if (!containerRef.current || !stageRef.current) return

      const containerRect = containerRef.current.getBoundingClientRect()
      const newWidth = containerRect.width
      const newHeight = containerRect.height

      console.log('📏 New container size:', newWidth, newHeight)

      stageRef.current.size({
        width: newWidth,
        height: newHeight
      })

      layerRef.current?.draw()
      anchorLayerRef.current?.draw()
    }

    const stage = new Konva.Stage({
      container: containerRef.current,
      width: window.innerWidth + 200,
      height: window.innerHeight,
      scaleX: scale,
      scaleY: scale
    })

    const layer = new Konva.Layer()
    const anchorLayer = new Konva.Layer()
    stage.add(layer)
    stage.add(anchorLayer)

    const tr = new Konva.Transformer({ ignoreStroke: true })
    layer.add(tr)

    stageRef.current = stage
    layerRef.current = layer
    anchorLayerRef.current = anchorLayer
    trRef.current = tr

    const handleStageClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
      const target = e.target

      if (target.name() === 'connection-line' && trRef.current) {
        setSelectedComponent(null) // ยกเลิก component ที่เลือกไว้
        trRef.current.nodes([target])
        layerRef.current?.draw()
        return
      }

      if (target === stage && !isDrawingLineRef.current) {
        setSelectedComponent(null)
        tr.nodes([])
        hideAllAnchors()
        layer.draw()
        anchorLayer.draw()
      }
    }

    const handleMouseMove = (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (isDrawingLineRef.current && currentLineRef.current && startAnchorPositionRef.current) {
        const pointer = stage.getPointerPosition()
        if (pointer) {
          const targetClone = findClosestClone(pointer.x, pointer.y, startObjectRef.current)

          let endX = pointer.x
          let endY = pointer.y

          if (targetClone) {
            const closestAnchor = getClosestAnchor(targetClone, pointer.x, pointer.y)
            endX = closestAnchor.x
            endY = closestAnchor.y
            currentLineRef.current.stroke('green')
          } else {
            currentLineRef.current.stroke('red')
          }

          currentLineRef.current.points([
            startAnchorPositionRef.current.x,
            startAnchorPositionRef.current.y,
            endX,
            endY
          ])
          layer.draw()
        }
      }
    }

    const handleMouseUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
      if (isDrawingLineRef.current && currentLineRef.current && startAnchorPositionRef.current) {
        const pointer = stageRef.current?.getPointerPosition()
        if (pointer) {
          const targetClone = findClosestClone(pointer.x, pointer.y, startObjectRef.current)

          if (targetClone && startObjectRef.current) {
            const closestAnchor = getClosestAnchor(targetClone, pointer.x, pointer.y)
            const startAnchor = getClosestAnchor(
              startObjectRef.current,
              closestAnchor.x,
              closestAnchor.y
            )

            currentLineRef.current.points([
              startAnchor.x,
              startAnchor.y,
              closestAnchor.x,
              closestAnchor.y
            ])
            currentLineRef.current.stroke('black')
            currentLineRef.current.strokeWidth(2)

            // เก็บข้อมูลการเชื่อม
            currentLineRef.current.setAttr('startObject', startObjectRef.current)
            currentLineRef.current.setAttr('endObject', targetClone)
            currentLineRef.current.setAttr('startAnchor', startAnchor)
            currentLineRef.current.setAttr('endAnchor', closestAnchor)
          } else {
            // ปล่อยเมาส์ตรงไหนก็ให้เส้นหยุดอยู่ตรงนั้นเลย ไม่ลบเส้น
            currentLineRef.current.points([
              startAnchorPositionRef.current.x,
              startAnchorPositionRef.current.y,
              pointer.x,
              pointer.y
            ])
            currentLineRef.current.stroke('gray')
            currentLineRef.current.strokeWidth(2)

            // ไม่เซ็ต startObject หรือ endObject เพราะไม่ได้เชื่อมกับ shape ใด
          }
          layerRef.current?.draw()
        }

        setIsDrawingLine(false)
        setCurrentLine(null)
        setStartObject(null)
        setStartAnchorPosition(null)
        hideAllAnchors()
        layerRef.current?.draw()
        anchorLayerRef.current?.draw()
      }
    }

    stage.on('click', handleStageClick)
    stage.on('mousemove', handleMouseMove)

    const handleResize = debounce(updateStageDimensions, 200)

    const resizeObserver = new ResizeObserver(() => {
      updateStageDimensions()
    })

    window.addEventListener('resize', handleResize)

    return () => {
      stage.off('click', handleStageClick)
      stage.off('mousemove', handleMouseMove)
      // stage.off('mouseup', handleMouseUp)
      window.removeEventListener('resize', handleResize)
      layerRef.current?.destroyChildren()
    }
  }, [scale])

  const getGroupCenter = (group: Konva.Group) => {
    const box = group.getClientRect()
    return {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2
    }
  }

  const findClosestClone = (x: number, y: number, excludeObject: Konva.Group | null = null) => {
    let closestClone: Konva.Group | null = null
    let minDistance = Infinity
    const threshold = 150

    clones.forEach((clone) => {
      if (clone === excludeObject) return

      const center = getGroupCenter(clone)
      const distance = Math.sqrt(Math.pow(x - center.x, 2) + Math.pow(y - center.y, 2))

      if (distance < threshold && distance < minDistance) {
        minDistance = distance
        closestClone = clone
      }
    })

    return closestClone
  }

  // Get closest anchor point
  const getClosestAnchor = (targetGroup: Konva.Group, mouseX: number, mouseY: number) => {
    const center = getGroupCenter(targetGroup)
    const box = targetGroup.getClientRect()

    const anchors = [
      { name: 'top', x: center.x, y: box.y },
      { name: 'bottom', x: center.x, y: box.y + box.height },
      { name: 'left', x: box.x, y: center.y },
      { name: 'right', x: box.x + box.width, y: center.y }
    ]

    let closestAnchor = anchors[0]
    let minDistance = Infinity

    anchors.forEach((anchor) => {
      const distance = Math.sqrt(Math.pow(mouseX - anchor.x, 2) + Math.pow(mouseY - anchor.y, 2))

      if (distance < minDistance) {
        minDistance = distance
        closestAnchor = anchor
      }
    })

    return closestAnchor
  }

  const updateAnchorPositions = (cloneGroup: Konva.Group): void => {
    if (!(cloneGroup as any).anchors) return

    const center = getGroupCenter(cloneGroup)
    const box = cloneGroup.getClientRect()

    const positions = [
      { x: center.x, y: box.y },
      { x: center.x, y: box.y + box.height },
      { x: box.x, y: center.y },
      { x: box.x + box.width, y: center.y }
    ]

    ;(cloneGroup as any).anchors.forEach((anchor: Konva.Circle, index: number) => {
      anchor.position(positions[index])
    })

    if (anchorLayerRef.current) {
      anchorLayerRef.current.draw()
    }
  }

  // Toggle anchor visibility
  const toggleAnchorsVisibility = (cloneGroup: Konva.Group, show: boolean = true): void => {
    if (!(cloneGroup as any).anchors || !anchorLayerRef.current) return

    const anchors: Konva.Circle[] = (cloneGroup as any).anchors
    anchors.forEach((anchor: Konva.Circle) => {
      if (anchor && anchor.getStage()) {
        anchor.visible(show)
      }
    })
    anchorLayerRef.current.draw()
  }

  // Hide all anchors
  const hideAllAnchors = () => {
    clones.forEach((clone) => {
      if ((clone as any).anchors) {
        toggleAnchorsVisibility(clone, false)
      }
    })
  }

  const updateConnectedLines = (movedObject: Konva.Group): void => {
    if (!layerRef.current) return

    const lines = layerRef.current
      .find('Line')
      .filter((line) => line.name() === 'connection-line') as Konva.Line[]

    lines.forEach((line) => {
      const startObj = line.getAttr('startObject')
      const endObj = line.getAttr('endObject')

      if (startObj === movedObject || endObj === movedObject) {
        const startAnchor = line.getAttr('startAnchor')
        const endAnchor = line.getAttr('endAnchor')

        if (!startAnchor || !endAnchor) {
          const startCenter = getGroupCenter(startObj)
          const endCenter = getGroupCenter(endObj)
          line.points([startCenter.x, startCenter.y, endCenter.x, endCenter.y])
        } else {
          if (startObj === movedObject) {
            const newStartAnchor = getClosestAnchor(startObj, endAnchor.x, endAnchor.y)
            line.points([newStartAnchor.x, newStartAnchor.y, endAnchor.x, endAnchor.y])
            line.setAttr('startAnchor', newStartAnchor)
          }

          if (endObj === movedObject) {
            const newEndAnchor = getClosestAnchor(endObj, startAnchor.x, startAnchor.y)
            line.points([startAnchor.x, startAnchor.y, newEndAnchor.x, newEndAnchor.y])
            line.setAttr('endAnchor', newEndAnchor)
          }
        }
      }
    })

    layerRef.current.draw()
  }

  useEffect(() => {
    if (!stageRef.current) return

    const stage = stageRef.current

    const handleStageMouseUp = (e: Konva.KonvaEventObject<MouseEvent>) => {
      // ✅ เพิ่มการตรวจสอบว่าเป็นการวาดเส้นหรือไม่
      if (isDrawingLineRef.current && currentLineRef.current && startAnchorPositionRef.current) {
        const pointer = stage.getPointerPosition()
        if (pointer) {
          const targetClone = findClosestClone(pointer.x, pointer.y, startObjectRef.current)

          if (targetClone && startObjectRef.current) {
            const closestAnchor = getClosestAnchor(targetClone, pointer.x, pointer.y)
            const startAnchor = getClosestAnchor(
              startObjectRef.current,
              closestAnchor.x,
              closestAnchor.y
            )

            currentLineRef.current.points([
              startAnchor.x,
              startAnchor.y,
              closestAnchor.x,
              closestAnchor.y
            ])
            currentLineRef.current.stroke('black')
            currentLineRef.current.strokeWidth(2)

            // เก็บข้อมูลการเชื่อม
            currentLineRef.current.setAttr('startObject', startObjectRef.current)
            currentLineRef.current.setAttr('endObject', targetClone)
            currentLineRef.current.setAttr('startAnchor', startAnchor)
            currentLineRef.current.setAttr('endAnchor', closestAnchor)
          } else {
            // ไม่เชื่อมกับ object ใด
            currentLineRef.current.points([
              startAnchorPositionRef.current.x,
              startAnchorPositionRef.current.y,
              pointer.x,
              pointer.y
            ])
            currentLineRef.current.stroke('gray')
            currentLineRef.current.strokeWidth(2)
          }
          layerRef.current?.draw()
        }

        // ✅ รีเซ็ตสถานะ
        setIsDrawingLine(false)
        setCurrentLine(null)
        setStartObject(null)
        setStartAnchorPosition(null)
        hideAllAnchors()
        layerRef.current?.draw()
        anchorLayerRef.current?.draw()
      }

      // เปิด draggable กลับสำหรับทุก clone
      clones.forEach((clone) => {
        clone.draggable(true)
      })
    }

    stage.on('mouseup', handleStageMouseUp)

    return () => {
      stage.off('mouseup', handleStageMouseUp)
    }
  }, [clones, isDrawingLine, currentLine, startObject, startAnchorPosition])

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // ตรวจสอบว่าไม่ได้โฟกัสใน input field
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault()
        deleteSelectedObject()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [selectedComponent, clones])

  // แก้ไข addAnchorButtons
  const addAnchorButtons = (cloneGroup: Konva.Group): void => {
    if (!anchorLayerRef.current || !stageRef.current) return

    const stage = stageRef.current
    const anchorLayer = anchorLayerRef.current
    const anchors: Konva.Circle[] = []

    const center = getGroupCenter(cloneGroup)
    const box = cloneGroup.getClientRect()

    const positions = [
      { name: 'top', x: center.x, y: box.y },
      { name: 'bottom', x: center.x, y: box.y + box.height },
      { name: 'left', x: box.x, y: center.y },
      { name: 'right', x: box.x + box.width, y: center.y }
    ]

    positions.forEach((pos) => {
      const anchor = new Konva.Circle({
        x: pos.x,
        y: pos.y,
        radius: 6,
        fill: 'blue',
        stroke: 'white',
        strokeWidth: 2,
        name: `anchor-${pos.name}`,
        visible: false
      })

      anchor.on('mousedown', (e) => {
        e.cancelBubble = true
        e.evt.preventDefault()
        e.evt.stopPropagation()

        // ป้องกันไม่ให้สร้างเส้นซ้ำ
        if (isDrawingLineRef.current) {
          return
        }

        console.log('🔴 Starting line drawing from anchor') // ✅ Debug log

        // ปิด draggable ชั่วคราว
        cloneGroup.draggable(false)

        // ✅ อัพเดตทั้ง state และ ref
        setIsDrawingLine(true)
        isDrawingLineRef.current = true
        setStartObject(cloneGroup)
        startObjectRef.current = cloneGroup

        const anchorPosition = anchor.getAbsolutePosition()
        setStartAnchorPosition(anchorPosition)
        startAnchorPositionRef.current = anchorPosition

        const pointer = stage.getPointerPosition()
        if (!pointer) return

        const line = new Konva.Line({
          points: [anchorPosition.x, anchorPosition.y, pointer.x, pointer.y],
          stroke: 'red',
          strokeWidth: 3,
          lineCap: 'round',
          name: 'connection-line'
        })

        line.on('click', (e) => {
          e.cancelBubble = true
          if (!isDrawingLineRef.current && trRef.current) {
            setSelectedComponent(null)
            layerRef.current?.draw()
          }
        })

        line.on('mouseenter', () => {
          if (!isDrawingLineRef.current) {
            line.strokeWidth(4)
            line.stroke('black')
            layerRef.current?.draw()
          }
        })

        line.on('mouseleave', () => {
          if (!isDrawingLineRef.current) {
            line.strokeWidth(2)
            // คืนสีตามสถานะ
            const startObj = line.getAttr('startObject')
            const endObj = line.getAttr('endObject')
            if (startObj && endObj) {
              line.stroke('black')
            } else {
              line.stroke('gray')
            }
            layerRef.current?.draw()
          }
        })

        layerRef.current?.add(line)
        setCurrentLine(line)
        currentLineRef.current = line
        layerRef.current?.draw()

        console.log('🟢 Line created and added to layer') // ✅ Debug log
      })

      anchors.push(anchor)
      anchorLayer.add(anchor)
    })
    ;(cloneGroup as any).anchors = anchors

    cloneGroup.on('click', () => {
      if (!isDrawingLineRef.current) {
        hideAllAnchors()
        toggleAnchorsVisibility(cloneGroup, true)
        updateAnchorPositions(cloneGroup)
      }
    })

    cloneGroup.on('mouseleave', () => {
      if (!isDrawingLineRef.current) {
        setTimeout(() => {
          if (!isDrawingLineRef.current) {
            toggleAnchorsVisibility(cloneGroup, false)
          }
        }, 100)
      }
    })
  }

  const saveToJSON = (): void => {
    const currentDiagram = diagrams.find((d) => d.id === selectedDiagramId)
    if (!currentDiagram) return

    // อัพเดตข้อมูลจาก canvas
    const updatedEntities: Entity[] = []
    const updatedRelationships: Relationship[] = []
    const updatedAttributes: Attribute[] = []

    // รวบรวม connections จาก canvas ก่อน
    const currentConnections: SavedDiagramData['connections'] = []
    if (layerRef.current) {
      const lines = layerRef.current
        .find('Line')
        .filter((line) => line.name() === 'connection-line') as Konva.Line[]

      lines.forEach((line) => {
        const startObj = line.getAttr('startObject')
        const endObj = line.getAttr('endObject')
        const startAnchor = line.getAttr('startAnchor')
        const endAnchor = line.getAttr('endAnchor')

        if (startObj && endObj && startAnchor && endAnchor) {
          currentConnections.push({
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
    }

    clones.forEach((clone) => {
      const componentType = clone.getAttr('componentType')
      const componentId = clone.getAttr('componentId')
      const componentName = clone.getAttr('componentName')

      const baseComponent = {
        id: componentId,
        name: componentName,
        x: clone.x(),
        y: clone.y(),
        width: clone.width(),
        height: clone.height()
      }

      if (componentType === 'entity') {
        updatedEntities.push({
          ...baseComponent,
          type: 'entity' as const,
          shape: 'rectangle' as const,
          attributes: [],
          primaryKey: clone.getAttr('componentPrimaryKey')
        })
      } else if (componentType === 'relationship') {
        // หา entities ที่เชื่อมต่อกับ relationship นี้
        const connectedEntityIds: string[] = []

        currentConnections.forEach((connection) => {
          let connectedEntityId: string | null = null

          // ตรวจสอบว่า relationship เป็น start หรือ end object
          if (connection.startObjectId === componentId) {
            // หา end object และตรวจสอบว่าเป็น entity หรือไม่
            const endClone = clones.find((c) => c.getAttr('componentId') === connection.endObjectId)
            if (endClone && endClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.endObjectId
            }
          } else if (connection.endObjectId === componentId) {
            // หา start object และตรวจสอบว่าเป็น entity หรือไม่
            const startClone = clones.find(
              (c) => c.getAttr('componentId') === connection.startObjectId
            )
            if (startClone && startClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.startObjectId
            }
          }

          // เพิ่มเข้าใน array ถ้ายังไม่มี
          if (connectedEntityId && !connectedEntityIds.includes(connectedEntityId)) {
            connectedEntityIds.push(connectedEntityId)
          }
        })

        updatedRelationships.push({
          ...baseComponent,
          type: 'relationship' as const,
          shape: 'diamond' as const,
          connectedEntities: connectedEntityIds, // เก็บ entity IDs ที่เชื่อมต่อ
          cardinality: clone.getAttr('componentCardinality')
        })
      } else if (componentType === 'attribute') {
        // หา parent entity ที่ attribute นี้เชื่อมต่อด้วย
        let parentEntityId: string | undefined = undefined

        currentConnections.forEach((connection) => {
          let connectedEntityId: string | null = null

          if (connection.startObjectId === componentId) {
            const endClone = clones.find((c) => c.getAttr('componentId') === connection.endObjectId)
            if (endClone && endClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.endObjectId
            }
          } else if (connection.endObjectId === componentId) {
            const startClone = clones.find(
              (c) => c.getAttr('componentId') === connection.startObjectId
            )
            if (startClone && startClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.startObjectId
            }
          }

          if (connectedEntityId) {
            parentEntityId = connectedEntityId
          }
        })

        updatedAttributes.push({
          ...baseComponent,
          type: 'attribute' as const,
          shape: 'oval' as const,
          dataType: clone.getAttr('componentDataType') || 'String',
          isPrimaryKey: clone.getAttr('componentIsPrimaryKey') || false,
          isMultiValue: clone.getAttr('componentIsMultiValue') || false,
          isDerived: clone.getAttr('componentIsDerived') || false,
          parentEntityId: parentEntityId // เก็บ parent entity ID
        })
      }
    })

    // อัพเดต diagrams
    const updatedDiagrams = diagrams.map((diagram) =>
      diagram.id === selectedDiagramId
        ? {
            ...diagram,
            entities: updatedEntities,
            relationships: updatedRelationships,
            attributes: updatedAttributes
          }
        : diagram
    )

    const dataToSave: SavedDiagramData = {
      diagrams: updatedDiagrams,
      connections: currentConnections
    }

    // สร้างไฟล์ JSON และดาวน์โหลด
    const jsonString = JSON.stringify(dataToSave, null, 2)
    const blob = new Blob([jsonString], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `diagram-${selectedDiagramId}-${new Date().toISOString().split('T')[0]}.json`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    console.log('✅ Data saved successfully!')
    console.log('📊 Relationships with connected entities:', updatedRelationships)
  }
  const loadFromJSON = (): void => {
    const input = document.createElement('input')
    input.type = 'file'
    input.accept = '.json'

    input.onchange = (e) => {
      const file = (e.target as HTMLInputElement).files?.[0]
      if (!file) return

      const reader = new FileReader()
      reader.onload = (e) => {
        try {
          const jsonData = JSON.parse(e.target?.result as string) as SavedDiagramData

          // อัพเดต diagrams state
          setDiagrams(jsonData.diagrams)
          setConnections(jsonData.connections)

          // ล้าง canvas และ clones ปัจจุบัน
          if (layerRef.current && anchorLayerRef.current) {
            layerRef.current.destroyChildren()
            anchorLayerRef.current.destroyChildren()

            // เพิ่ม transformer กลับ
            if (trRef.current) {
              layerRef.current.add(trRef.current)
            }
          }
          setClones([])

          // โหลดข้อมูลไปยัง canvas
          setTimeout(() => {
            loadDiagramToCanvas(
              jsonData.diagrams.find((d) => d.id === selectedDiagramId),
              jsonData.connections
            )
          }, 100)

          console.log('✅ Data loaded successfully!')
        } catch (error) {
          console.error('❌ Error loading JSON:', error)
          alert('เกิดข้อผิดพลาดในการโหลดไฟล์')
        }
      }

      reader.readAsText(file)
    }

    input.click()
  }
  const loadDiagramToCanvas = (
    diagram: Diagram | undefined,
    savedConnections: SavedDiagramData['connections']
  ) => {
    if (!diagram || !layerRef.current || !anchorLayerRef.current) return

    const newClones: Konva.Group[] = []

    // สร้าง entities
    diagram.entities.forEach((entity) => {
      const cloneGroup = createShapeFromData({
        ...entity,
        type: 'entity',
        shape: 'rectangle'
      })
      if (cloneGroup) newClones.push(cloneGroup)
    })

    // สร้าง relationships
    diagram.relationships.forEach((relationship) => {
      const cloneGroup = createShapeFromData({
        ...relationship,
        type: 'relationship',
        shape: 'diamond'
      })
      if (cloneGroup) newClones.push(cloneGroup)
    })

    // สร้าง attributes
    diagram.attributes.forEach((attribute) => {
      const cloneGroup = createShapeFromData({
        ...attribute,
        type: 'attribute',
        shape: 'oval'
      })
      if (cloneGroup) newClones.push(cloneGroup)
    })

    setClones(newClones)

    // สร้าง connections
    setTimeout(() => {
      recreateConnections(savedConnections, newClones)
    }, 200)

    layerRef.current.draw()
    anchorLayerRef.current.draw()
  }

  const createShapeFromData = (componentData: DiagramComponent): Konva.Group | null => {
    const cloneGroup = createUnifiedShape(componentData.shape, 0, 0, componentData)
    return cloneGroup
  }
  const recreateConnections = (
    savedConnections: SavedDiagramData['connections'],
    cloneGroups: Konva.Group[]
  ) => {
    if (!layerRef.current) return

    savedConnections.forEach((connection) => {
      const startObj = cloneGroups.find(
        (clone) => clone.getAttr('componentId') === connection.startObjectId
      )
      const endObj = cloneGroups.find(
        (clone) => clone.getAttr('componentId') === connection.endObjectId
      )

      if (startObj && endObj) {
        const line = new Konva.Line({
          points: connection.points,
          stroke: connection.stroke,
          strokeWidth: 2,
          lineCap: 'round',
          name: 'connection-line'
        })

        // เก็บข้อมูลการเชื่อม
        line.setAttr('startObject', startObj)
        line.setAttr('endObject', endObj)
        line.setAttr('startAnchor', connection.startAnchor)
        line.setAttr('endAnchor', connection.endAnchor)

        // เพิ่ม event handlers สำหรับ line
        line.on('click', (e) => {
          e.cancelBubble = true
          if (!isDrawingLineRef.current && trRef.current) {
            setSelectedComponent(null)
            layerRef.current?.draw()
          }
        })

        line.on('mouseenter', () => {
          if (!isDrawingLineRef.current) {
            line.strokeWidth(4)
            line.stroke('black')
            layerRef.current?.draw()
          }
        })

        line.on('mouseleave', () => {
          if (!isDrawingLineRef.current) {
            line.strokeWidth(2)
            line.stroke(connection.stroke)
            layerRef.current?.draw()
          }
        })

        layerRef.current?.add(line)
      }
    })

    layerRef.current.draw()
  }

  const createShape = (shapeType: string, x: number, y: number) => {
    if (!layerRef.current || !stageRef.current) return

    const cloneGroup = createUnifiedShape(shapeType, x, y)
    if (cloneGroup) {
      setClones((prev) => [...prev, cloneGroup])
      layerRef.current.draw()
      anchorLayerRef.current?.draw()
    }
  }

  const handleShapeDrag = (shapeType: string): void => {
    if (!stageRef.current || !layerRef.current) return

    const stage = stageRef.current
    const layer = layerRef.current

    const tempShape = new Konva.Group({
      draggable: true,
      opacity: 0.7
    })

    let width = 60
    let height = 30

    if (shapeType === 'diamond') {
      width = 70
      height = 50
    } else if (shapeType === 'oval') {
      width = 50
      height = 30
    }

    let shape: Konva.Shape
    const fillColor = '#ffffff'

    switch (shapeType) {
      case 'rectangle':
        shape = new Konva.Rect({
          width: width,
          height: height,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 1
        })
        break
      case 'diamond': {
        const points = [width / 2, 0, width, height / 2, width / 2, height, 0, height / 2]
        shape = new Konva.Line({
          points: points,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 1,
          closed: true
        })
        break
      }
      case 'oval':
        shape = new Konva.Ellipse({
          x: width / 2,
          y: height / 2,
          radiusX: width / 2,
          radiusY: height / 2,
          fill: fillColor,
          stroke: 'black',
          strokeWidth: 1
        })
        break
      default:
        shape = new Konva.Rect({
          width: width,
          height: height,
          fill: '#ADD8E6',
          stroke: 'black',
          strokeWidth: 1
        })
    }

    tempShape.add(shape)

    const handleMouseMove = (e: MouseEvent): void => {
      if (!stageRef.current) return
      const pointer = stageRef.current.getPointerPosition()
      if (pointer) {
        tempShape.position({
          x: pointer.x - width / 2,
          y: pointer.y - height / 2
        })
        layer.draw()
      }
    }

    const handleMouseUp = () => {
      if (!stageRef.current || !layerRef.current) return
      const pointer = stageRef.current.getPointerPosition()
      if (pointer && pointer.x > 240) {
        createShape(shapeType, pointer.x, pointer.y)
      }

      if (tempShape.parent) {
        tempShape.destroy()
      }

      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
      layerRef.current.draw()
    }

    layer.add(tempShape)
    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
  }

  const handleComponentUpdate = (updatedComponent: DiagramComponent): void => {
    setSelectedComponent(updatedComponent)

    const cloneGroup = clones.find((clone) => clone.getAttr('componentId') === updatedComponent.id)
    if (cloneGroup && layerRef.current) {
      cloneGroup.setAttr('componentName', updatedComponent.name)
      cloneGroup.setAttr('componentType', updatedComponent.type)

      // ✅ อัพเดตข้อมูลตามประเภท
      if (isAttribute(updatedComponent)) {
        cloneGroup.setAttr('componentDataType', updatedComponent.dataType)
        cloneGroup.setAttr('componentIsPrimaryKey', updatedComponent.isPrimaryKey)
        cloneGroup.setAttr('componentIsMultiValue', updatedComponent.isMultiValue)
        cloneGroup.setAttr('componentIsDerived', updatedComponent.isDerived)
      } else if (isRelationship(updatedComponent)) {
        cloneGroup.setAttr('componentCardinality', updatedComponent.cardinality)
      } else if (isEntity(updatedComponent)) {
        cloneGroup.setAttr('componentPrimaryKey', updatedComponent.primaryKey)
      }

      const textNode = cloneGroup.findOne('Text')
      if (textNode) {
        textNode.text(updatedComponent.name)

        // ✅ จัดการ styling ตามประเภท
        if (isAttribute(updatedComponent)) {
          // Primary key = bold และ underline
          if (updatedComponent.isPrimaryKey) {
            textNode.fontStyle('bold')
            textNode.textDecoration('underline')
          }
          // Multi-value = double border (จำลองด้วย shadow)
          else if (updatedComponent.isMultiValue) {
            textNode.fontStyle('normal')
            textNode.textDecoration('')
            textNode.shadowColor('black')
            textNode.shadowBlur(2)
            textNode.shadowOffset({ x: 1, y: 1 })
          }
          // Derived = dashed border (จำลองด้วย italic)
          else if (updatedComponent.isDerived) {
            textNode.fontStyle('italic')
            textNode.textDecoration('')
          }
          // Normal attribute
          else {
            textNode.fontStyle('normal')
            textNode.textDecoration('')
            textNode.shadowColor('')
            textNode.shadowBlur(0)
          }
        } else {
          // Entity และ Relationship ใช้ normal style
          textNode.fontStyle('normal')
          textNode.textDecoration('')
        }

        // ✅ อัพเดต border ของ shape ตามประเภท attribute
        if (isAttribute(updatedComponent)) {
          const shapeNode = cloneGroup.findOne('Ellipse')
          if (shapeNode) {
            if (updatedComponent.isMultiValue) {
              // Double border สำหรับ multi-value
              shapeNode.strokeWidth(3)
              shapeNode.dash([5, 5])
            } else if (updatedComponent.isDerived) {
              // Dashed border สำหรับ derived
              shapeNode.strokeWidth(2)
              shapeNode.dash([8, 4])
            } else {
              // Normal border
              shapeNode.strokeWidth(2)
              shapeNode.dash([])
            }
          }
        }
      }

      layerRef.current.draw()
    }
  }

  const deleteSelectedObject = () => {
    if (!layerRef.current || !anchorLayerRef.current) return

    // ลบ selected component (Object)
    if (selectedComponent) {
      const cloneGroup = clones.find(
        (clone) => clone.getAttr('componentId') === selectedComponent.id
      )
      if (cloneGroup) {
        // ลบเส้นที่เชื่อมต่อกับ object นี้
        const lines = layerRef.current
          .find('Line')
          .filter((line) => line.name() === 'connection-line') as Konva.Line[]

        lines.forEach((line) => {
          const startObj = line.getAttr('startObject')
          const endObj = line.getAttr('endObject')
          if (startObj === cloneGroup || endObj === cloneGroup) {
            line.destroy()
          }
        })

        // ลบ anchors
        if ((cloneGroup as any).anchors) {
          ;(cloneGroup as any).anchors.forEach((anchor: Konva.Circle) => {
            anchor.destroy()
          })
        }

        // ลบ object ออกจาก array
        setClones((prev) => prev.filter((clone) => clone !== cloneGroup))

        // ลบ object ออกจาก stage
        cloneGroup.destroy()

        // ยกเลิกการเลือก
        setSelectedComponent(null)

        if (trRef.current) {
          trRef.current.nodes([])
        }

        layerRef.current.draw()
        anchorLayerRef.current.draw()
      }
    }

    // ลบ selected line
    else if (trRef.current) {
      const selectedNodes = trRef.current.nodes()
      selectedNodes.forEach((node) => {
        if (node.name() === 'connection-line') {
          node.destroy()
        }
      })

      if (selectedNodes.length > 0) {
        trRef.current.nodes([])
        layerRef.current.draw()
      }
    }
  }

  // แทนที่ฟังก์ชัน transformToSQL เดิม
  const transformToSQL = (): void => {
    // เรียกใช้ saveToJSON ก่อนเพื่อรวบรวมข้อมูลล่าสุด
    const currentDiagram = diagrams.find((d) => d.id === selectedDiagramId)
    if (!currentDiagram) return

    // รวบรวมข้อมูลเหมือนใน saveToJSON
    const updatedEntities: Entity[] = []
    const updatedRelationships: Relationship[] = []
    const updatedAttributes: Attribute[] = []

    // รวบรวม connections จาก canvas ก่อน
    const currentConnections: SavedDiagramData['connections'] = []
    if (layerRef.current) {
      const lines = layerRef.current
        .find('Line')
        .filter((line) => line.name() === 'connection-line') as Konva.Line[]

      lines.forEach((line) => {
        const startObj = line.getAttr('startObject')
        const endObj = line.getAttr('endObject')
        const startAnchor = line.getAttr('startAnchor')
        const endAnchor = line.getAttr('endAnchor')

        if (startObj && endObj && startAnchor && endAnchor) {
          currentConnections.push({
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
    }

    clones.forEach((clone) => {
      const componentType = clone.getAttr('componentType')
      const componentId = clone.getAttr('componentId')
      const componentName = clone.getAttr('componentName')

      const baseComponent = {
        id: componentId,
        name: componentName,
        x: clone.x(),
        y: clone.y(),
        width: clone.width(),
        height: clone.height()
      }

      if (componentType === 'entity') {
        updatedEntities.push({
          ...baseComponent,
          type: 'entity' as const,
          shape: 'rectangle' as const,
          attributes: [],
          primaryKey: clone.getAttr('componentPrimaryKey')
        })
      } else if (componentType === 'relationship') {
        // หา entities ที่เชื่อมต่อกับ relationship นี้
        const connectedEntityIds: string[] = []

        currentConnections.forEach((connection) => {
          let connectedEntityId: string | null = null

          if (connection.startObjectId === componentId) {
            const endClone = clones.find((c) => c.getAttr('componentId') === connection.endObjectId)
            if (endClone && endClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.endObjectId
            }
          } else if (connection.endObjectId === componentId) {
            const startClone = clones.find(
              (c) => c.getAttr('componentId') === connection.startObjectId
            )
            if (startClone && startClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.startObjectId
            }
          }

          if (connectedEntityId && !connectedEntityIds.includes(connectedEntityId)) {
            connectedEntityIds.push(connectedEntityId)
          }
        })

        updatedRelationships.push({
          ...baseComponent,
          type: 'relationship' as const,
          shape: 'diamond' as const,
          connectedEntities: connectedEntityIds,
          cardinality: clone.getAttr('componentCardinality')
        })
      } else if (componentType === 'attribute') {
        // หา parent entity ที่ attribute นี้เชื่อมต่อด้วย
        let parentEntityId: string | undefined = undefined

        currentConnections.forEach((connection) => {
          let connectedEntityId: string | null = null

          if (connection.startObjectId === componentId) {
            const endClone = clones.find((c) => c.getAttr('componentId') === connection.endObjectId)
            if (endClone && endClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.endObjectId
            }
          } else if (connection.endObjectId === componentId) {
            const startClone = clones.find(
              (c) => c.getAttr('componentId') === connection.startObjectId
            )
            if (startClone && startClone.getAttr('componentType') === 'entity') {
              connectedEntityId = connection.startObjectId
            }
          }

          if (connectedEntityId) {
            parentEntityId = connectedEntityId
          }
        })

        updatedAttributes.push({
          ...baseComponent,
          type: 'attribute' as const,
          shape: 'oval' as const,
          dataType: clone.getAttr('componentDataType') || 'String',
          isPrimaryKey: clone.getAttr('componentIsPrimaryKey') || false,
          isMultiValue: clone.getAttr('componentIsMultiValue') || false,
          isDerived: clone.getAttr('componentIsDerived') || false,
          parentEntityId: parentEntityId
        })
      }
    })

    // สร้าง SQL
    let sqlScript = `-- Generated SQL Script from ER Diagram\n-- Diagram: ${currentDiagram.name}\n-- Generated on: ${new Date().toLocaleString()}\n\n`

    // สร้าง CREATE TABLE สำหรับแต่ละ Entity
    updatedEntities.forEach((entity) => {
      sqlScript += `-- Table: ${entity.name}\n`
      sqlScript += `CREATE TABLE ${entity.name.toLowerCase().replace(/\s+/g, '_')} (\n`

      // หา attributes ที่เชื่อมต่อกับ entity นี้
      const entityAttributes = updatedAttributes.filter((attr) => attr.parentEntityId === entity.id)

      if (entityAttributes.length === 0) {
        // ถ้าไม่มี attributes ให้สร้าง id column พื้นฐาน
        sqlScript += `    id INT PRIMARY KEY AUTO_INCREMENT\n`
      } else {
        entityAttributes.forEach((attr, index) => {
          const columnName = attr.name.toLowerCase().replace(/\s+/g, '_')
          let dataType = 'VARCHAR(255)'

          // แปลง dataType
          switch (attr.dataType.toLowerCase()) {
            case 'int':
            case 'integer':
              dataType = 'INT'
              break
            case 'string':
            case 'varchar':
              dataType = 'VARCHAR(255)'
              break
            case 'text':
              dataType = 'TEXT'
              break
            case 'date':
              dataType = 'DATE'
              break
            case 'datetime':
              dataType = 'DATETIME'
              break
            case 'boolean':
            case 'bool':
              dataType = 'BOOLEAN'
              break
            case 'decimal':
            case 'float':
              dataType = 'DECIMAL(10,2)'
              break
            default:
              dataType = 'VARCHAR(255)'
          }

          sqlScript += `    ${columnName} ${dataType}`

          // เพิ่ม constraints
          if (attr.isPrimaryKey) {
            sqlScript += ' PRIMARY KEY'
          }

          if (!attr.isPrimaryKey) {
            sqlScript += ' NOT NULL'
          }

          // เพิ่มคอมม่าถ้าไม่ใช่ attribute สุดท้าย
          if (index < entityAttributes.length - 1) {
            sqlScript += ','
          }

          sqlScript += '\n'
        })
      }

      sqlScript += `);\n\n`
    })

    // สร้าง tables สำหรับ many-to-many relationships
    updatedRelationships.forEach((relationship) => {
      if (relationship.connectedEntities.length === 2) {
        const entity1 = updatedEntities.find((e) => e.id === relationship.connectedEntities[0])
        const entity2 = updatedEntities.find((e) => e.id === relationship.connectedEntities[1])

        if (entity1 && entity2) {
          const tableName = `${entity1.name.toLowerCase().replace(/\s+/g, '_')}_${entity2.name.toLowerCase().replace(/\s+/g, '_')}`

          sqlScript += `-- Relationship Table: ${relationship.name}\n`
          sqlScript += `CREATE TABLE ${tableName} (\n`
          sqlScript += `    ${entity1.name.toLowerCase().replace(/\s+/g, '_')}_id INT,\n`
          sqlScript += `    ${entity2.name.toLowerCase().replace(/\s+/g, '_')}_id INT,\n`
          sqlScript += `    PRIMARY KEY (${entity1.name.toLowerCase().replace(/\s+/g, '_')}_id, ${entity2.name.toLowerCase().replace(/\s+/g, '_')}_id),\n`
          sqlScript += `    FOREIGN KEY (${entity1.name.toLowerCase().replace(/\s+/g, '_')}_id) REFERENCES ${entity1.name.toLowerCase().replace(/\s+/g, '_')}(id),\n`
          sqlScript += `    FOREIGN KEY (${entity2.name.toLowerCase().replace(/\s+/g, '_')}_id) REFERENCES ${entity2.name.toLowerCase().replace(/\s+/g, '_')}(id)\n`
          sqlScript += `);\n\n`
        }
      }
    })

    // สร้างไฟล์ SQL และดาวน์โหลด
    const blob = new Blob([sqlScript], { type: 'text/sql' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${currentDiagram.name.toLowerCase().replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.sql`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)

    console.log('✅ SQL script generated and downloaded successfully!')
    console.log('📝 Generated SQL Preview:', sqlScript.substring(0, 500) + '...')
  }

  return (
    <div className="flex h-screen bg-gray-100">
      <ShapeSidebar
        diagrams={diagrams}
        selectedId={selectedDiagramId}
        onSelect={setSelectedDiagramId}
        selectedComponent={selectedComponent}
        onComponentUpdate={handleComponentUpdate}
        onShapeDrag={handleShapeDrag}
        onSave={saveToJSON}
        onLoad={loadFromJSON}
        onTransform={transformToSQL}
      />

      <div className="flex flex-1">
        <div className="flex-1">
          <div ref={containerRef} className="h-full w-full bg-white" />
        </div>
      </div>
      <PropertiesPanel
        selectedComponent={selectedComponent}
        onComponentUpdate={handleComponentUpdate}
      />
    </div>
  )
}
