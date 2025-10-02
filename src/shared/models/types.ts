// Base component interface
export interface BaseComponent {
  id: string
  name: string
  x: number
  y: number
  width: number
  height: number
}

// Entity interface
export interface Entity extends BaseComponent {
  type: 'entity'
  shape: 'rectangle'
  attributes: string[]
  primaryKeys: string[]
  uniqueConstraints?: string[][] // UNIQUE(col1, col2)
  checkConstraints?: string[]
}

// Relationship interface
export interface Relationship extends BaseComponent {
  type: 'relationship'
  shape: 'diamond'
  connectedEntities: string[]
  cardinality?: string
}

// Attribute interface
export interface Attribute extends BaseComponent {
  type: 'attribute'
  shape: 'oval'
  length?: number // สำหรับ VARCHAR/CHAR
  isPrimaryKey?: boolean
  isUnique?: boolean
  isForeignKey?: boolean
  foreignKeyRef?: {
    entity: string
    attribute: string
  }
  isNullable?: boolean
  defaultValue?: string | number | boolean
  autoIncrement?: boolean
  checkConstraint?: string // Column-level CHECK constraint
  isMultiValue?: boolean // สำหรับ ERD notation
  isDerived?: boolean
}

// Union type for all diagram components
export type DiagramComponent = Entity | Relationship | Attribute

// Diagram interface
export interface Diagram {
  id: string
  name: string
  entities: Entity[]
  relationships: Relationship[]
  attributes: Attribute[]
  connections: Connection[] // Add this line to nest connections in diagram
}

// Connection interface for saved connections
export interface Connection {
  id: string
  startObjectId: string
  endObjectId: string
  startAnchor: { name: string; x: number; y: number }
  endAnchor: { name: string; x: number; y: number }
  points: number[]
  stroke: string
}

// Saved diagram data interface
export interface SavedDiagramData {
  diagrams: Diagram[]
  version?: string
  lastModified?: string
  // connections removed from top level since they're now nested in diagrams
}

// Type guard functions
export const isEntity = (component: DiagramComponent): component is Entity =>
  component.type === 'entity'

export const isRelationship = (component: DiagramComponent): component is Relationship =>
  component.type === 'relationship'

export const isAttribute = (component: DiagramComponent): component is Attribute =>
  component.type === 'attribute'
