export interface Diagram {
  id: string
  name: string
  entities: Shape[]
}

export interface Position {
  x: number
  y: number
}

export interface Size {
  width: number
  height: number
}

export interface BaseShape {
  id: string
  type: 'rectangle' | 'oval' | 'diamond'
  position: Position
  size: Size
  text: string
  fill: string
  stroke: string
  strokeWidth: number
}

export interface RectangleShape extends BaseShape {
  type: 'rectangle'
  cornerRadius: number
}

export interface OvalShape extends BaseShape {
  type: 'oval'
}

export interface DiamondShape extends BaseShape {
  type: 'diamond'
}

export type Shape = RectangleShape | OvalShape | DiamondShape

export interface ConnectionLine {
  id: string
  startObjectId: string
  endObjectId: string
  startAnchor: AnchorPosition
  endAnchor: AnchorPosition
  points: number[]
  stroke: string
  strokeWidth: number
}

export interface AnchorPosition {
  name: 'top' | 'bottom' | 'left' | 'right'
  x: number
  y: number
}

export interface DiagramData {
  shapes: Shape[]
  connections: ConnectionLine[]
}

export interface ShapeTemplate {
  type: 'rectangle' | 'oval' | 'diamond'
  defaultSize: Size
  defaultFill: string
  label: string
}
