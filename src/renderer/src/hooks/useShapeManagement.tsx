import { useState, useCallback, useRef } from 'react'
import Konva from 'konva'
import { ShapeStyler } from '../utils/ShapeStyler'
import {
  type DiagramComponent,
  type Entity,
  type Relationship,
  type Attribute,
  type Diagram,
  isEntity,
  isRelationship,
  isAttribute
} from '@shared/models/types'
import { ShapeFactory } from '@renderer/utils/ShapeFactory'

interface UseShapeManagementProps {
  layerRef: React.RefObject<Konva.Layer | null>
  anchorLayerRef: React.RefObject<Konva.Layer | null>
  trRef: React.RefObject<Konva.Transformer | null>
  selectedComponent: DiagramComponent | null
  setSelectedComponent: (component: DiagramComponent | null) => void
  scale: number
  onAnchorClick?: (shape: Konva.Group, anchorPos: { x: number; y: number }) => void
}

/**
 * Custom hook สำหรับการจัดการ shapes บน canvas
 */
export function useShapeManagement({
  layerRef,
  anchorLayerRef,
  trRef,
  selectedComponent,
  setSelectedComponent,
  scale,
  onAnchorClick
}: UseShapeManagementProps) {
  // ===== State =====
  const [shapes, setShapes] = useState<Konva.Group[]>([])

  // ===== Refs สำหรับ anchor management =====
  const anchorButtonsRef = useRef<Map<string, Konva.Circle[]>>(new Map())

  // ===== Shape Creation =====
  const createShape = useCallback(
    (
      shapeType: string,
      x: number,
      y: number,
      componentData?: DiagramComponent
    ): Konva.Group | null => {
      if (!layerRef.current || !anchorLayerRef.current) return null

      try {
        // สร้าง shape ใหม่
        const shapeGroup = ShapeFactory.createShape(shapeType, x, y, componentData)

        if (!shapeGroup) {
          console.error('Failed to create shape:', shapeType)
          return null
        }

        // เพิ่ม event handlers
        setupShapeEvents(shapeGroup)

        // เพิ่มเข้า layer และ state
        layerRef.current.add(shapeGroup)
        setShapes((prev) => [...prev, shapeGroup])

        // สร้าง anchor buttons
        createAnchorButtons(shapeGroup)

        layerRef.current.draw()
        anchorLayerRef.current.draw()

        console.log('Shape created:', shapeType, 'ID:', shapeGroup.getAttr('componentId'))
        return shapeGroup
      } catch (error) {
        console.error('Error creating shape:', error)
        return null
      }
    },
    []
  )

  // ===== Shape Events Setup =====
  const setupShapeEvents = useCallback(
    (shapeGroup: Konva.Group) => {
      // Click event - เลือก shape
      const handleShapeClick = (e: Konva.KonvaEventObject<MouseEvent>) => {
        e.cancelBubble = true

        // สร้าง DiagramComponent object จาก shape attributes
        const component = createComponentFromShape(shapeGroup)
        setSelectedComponent(component)

        // อัพเดต transformer
        if (trRef.current) {
          trRef.current.nodes([shapeGroup])
          layerRef.current?.draw()
        }

        // แสดง anchor buttons
        showAnchorButtons(shapeGroup)
      }

      // Drag events
      const handleDragMove = () => {
        updateAnchorPositions(shapeGroup)
        // Notify parent about shape movement for connection updates
        if (onAnchorClick) {
          const event = new CustomEvent('shapeDragMove', { detail: { shape: shapeGroup } })
          window.dispatchEvent(event)
        }
      }

      const handleDragEnd = () => {
        updateAnchorPositions(shapeGroup)

        // อัพเดต component position
        if (selectedComponent && selectedComponent.id === shapeGroup.getAttr('componentId')) {
          const updatedComponent = {
            ...selectedComponent,
            x: shapeGroup.x(),
            y: shapeGroup.y()
          }
          setSelectedComponent(updatedComponent)
        }
      }

      // Transform events
      const handleTransformEnd = () => {
        const shapeNode = shapeGroup.children[0] as Konva.Shape
        const textNode = shapeGroup.findOne<Konva.Text>('Text')

        if (!shapeNode || !textNode) return

        // อัพเดตขนาดของ shape ตาม transform
        ShapeFactory.updateShapeAfterTransform(shapeGroup, shapeNode, textNode)

        // อัพเดต component size
        if (selectedComponent && selectedComponent.id === shapeGroup.getAttr('componentId')) {
          const updatedComponent = {
            ...selectedComponent,
            width: shapeNode.width ? shapeNode.width() : shapeGroup.width(),
            height: shapeNode.height ? shapeNode.height() : shapeGroup.height()
          }
          setSelectedComponent(updatedComponent)
        }
      }

      // Mouse events สำหรับ anchor visibility
      const handleMouseEnter = () => {
        showAnchorButtons(shapeGroup)
      }

      const handleMouseLeave = () => {
        setTimeout(() => {
          hideAnchorButtons(shapeGroup)
        }, 100)
      }

      // เพิ่ม event listeners
      shapeGroup.on('click', handleShapeClick)
      shapeGroup.on('dragmove', handleDragMove)
      shapeGroup.on('dragend', handleDragEnd)
      shapeGroup.on('transformend', handleTransformEnd)
      shapeGroup.on('mouseenter', handleMouseEnter)
      shapeGroup.on('mouseleave', handleMouseLeave)
    },
    [selectedComponent, setSelectedComponent, trRef, layerRef]
  )

  // ===== Shape Update =====
  const updateShape = useCallback(
    (updatedComponent: DiagramComponent) => {
      const targetShape = shapes.find(
        (shape) => shape.getAttr('componentId') === updatedComponent.id
      )

      if (!targetShape || !layerRef.current) return

      try {
        // อัพเดต attributes ของ shape
        targetShape.setAttr('componentName', updatedComponent.name)

        // อัพเดตตามประเภท component
        if (isAttribute(updatedComponent)) {
          targetShape.setAttr('componentDataType', updatedComponent.dataType)
          targetShape.setAttr('componentIsPrimaryKey', updatedComponent.isPrimaryKey)
          targetShape.setAttr('componentIsMultiValue', updatedComponent.isMultiValue)
          targetShape.setAttr('componentIsDerived', updatedComponent.isDerived)
        } else if (isRelationship(updatedComponent)) {
          targetShape.setAttr('componentCardinality', updatedComponent.cardinality)
        } else if (isEntity(updatedComponent)) {
          targetShape.setAttr('componentPrimaryKeys', updatedComponent.primaryKeys)
        }

        // อัพเดต text
        const textNode = targetShape.findOne('Text')
        if (textNode) {
          textNode.text(updatedComponent.name)
        }

        // อัพเดต styling
        ShapeStyler.updateShapeStyle(targetShape, updatedComponent)

        layerRef.current.draw()

        console.log('Shape updated:', updatedComponent.name)
      } catch (error) {
        console.error('Error updating shape:', error)
      }
    },
    [shapes, layerRef]
  )

  // ===== Shape Deletion =====
  const deleteShape = useCallback(
    (componentId: string) => {
      const targetShape = shapes.find((shape) => shape.getAttr('componentId') === componentId)

      if (!targetShape) return

      try {
        // ลบ anchor buttons
        const anchors = anchorButtonsRef.current.get(componentId)
        if (anchors) {
          anchors.forEach((anchor) => anchor.destroy())
          anchorButtonsRef.current.delete(componentId)
        }

        // ลบจาก state และ layer
        setShapes((prev) => prev.filter((shape) => shape !== targetShape))
        targetShape.destroy()

        // Clear selection
        if (selectedComponent && selectedComponent.id === componentId) {
          setSelectedComponent(null)
          if (trRef.current) {
            trRef.current.nodes([])
          }
        }

        layerRef.current?.draw()
        anchorLayerRef.current?.draw()

        console.log('Shape deleted:', componentId)
      } catch (error) {
        console.error('Error deleting shape:', error)
      }
    },
    [shapes, selectedComponent, setSelectedComponent, trRef, layerRef, anchorLayerRef]
  )

  // ===== Canvas Operations =====
  const clearCanvas = useCallback(() => {
    if (!layerRef.current || !anchorLayerRef.current) return

    // ลบ shapes ทั้งหมด
    shapes.forEach((shape) => shape.destroy())
    setShapes([])

    // ลบ anchors ทั้งหมด
    anchorButtonsRef.current.clear()

    // ล้าง layers
    layerRef.current.destroyChildren()
    anchorLayerRef.current.destroyChildren()

    // สร้าง transformer ใหม่
    if (trRef.current && layerRef.current) {
      const newTransformer = new Konva.Transformer({ ignoreStroke: true })
      layerRef.current.add(newTransformer)
      trRef.current = newTransformer
    }

    // Clear selection
    setSelectedComponent(null)

    layerRef.current.draw()
    anchorLayerRef.current.draw()

    console.log('Canvas cleared')
  }, [shapes, layerRef, anchorLayerRef, trRef, setSelectedComponent])

  const loadShapesToCanvas = useCallback(
    (diagram: Diagram) => {
      if (!diagram) return

      clearCanvas()

      const newShapes: Konva.Group[] = []

      try {
        // Load entities
        diagram.entities.forEach((entity) => {
          const shapeGroup = createShape('rectangle', entity.x, entity.y, entity)
          if (shapeGroup) newShapes.push(shapeGroup)
        })

        // Load relationships
        diagram.relationships.forEach((relationship) => {
          const shapeGroup = createShape('diamond', relationship.x, relationship.y, relationship)
          if (shapeGroup) newShapes.push(shapeGroup)
        })

        // Load attributes
        diagram.attributes.forEach((attribute) => {
          const shapeGroup = createShape('oval', attribute.x, attribute.y, attribute)
          if (shapeGroup) newShapes.push(shapeGroup)
        })

        console.log('Loaded shapes to canvas:', newShapes.length)
      } catch (error) {
        console.error('Error loading shapes to canvas:', error)
      }
    },
    [createShape, clearCanvas]
  )

  // ===== Utility Functions =====
  const createComponentFromShape = (shapeGroup: Konva.Group): DiagramComponent => {
    const componentType = shapeGroup.getAttr('componentType')
    const componentId = shapeGroup.getAttr('componentId')
    const componentName = shapeGroup.getAttr('componentName')

    const baseComponent = {
      id: componentId,
      name: componentName,
      x: shapeGroup.x(),
      y: shapeGroup.y(),
      width: shapeGroup.width(),
      height: shapeGroup.height()
    }

    if (componentType === 'entity') {
      return {
        ...baseComponent,
        type: 'entity' as const,
        shape: 'rectangle' as const,
        attributes: [],
        primaryKeys: shapeGroup.getAttr('componentPrimaryKeys') || []
      } as Entity
    } else if (componentType === 'relationship') {
      return {
        ...baseComponent,
        type: 'relationship' as const,
        shape: 'diamond' as const,
        connectedEntities: [],
        cardinality: shapeGroup.getAttr('componentCardinality') || ''
      } as Relationship
    } else {
      return {
        ...baseComponent,
        type: 'attribute' as const,
        shape: 'oval' as const,
        dataType: shapeGroup.getAttr('componentDataType') || 'VARCHAR',
        isPrimaryKey: shapeGroup.getAttr('componentIsPrimaryKey') || false,
        isMultiValue: shapeGroup.getAttr('componentIsMultiValue') || false,
        isDerived: shapeGroup.getAttr('componentIsDerived') || false,
        parentEntityId: undefined
      } as Attribute
    }
  }

  // ===== Anchor Button Management =====
  const createAnchorButtons = useCallback(
    (cloneGroup: Konva.Group): void => {
      if (!anchorLayerRef.current) return

      const anchorLayer = anchorLayerRef.current
      const anchors: Konva.Circle[] = []
      const componentId = cloneGroup.getAttr('componentId')

      const positions = [
        { name: 'top', x: 0, y: -1 },
        { name: 'bottom', x: 0, y: 1 },
        { name: 'left', x: -1, y: 0 },
        { name: 'right', x: 1, y: 0 }
      ]

      positions.forEach((pos) => {
        const anchor = new Konva.Circle({
          x: 0,
          y: 0,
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

          const anchorPos = anchor.getAbsolutePosition()
          if (onAnchorClick) {
            onAnchorClick(cloneGroup, { x: anchorPos.x, y: anchorPos.y })
          }
        })

        anchors.push(anchor)
        anchorLayer.add(anchor)
      })

      anchorButtonsRef.current.set(componentId, anchors)
      updateAnchorPositions(cloneGroup)
    },
    [anchorLayerRef]
  )

  const updateAnchorPositions = useCallback(
    (group: Konva.Group) => {
      const stage = group.getStage()
      if (!stage) return

      // คำนวณตำแหน่งจริงของ group โดยใช้ absolute position
      const groupPos = group.getAbsolutePosition()
      const box = group.getClientRect()

      // คำนวณจุดศูนย์กลางและขอบโดยใช้ absolute position
      const centerX = groupPos.x + box.width / 2
      const centerY = groupPos.y + box.height / 2

      // กำหนดตำแหน่ง anchor โดยใช้ absolute position
      const anchorPositions = [
        { name: 'top', x: centerX, y: groupPos.y },
        { name: 'right', x: groupPos.x + box.width, y: centerY },
        { name: 'bottom', x: centerX, y: groupPos.y + box.height },
        { name: 'left', x: groupPos.x, y: centerY }
      ]

      const anchors = anchorButtonsRef.current.get(group.id())
      if (!anchors) return

      // อัพเดตตำแหน่งและขนาดของ anchor
      anchors.forEach((anchor, index) => {
        const pos = anchorPositions[index]
        anchor.setAbsolutePosition({
          x: pos.x,
          y: pos.y
        })
        // ปรับขนาด anchor ให้คงที่ไม่ว่า stage จะ scale เท่าไหร่
        anchor.scale({
          x: 1 / stage.scaleX(),
          y: 1 / stage.scaleY()
        })
      })

      if (anchorLayerRef.current) {
        anchorLayerRef.current.batchDraw()
      }
    },
    [scale, anchorLayerRef]
  ) // เพิ่ม scale เป็น dependency

  // const updateAnchorPositions = useCallback(
  //   (shapeGroup: Konva.Group): void => {
  //     const componentId = shapeGroup.getAttr('componentId')
  //     const anchors = anchorButtonsRef.current.get(componentId)

  //     if (!anchors) return

  //     const box = shapeGroup.getClientRect()
  //     const centerX = box.x + box.width / 2
  //     const centerY = box.y + box.height / 2

  //     const positions = [
  //       { x: centerX, y: box.y }, // top
  //       { x: centerX, y: box.y + box.height }, // bottom
  //       { x: box.x, y: centerY }, // left
  //       { x: box.x + box.width, y: centerY } // right
  //     ]

  //     anchors.forEach((anchor, index) => {
  //       if (positions[index]) {
  //         anchor.position(positions[index])
  //       }
  //     })

  //     anchorLayerRef.current?.draw()
  //   },
  //   [anchorLayerRef]
  // )

  const showAnchorButtons = useCallback(
    (shapeGroup: Konva.Group) => {
      const componentId = shapeGroup.getAttr('componentId')
      const anchors = anchorButtonsRef.current.get(componentId)

      if (!anchors) return

      anchors.forEach((anchor) => anchor.visible(true))
      updateAnchorPositions(shapeGroup)
    },
    [updateAnchorPositions]
  )

  const hideAnchorButtons = useCallback(
    (shapeGroup: Konva.Group) => {
      const componentId = shapeGroup.getAttr('componentId')
      const anchors = anchorButtonsRef.current.get(componentId)

      if (!anchors) return

      anchors.forEach((anchor) => anchor.visible(false))
      anchorLayerRef.current?.draw()
    },
    [anchorLayerRef]
  )

  const hideAllAnchors = useCallback(() => {
    shapes.forEach((shape) => {
      hideAnchorButtons(shape)
    })
  }, [shapes, hideAnchorButtons])

  // ===== Temp Shape for Drag Preview =====
  const createTempShape = useCallback((shapeType: string): Konva.Group => {
    return ShapeFactory.createTempShape(shapeType)
  }, [])

  // ===== Return Hook Interface =====
  return {
    shapes,
    createShape,
    updateShape,
    deleteShape,
    clearCanvas,
    loadShapesToCanvas,
    createComponentFromShape,
    hideAllAnchors,
    createTempShape,
    showAnchorButtons,
    hideAnchorButtons,
    updateAnchorPositions
  }
}
