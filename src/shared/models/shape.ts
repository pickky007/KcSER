const shapeType = template.type

export interface BaseShape {
  id: string
  type: ShapeType
  x: number
  y: number
  width?: number
  height?: number
  radiusX?: number
  radiusY?: number
  fill?: string
  text: string
  stroke?: string
  strokeWidth?: number
  rotation?: number
}

export interface EntityShape extends BaseShape {
  type: 'rectangle'
  dataType: string
  isPrimaryKey?: boolean
}

export interface AttributeShape extends BaseShape {
  type: 'oval'
  underline?: boolean
  autoIncrement?: boolean
  fk?: boolean
  notNull?: boolean
  check?: string
  default?: string
  date?: string
  entityId?: string
  entityFkId?: string
  condition?: string
}

export interface RelationshipShape extends BaseShape {
  type: 'diamond'
  fromEntity: { id: string; relation: string; lineId: string }[]
  toEntity: { id: string; relation: string; lineId: string }[]
}

type Shape = EntityShape | AttributeShape | RelationshipShape
