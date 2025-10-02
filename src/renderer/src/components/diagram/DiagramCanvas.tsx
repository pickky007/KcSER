import React, { useState, useRef, useCallback, useEffect } from 'react'
import Konva from 'konva'
import { AnchorPosition, ConnectionLine, RectangleShape, Shape } from '@shared/models/diagram'

interface DiagramCanvasProps {
  shapes: Shape[]
  connections: ConnectionLine[]
  selectedShapeId: string | null
  onShapeSelect: (shapeId: string | null) => void
  onShapeUpdate: (shape: Shape) => void
  onConnectionAdd: (connection: ConnectionLine) => void
  onShapeAdd: (shape: Shape) => void
}

export const DiagramCanvas: React.FC<DiagramCanvasProps> = ({
  shapes,
  connections,
  selectedShapeId,
  onShapeSelect,
  onShapeUpdate,
  onConnectionAdd,
  onShapeAdd
}) => {
  const containerRef = useRef<HTMLDivElement>(null)
  const stageRef = useRef<Konva.Stage | null>(null)
  const layerRef = useRef<Konva.Layer | null>(null)
  const [isDrawingLine, setIsDrawingLine] = useState(false)
  const [currentLine, setCurrentLine] = useState<Konva.Line | null>(null)
  const [startAnchor, setStartAnchor] = useState<{
    shapeId: string
    anchor: AnchorPosition
  } | null>(null)

  // Initialize Konva stage
  useEffect(() => {
    if (!containerRef.current) return

    const stage = new Konva.Stage({
      container: containerRef.current,
      width: 800,
      height: 600
    })

    stageRef.current = stage

    const layer = new Konva.Layer()
    layerRef.current = layer
    stage.add(layer)

    // Add grid
    const gridSize = 20
    for (let i = 0; i <= 800; i += gridSize) {
      const line = new Konva.Line({
        points: [i, 0, i, 600],
        stroke: '#f0f0f0',
        strokeWidth: 1
      })
      layer.add(line)
    }

    for (let i = 0; i <= 600; i += gridSize) {
      const line = new Konva.Line({
        points: [0, i, 800, i],
        stroke: '#f0f0f0',
        strokeWidth: 1
      })
      layer.add(line)
    }

    // Handle stage click
    stage.on('click', (e) => {
      const clickedOnEmpty = e.target === stage
      if (clickedOnEmpty) {
        onShapeSelect(null)
      }
    })

    return () => {
      stage.destroy()
    }
  }, [onShapeSelect])

  // Get anchor positions for a shape
  const getAnchorPositions = useCallback((shape: Shape): AnchorPosition[] => {
    const centerX = shape.position.x + shape.size.width / 2
    const centerY = shape.position.y + shape.size.height / 2

    return [
      { name: 'top', x: centerX, y: shape.position.y },
      { name: 'right', x: shape.position.x + shape.size.width, y: centerY },
      { name: 'bottom', x: centerX, y: shape.position.y + shape.size.height },
      { name: 'left', x: shape.position.x, y: centerY }
    ]
  }, [])

  // Create shape group with anchors
  const createShapeGroup = useCallback(
    (shape: Shape) => {
      const group = new Konva.Group({
        x: shape.position.x,
        y: shape.position.y,
        draggable: true
      })

      let shapeNode: Konva.Shape

      switch (shape.type) {
        case 'rectangle':
          shapeNode = new Konva.Rect({
            width: shape.size.width,
            height: shape.size.height,
            fill: shape.fill,
            stroke: selectedShapeId === shape.id ? '#0066cc' : shape.stroke,
            strokeWidth: selectedShapeId === shape.id ? 3 : shape.strokeWidth,
            cornerRadius: (shape as RectangleShape).cornerRadius || 0
          })
          break
        case 'oval':
          shapeNode = new Konva.Ellipse({
            x: shape.size.width / 2,
            y: shape.size.height / 2,
            radiusX: shape.size.width / 2,
            radiusY: shape.size.height / 2,
            fill: shape.fill,
            stroke: selectedShapeId === shape.id ? '#0066cc' : shape.stroke,
            strokeWidth: selectedShapeId === shape.id ? 3 : shape.strokeWidth
          })
          break
        case 'diamond': {
          const centerX = shape.size.width / 2
          const centerY = shape.size.height / 2
          shapeNode = new Konva.Line({
            points: [centerX, 0, shape.size.width, centerY, centerX, shape.size.height, 0, centerY],
            closed: true,
            fill: shape.fill,
            stroke: selectedShapeId === shape.id ? '#0066cc' : shape.stroke,
            strokeWidth: selectedShapeId === shape.id ? 3 : shape.strokeWidth
          })
          break
        }
      }

      group.add(shapeNode)

      // Add text
      const text = new Konva.Text({
        x: 0,
        y: shape.size.height / 2 - 10,
        width: shape.size.width,
        text: shape.text,
        fontSize: 14,
        fontFamily: 'Arial',
        fill: '#000',
        align: 'center',
        verticalAlign: 'middle'
      })
      group.add(text)

      // Add anchors when selected
      if (selectedShapeId === shape.id) {
        const anchors = getAnchorPositions({ ...shape, position: { x: 0, y: 0 } })
        anchors.forEach((anchor) => {
          const anchorNode = new Konva.Circle({
            x: anchor.x,
            y: anchor.y,
            radius: 5,
            fill: '#0066cc',
            stroke: '#fff',
            strokeWidth: 2
          })

          anchorNode.on('click', (e) => {
            e.cancelBubble = true
            if (!isDrawingLine) {
              setIsDrawingLine(true)
              setStartAnchor({
                shapeId: shape.id,
                anchor: {
                  ...anchor,
                  x: shape.position.x + anchor.x,
                  y: shape.position.y + anchor.y
                }
              })

              const line = new Konva.Line({
                points: [
                  shape.position.x + anchor.x,
                  shape.position.y + anchor.y,
                  shape.position.x + anchor.x,
                  shape.position.y + anchor.y
                ],
                stroke: '#ff0000',
                strokeWidth: 2
              })

              setCurrentLine(line)
              layerRef.current?.add(line)
            }
          })

          group.add(anchorNode)
        })
      }

      // Handle shape selection
      group.on('click', (e) => {
        e.cancelBubble = true
        onShapeSelect(shape.id)
      })

      // Handle dragging
      group.on('dragmove', () => {
        const newPosition = {
          x: group.x(),
          y: group.y()
        }
        onShapeUpdate({ ...shape, position: newPosition })
      })

      // Handle double click for text editing
      group.on('dblclick', () => {
        const textarea = document.createElement('textarea')
        document.body.appendChild(textarea)

        const stageBox = containerRef.current?.getBoundingClientRect()
        if (stageBox) {
          textarea.value = shape.text
          textarea.style.position = 'absolute'
          textarea.style.left = stageBox.left + shape.position.x + 'px'
          textarea.style.top = stageBox.top + shape.position.y + 'px'
          textarea.style.width = shape.size.width + 'px'
          textarea.style.height = shape.size.height + 'px'
          textarea.style.fontSize = '14px'
          textarea.style.fontFamily = 'Arial'
          textarea.style.border = '2px solid #0066cc'
          textarea.style.padding = '5px'
          textarea.style.textAlign = 'center'
          textarea.style.resize = 'none'
          textarea.style.outline = 'none'
          textarea.style.backgroundColor = 'white'
          textarea.style.zIndex = '1000'

          textarea.focus()
          textarea.select()

          const removeTextarea = () => {
            if (textarea.parentNode) {
              textarea.parentNode.removeChild(textarea)
            }
          }

          const handleSave = () => {
            onShapeUpdate({ ...shape, text: textarea.value })
            removeTextarea()
          }

          textarea.addEventListener('blur', handleSave)
          textarea.addEventListener('keydown', (e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              handleSave()
            }
            if (e.key === 'Escape') {
              removeTextarea()
            }
          })
        }
      })

      return group
    },
    [selectedShapeId, onShapeSelect, onShapeUpdate, getAnchorPositions, isDrawingLine]
  )

  // Update canvas when shapes change
  useEffect(() => {
    if (!layerRef.current) return

    const layer = layerRef.current

    // Remove all shape groups (keep grid and connections)
    const children = layer.children.toArray()
    children.forEach((child) => {
      if (child.getClassName() === 'Group' && child.name() !== 'connection') {
        child.destroy()
      }
    })

    // Add updated shapes
    shapes.forEach((shape) => {
      const group = createShapeGroup(shape)
      layer.add(group)
    })

    layer.draw()
  }, [shapes, selectedShapeId, createShapeGroup])

  useEffect(() => {
    if (!layerRef.current) return

    const layer = layerRef.current

    // Remove existing connections
    const connections = layer.find('.connection')
    connections.forEach((conn) => conn.destroy())

    // Add updated connections
    connections.forEach((connection) => {
      const line = new Konva.Line({
        points: connection.points,
        stroke: connection.stroke,
        strokeWidth: connection.strokeWidth,
        name: 'connection'
      })

      // Add arrow
      const angle = Math.atan2(
        connection.points[3] - connection.points[1],
        connection.points[2] - connection.points[0]
      )
      const arrowLength = 10
      const arrowAngle = Math.PI / 6

      const arrow = new Konva.Line({
        points: [
          connection.points[2],
          connection.points[3],
          connection.points[2] - arrowLength * Math.cos(angle - arrowAngle),
          connection.points[3] - arrowLength * Math.sin(angle - arrowAngle),
          connection.points[2],
          connection.points[3],
          connection.points[2] - arrowLength * Math.cos(angle + arrowAngle),
          connection.points[3] - arrowLength * Math.sin(angle + arrowAngle)
        ],
        stroke: connection.stroke,
        strokeWidth: connection.strokeWidth,
        name: 'connection'
      })

      layer.add(line)
      layer.add(arrow)
    })

    layer.draw()
  }, [connections])

  // Handle mouse move for line drawing
  useEffect(() => {
    if (!stageRef.current || !isDrawingLine || !currentLine) return

    const stage = stageRef.current

    const handleMouseMove = () => {
      const pos = stage.getPointerPosition()
      if (pos && startAnchor) {
        currentLine.points([startAnchor.anchor.x, startAnchor.anchor.y, pos.x, pos.y])
        layerRef.current?.draw()
      }
    }

    const handleMouseUp = () => {
      const pos = stage.getPointerPosition()
      if (pos && startAnchor) {
        // Find target shape
        const targetShape = shapes.find(
          (shape) =>
            pos.x >= shape.position.x &&
            pos.x <= shape.position.x + shape.size.width &&
            pos.y >= shape.position.y &&
            pos.y <= shape.position.y + shape.size.height &&
            shape.id !== startAnchor.shapeId
        )

        if (targetShape) {
          const anchors = getAnchorPositions(targetShape)
          const closestAnchor = anchors.reduce((closest, anchor) => {
            const distance = Math.sqrt(
              Math.pow(pos.x - (targetShape.position.x + anchor.x), 2) +
                Math.pow(pos.y - (targetShape.position.y + anchor.y), 2)
            )
            const closestDistance = Math.sqrt(
              Math.pow(pos.x - (targetShape.position.x + closest.x), 2) +
                Math.pow(pos.y - (targetShape.position.y + closest.y), 2)
            )
            return distance < closestDistance ? anchor : closest
          })

          const finalConnection: ConnectionLine = {
            id: `connection-${Date.now()}`,
            startObjectId: startAnchor.shapeId,
            endObjectId: targetShape.id,
            startAnchor: startAnchor.anchor,
            endAnchor: {
              ...closestAnchor,
              x: targetShape.position.x + closestAnchor.x,
              y: targetShape.position.y + closestAnchor.y
            },
            points: [
              startAnchor.anchor.x,
              startAnchor.anchor.y,
              targetShape.position.x + closestAnchor.x,
              targetShape.position.y + closestAnchor.y
            ],
            stroke: '#0066cc',
            strokeWidth: 2
          }

          onConnectionAdd(finalConnection)
        }
      }

      // Cleanup
      if (currentLine) {
        currentLine.destroy()
        layerRef.current?.draw()
      }
      setIsDrawingLine(false)
      setCurrentLine(null)
      setStartAnchor(null)
    }

    stage.on('mousemove', handleMouseMove)
    stage.on('mouseup', handleMouseUp)

    return () => {
      stage.off('mousemove', handleMouseMove)
      stage.off('mouseup', handleMouseUp)
    }
  }, [isDrawingLine, currentLine, startAnchor, shapes, getAnchorPositions, onConnectionAdd])

  return (
    <div className="relative flex-1 overflow-hidden bg-white">
      <div
        ref={containerRef}
        className="border border-gray-300"
        style={{ width: 800, height: 600 }}
      />
    </div>
  )
}
