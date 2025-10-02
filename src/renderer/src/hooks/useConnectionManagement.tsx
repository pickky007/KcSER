import { useState, useCallback, useRef } from 'react'
import Konva from 'konva'
import { type Connection } from '@shared/models/types'

interface UseConnectionManagementProps {
  layerRef: React.RefObject<Konva.Layer | null>
  shapes: Konva.Group[]
  anchorLayerRef: React.RefObject<Konva.Layer | null>
}

interface ConnectionInProgress {
  line: Konva.Line
  startShape: Konva.Group
  startAnchor: { x: number; y: number; name: string }
}

/**
 * Custom hook สำหรับการจัดการการเชื่อมต่อระหว่าง shapes
 * รับผิดชอบ: การสร้าง, แก้ไข, ลบเส้นเชื่อมต่อ
 */
export function useConnectionManagement({
  layerRef,
  shapes,
  anchorLayerRef
}: UseConnectionManagementProps) {
  // ===== State =====
  const [connections, setConnections] = useState<Connection[]>([])
  const [isDrawingLine, setIsDrawingLine] = useState(false)
  const [currentLine, setCurrentLine] = useState<Konva.Line | null>(null)
  const [startObject, setStartObject] = useState<Konva.Group | null>(null)
  const [startAnchorPosition, setStartAnchorPosition] = useState<{ x: number; y: number } | null>(
    null
  )

  // ===== Refs สำหรับ sync กับ useEffect =====
  const isDrawingLineRef = useRef(false)
  const currentLineRef = useRef<Konva.Line | null>(null)
  const startObjectRef = useRef<Konva.Group | null>(null)
  const startAnchorPositionRef = useRef<{ x: number; y: number } | null>(null)

  // ===== Helper Functions =====
  const getGroupCenter = useCallback((group: Konva.Group) => {
    const box = group.getClientRect()
    return {
      x: box.x + box.width / 2,
      y: box.y + box.height / 2
    }
  }, [])

  const findClosestShape = useCallback(
    (x: number, y: number, excludeShape: Konva.Group | null = null): Konva.Group | null => {
      let closestShape: Konva.Group | null = null
      let minDistance = Infinity
      const threshold = 150

      shapes.forEach((shape) => {
        if (shape === excludeShape) return

        const center = getGroupCenter(shape)
        const distance = Math.sqrt(Math.pow(x - center.x, 2) + Math.pow(y - center.y, 2))

        if (distance < threshold && distance < minDistance) {
          minDistance = distance
          closestShape = shape
        }
      })

      return closestShape
    },
    [shapes, getGroupCenter]
  )

  const getClosestAnchor = useCallback(
    (targetGroup: Konva.Group, mouseX: number, mouseY: number) => {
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
    },
    [getGroupCenter]
  )

  // ===== Connection Creation =====
  const startConnection = useCallback(
    (sourceShape: Konva.Group, anchorPosition: { x: number; y: number }) => {
      if (!layerRef.current || isDrawingLineRef.current) return

      console.log('Starting connection from:', sourceShape.getAttr('componentName'))

      // ปิด draggable ของ shapes ชั่วคราว
      sourceShape.draggable(false)

      // อัพเดตทั้ง state และ ref
      setIsDrawingLine(true)
      isDrawingLineRef.current = true
      setStartObject(sourceShape)
      startObjectRef.current = sourceShape
      setStartAnchorPosition(anchorPosition)
      startAnchorPositionRef.current = anchorPosition

      // สร้างเส้นชั่วคราว
      const line = new Konva.Line({
        points: [anchorPosition.x, anchorPosition.y, anchorPosition.x, anchorPosition.y],
        stroke: 'red',
        strokeWidth: 3,
        lineCap: 'round',
        name: 'connection-line'
      })

      // เพิ่ม event handlers สำหรับเส้นเชื่อมต่อ
      line.on('click', (e) => {
        e.cancelBubble = true
        if (!isDrawingLineRef.current) {
          console.log('Connection line clicked')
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

      layerRef.current.add(line)
      setCurrentLine(line)
      currentLineRef.current = line
      layerRef.current.draw()

      console.log('Line created and added to layer')
    },
    [layerRef]
  )

  const updateConnectionPreview = useCallback(
    (mouseX: number, mouseY: number) => {
      if (!isDrawingLineRef.current || !currentLineRef.current || !startAnchorPositionRef.current)
        return

      const targetShape = findClosestShape(mouseX, mouseY, startObjectRef.current)

      let endX = mouseX
      let endY = mouseY

      if (targetShape) {
        const closestAnchor = getClosestAnchor(targetShape, mouseX, mouseY)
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

      layerRef.current?.draw()
    },
    [layerRef, findClosestShape, getClosestAnchor]
  )

  const finishConnection = useCallback(
    (mouseX: number, mouseY: number) => {
      if (
        !isDrawingLineRef.current ||
        !currentLineRef.current ||
        !startAnchorPositionRef.current ||
        !layerRef.current
      )
        return

      const targetShape = findClosestShape(mouseX, mouseY, startObjectRef.current)

      if (targetShape && startObjectRef.current) {
        const closestAnchor = getClosestAnchor(targetShape, mouseX, mouseY)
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
        currentLineRef.current.setAttr('endObject', targetShape)
        currentLineRef.current.setAttr('startAnchor', startAnchor)
        currentLineRef.current.setAttr('endAnchor', closestAnchor)

        // สร้าง Connection object
        const newConnection: Connection = {
          id: `connection-${Date.now()}-${Math.random()}`,
          startObjectId: startObjectRef.current.getAttr('componentId'),
          endObjectId: targetShape.getAttr('componentId'),
          startAnchor: startAnchor,
          endAnchor: closestAnchor,
          points: currentLineRef.current.points(),
          stroke: 'black'
        }

        setConnections((prev) => [...prev, newConnection])
        console.log('Connection created successfully')
      } else {
        // ปล่อยเมาส์ตรงไหนก็ให้เส้นหยุดอยู่ตรงนั้นเลย ไม่ลบเส้น (ตามไฟล์เดิม)
        currentLineRef.current.points([
          startAnchorPositionRef.current.x,
          startAnchorPositionRef.current.y,
          mouseX,
          mouseY
        ])
        currentLineRef.current.stroke('gray')
        currentLineRef.current.strokeWidth(2)
      }

      layerRef.current.draw()
      resetConnectionState()
    },
    [layerRef, findClosestShape, getClosestAnchor]
  )

  const cancelConnection = useCallback(() => {
    if (!currentLineRef.current) return

    console.log('Canceling connection')
    currentLineRef.current.destroy()
    resetConnectionState()
    layerRef.current?.draw()
  }, [layerRef])

  const resetConnectionState = useCallback(() => {
    setIsDrawingLine(false)
    setCurrentLine(null)
    setStartObject(null)
    setStartAnchorPosition(null)

    isDrawingLineRef.current = false
    currentLineRef.current = null
    startObjectRef.current = null
    startAnchorPositionRef.current = null

    // เปิด draggable กลับสำหรับทุก shape
    shapes.forEach((shape) => shape.draggable(true))
  }, [shapes])

  // ===== Connection Management =====
  const deleteConnection = useCallback(
    (line: Konva.Line) => {
      const startObjectId = line.getAttr('startObject')?.getAttr('componentId')
      const endObjectId = line.getAttr('endObject')?.getAttr('componentId')

      if (startObjectId && endObjectId) {
        setConnections((prev) =>
          prev.filter(
            (conn) => !(conn.startObjectId === startObjectId && conn.endObjectId === endObjectId)
          )
        )
      }

      line.destroy()
      layerRef.current?.draw()
      console.log('Connection deleted')
    },
    [layerRef]
  )

  const updateConnections = useCallback(
    (movedShape: Konva.Group) => {
      if (!layerRef.current) return

      const lines = layerRef.current
        .find('Line')
        .filter((line) => line.name() === 'connection-line') as Konva.Line[]

      lines.forEach((line) => {
        const startObj = line.getAttr('startObject')
        const endObj = line.getAttr('endObject')

        if (startObj === movedShape || endObj === movedShape) {
          const startAnchor = line.getAttr('startAnchor')
          const endAnchor = line.getAttr('endAnchor')

          if (!startAnchor || !endAnchor) {
            const startCenter = getGroupCenter(startObj)
            const endCenter = getGroupCenter(endObj)
            line.points([startCenter.x, startCenter.y, endCenter.x, endCenter.y])
          } else {
            if (startObj === movedShape) {
              const newStartAnchor = getClosestAnchor(startObj, endAnchor.x, endAnchor.y)
              line.points([newStartAnchor.x, newStartAnchor.y, endAnchor.x, endAnchor.y])
              line.setAttr('startAnchor', newStartAnchor)
            }

            if (endObj === movedShape) {
              const newEndAnchor = getClosestAnchor(endObj, startAnchor.x, startAnchor.y)
              line.points([startAnchor.x, startAnchor.y, newEndAnchor.x, newEndAnchor.y])
              line.setAttr('endAnchor', newEndAnchor)
            }
          }
        }
      })

      layerRef.current.draw()
    },
    [layerRef, getGroupCenter, getClosestAnchor]
  )

  const loadConnectionsToCanvas = useCallback(
    (savedConnections: Connection[]) => {
      if (!layerRef.current || !savedConnections.length) return

      console.log('Loading connections to canvas:', savedConnections.length)

      // ล้างเส้นเชื่อมต่อเดิม
      const existingLines = layerRef.current
        .find('Line')
        .filter((line) => line.name() === 'connection-line')
      existingLines.forEach((line) => line.destroy())

      savedConnections.forEach((connection) => {
        const startShape = shapes.find(
          (shape) => shape.getAttr('componentId') === connection.startObjectId
        )
        const endShape = shapes.find(
          (shape) => shape.getAttr('componentId') === connection.endObjectId
        )

        if (startShape && endShape) {
          const line = new Konva.Line({
            points: connection.points,
            stroke: connection.stroke,
            strokeWidth: 2,
            lineCap: 'round',
            name: 'connection-line'
          })

          line.setAttrs({
            startObject: startShape,
            endObject: endShape,
            startAnchor: connection.startAnchor,
            endAnchor: connection.endAnchor
          })

          // เพิ่ม event handlers สำหรับ line
          line.on('click', (e) => {
            e.cancelBubble = true
            if (!isDrawingLineRef.current) {
              console.log('Loaded connection line clicked')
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

      setConnections(savedConnections)
      layerRef.current.draw()
    },
    [layerRef, shapes]
  )

  // ===== Sync state กับ refs =====
  const syncStateWithRefs = useCallback(() => {
    isDrawingLineRef.current = isDrawingLine
    currentLineRef.current = currentLine
    startObjectRef.current = startObject
    startAnchorPositionRef.current = startAnchorPosition
  }, [isDrawingLine, currentLine, startObject, startAnchorPosition])

  return {
    connections,
    isDrawingLine,
    currentLine,
    startObject,
    startAnchorPosition,
    isDrawingLineRef,
    currentLineRef,
    startObjectRef,
    startAnchorPositionRef,
    startConnection,
    finishConnection,
    updateConnectionPreview,
    cancelConnection,
    deleteConnection,
    updateConnections,
    loadConnectionsToCanvas,
    syncStateWithRefs,
    // Helper functions ที่อาจต้องใช้ในที่อื่น
    findClosestShape,
    getClosestAnchor,
    getGroupCenter
  }
}
