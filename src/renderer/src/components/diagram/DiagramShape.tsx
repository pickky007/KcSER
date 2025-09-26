// components/DiagramShape.tsx
import React, { useRef } from 'react'
import { Group, Rect, Ellipse, Line, Text, Circle } from 'react-konva'
import { KonvaEventObject } from 'konva/lib/Node'
import { Shape, AnchorPosition } from '../types/diagram-types'

interface DiagramShapeProps {
  shape: Shape
  isSelected: boolean
  isConnecting: boolean
  onSelect: (shape: Shape) => void
  onUpdate: (shape: Shape) => void
  onAnchorClick: (shapeId: string, anchor: AnchorPosition) => void
  onTextEdit: (shapeId: string, text: string) => void
}

const DiagramShape: React.FC<DiagramShapeProps> = ({
  shape,
  isSelected,
  isConnecting,
  onSelect,
  onUpdate,
  onAnchorClick,
  onTextEdit
}) => {
  const groupRef = useRef<any>(null)
  const textRef = useRef<any>(null)

  const getCenter = () => ({
    x: shape.position.x + shape.size.width / 2,
    y: shape.position.y + shape.size.height / 2
  })

  const getAnchors = (): AnchorPosition[] => {
    const center = getCenter()
    const halfWidth = shape.size.width / 2
    const halfHeight = shape.size.height / 2

    return [
      { name: 'top', x: center.x, y: center.y - halfHeight },
      { name: 'bottom', x: center.x, y: center.y + halfHeight },
      { name: 'left', x: center.x - halfWidth, y: center.y },
      { name: 'right', x: center.x + halfWidth, y: center.y }
    ]
  }

  const handleDragMove = (e: KonvaEventObject<DragEvent>) => {
    const node = e.target
    const newPosition = {
      x: node.x(),
      y: node.y()
    }

    onUpdate({
      ...shape,
      position: newPosition
    })
  }

  const handleClick = (e: KonvaEventObject<MouseEvent>) => {
    e.cancelBubble = true
    onSelect(shape)
  }

  const handleTextDblClick = () => {
    const textNode = textRef.current
    if (!textNode) return

    const stageBox = textNode.getStage().container().getBoundingClientRect()
    const areaPosition = {
      x: stageBox.left + textNode.getAbsolutePosition().x,
      y: stageBox.top + textNode.getAbsolutePosition().y
    }

    const textarea = document.createElement('textarea')
    document.body.appendChild(textarea)

    textarea.value = shape.text
    textarea.style.position = 'absolute'
    textarea.style.top = areaPosition.y + 'px'
    textarea.style.left = areaPosition.x + 'px'
    textarea.style.width = textNode.width() + 'px'
    textarea.style.height = textNode.height() + 'px'
    textarea.style.fontSize = '14px'
    textarea.style.fontFamily = 'Arial'
    textarea.style.border = '1px solid #ccc'
    textarea.style.padding = '4px'
    textarea.style.margin = '0px'
    textarea.style.overflow = 'hidden'
    textarea.style.background = 'white'
    textarea.style.outline = 'none'
    textarea.style.resize = 'none'
    textarea.style.textAlign = 'center'
    textarea.style.borderRadius = '4px'

    textarea.focus()
    textarea.select()

    const removeTextarea = () => {
      textarea.parentNode?.removeChild(textarea)
      window.removeEventListener('click', handleOutsideClick)
      textNode.show()
    }

    const handleOutsideClick = (e: MouseEvent): void => {
      if (e.target !== textarea) {
        onTextEdit(shape.id, textarea.value)
        removeTextarea()
      }
    }

    textarea.addEventListener('blur', () => {
      onTextEdit(shape.id, textarea.value)
      removeTextarea()
    })

    textarea.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        onTextEdit(shape.id, textarea.value)
        removeTextarea()
        e.preventDefault()
      }
      if (e.key === 'Escape') {
        removeTextarea()
      }
    })

    setTimeout(() => {
      window.addEventListener('click', handleOutsideClick)
    })

    textNode.hide()
  }

  const renderShape = () => {
    switch (shape.type) {
      case 'rectangle':
        return (
          <Rect
            width={shape.size.width}
            height={shape.size.height}
            fill={shape.fill || '#ffffff'}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
            cornerRadius={4}
          />
        )
      case 'oval':
        return (
          <Ellipse
            x={shape.size.width / 2}
            y={shape.size.height / 2}
            radiusX={shape.size.width / 2}
            radiusY={shape.size.height / 2}
            fill={shape.fill || '#ffffff'}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
          />
        )
      case 'diamond': {
        const centerX = shape.size.width / 2
        const centerY = shape.size.height / 2
        return (
          <Line
            points={[
              centerX,
              0, // top
              shape.size.width,
              centerY, // right
              centerX,
              shape.size.height, // bottom
              0,
              centerY // left
            ]}
            fill={shape.fill || '#ffffff'}
            stroke={shape.stroke}
            strokeWidth={shape.strokeWidth}
            closed={true}
          />
        )
      }
      default:
        return null
    }
  }

  const renderAnchors = () => {
    if (!isSelected || isConnecting) return null

    return getAnchors().map((anchor) => (
      <Circle
        key={anchor.name}
        x={anchor.x - shape.position.x}
        y={anchor.y - shape.position.y}
        radius={6}
        fill="#4F46E5"
        stroke="white"
        strokeWidth={2}
        onMouseDown={(e) => {
          e.cancelBubble = true
          onAnchorClick(shape.id, anchor)
        }}
        onMouseEnter={(e) => {
          e.target.getStage()!.container().style.cursor = 'crosshair'
        }}
        onMouseLeave={(e) => {
          e.target.getStage()!.container().style.cursor = 'default'
        }}
      />
    ))
  }

  return (
    <Group
      ref={groupRef}
      x={shape.position.x}
      y={shape.position.y}
      draggable
      onDragMove={handleDragMove}
      onClick={handleClick}
      onMouseEnter={(e) => {
        if (!isConnecting) {
          e.target.getStage()!.container().style.cursor = 'move'
        }
      }}
      onMouseLeave={(e) => {
        e.target.getStage()!.container().style.cursor = 'default'
      }}
    >
      {renderShape()}

      <Text
        ref={textRef}
        x={5}
        y={5}
        width={shape.size.width - 10}
        height={shape.size.height - 10}
        text={shape.text}
        fontSize={14}
        fontFamily="Arial"
        fill="#333"
        align="center"
        verticalAlign="middle"
        padding={5}
        onDblClick={handleTextDblClick}
      />

      {renderAnchors()}
    </Group>
  )
}

export default DiagramShape
