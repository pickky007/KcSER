import Konva from 'konva'
import { type Connection } from '@shared/models/types'

interface ValidationError {
  type: 'warning' | 'error'
  message: string
  componentId?: string
  suggestion?: string
}

/**
 * DiagramValidator - Utility class สำหรับตรวจสอบความถูกต้องของ ER Diagram
 */
export class DiagramValidator {
  private shapes: Konva.Group[]
  private connections: Connection[]

  constructor(shapes: Konva.Group[], connections: Connection[]) {
    this.shapes = shapes
    this.connections = connections
  }

  /**
   * ตรวจสอบความถูกต้องของ diagram ทั้งหมด
   */
  validate(): ValidationError[] {
    const errors: ValidationError[] = []

    // ตรวจสอบ entities
    errors.push(...this.validateEntities())

    // ตรวจสอบ relationships
    errors.push(...this.validateRelationships())

    // ตรวจสอบ attributes
    errors.push(...this.validateAttributes())

    // ตรวจสอบ connections
    errors.push(...this.validateConnections())

    // ตรวจสอบ business rules
    errors.push(...this.validateBusinessRules())

    return errors
  }

  /**
   * ตรวจสอบ entities
   */
  private validateEntities(): ValidationError[] {
    const errors: ValidationError[] = []
    const entityShapes = this.getShapesByType('entity')

    // ตรวจสอบว่ามี entity อย่างน้อย 1 ตัว
    if (entityShapes.length === 0) {
      errors.push({
        type: 'warning',
        message: 'ควรมี Entity อย่างน้อย 1 ตัวใน diagram',
        suggestion: 'เพิ่ม Entity เพื่อให้ diagram สมบูรณ์'
      })
    }

    entityShapes.forEach((entity) => {
      const entityId = entity.getAttr('componentId')
      const entityName = entity.getAttr('componentName')

      // ตรวจสอบชื่อ entity
      if (!entityName || entityName.trim() === '') {
        errors.push({
          type: 'error',
          message: `Entity ต้องมีชื่อ`,
          componentId: entityId,
          suggestion: 'กำหนดชื่อให้กับ Entity'
        })
      }

      // ตรวจสอบว่า entity มี attributes หรือไม่
      const connectedAttributes = this.getConnectedAttributes(entityId)
      if (connectedAttributes.length === 0) {
        errors.push({
          type: 'warning',
          message: `Entity "${entityName}" ไม่มี attributes`,
          componentId: entityId,
          suggestion: 'เพิ่ม attributes หรือเชื่อมต่อกับ attributes ที่มีอยู่'
        })
      }

      // ตรวจสอบ primary key
      const primaryKeyAttributes = connectedAttributes.filter((attr) =>
        attr.getAttr('componentIsPrimaryKey')
      )

      if (primaryKeyAttributes.length === 0) {
        errors.push({
          type: 'warning',
          message: `Entity "${entityName}" ไม่มี primary key`,
          componentId: entityId,
          suggestion: 'กำหนด primary key ให้กับ entity'
        })
      }
    })

    // ตรวจสอบชื่อ entity ซ้ำ
    const entityNames = entityShapes.map((e) => e.getAttr('componentName')).filter(Boolean)
    const duplicateNames = entityNames.filter((name, index) => entityNames.indexOf(name) !== index)

    duplicateNames.forEach((name) => {
      errors.push({
        type: 'error',
        message: `มี Entity ชื่อ "${name}" ซ้ำกัน`,
        suggestion: 'เปลี่ยนชื่อ Entity ให้ไม่ซ้ำกัน'
      })
    })

    return errors
  }

  /**
   * ตรวจสอบ relationships
   */
  private validateRelationships(): ValidationError[] {
    const errors: ValidationError[] = []
    const relationshipShapes = this.getShapesByType('relationship')

    relationshipShapes.forEach((relationship) => {
      const relationshipId = relationship.getAttr('componentId')
      const relationshipName = relationship.getAttr('componentName')
      const cardinality = relationship.getAttr('componentCardinality')

      // ตรวจสอบชื่อ relationship
      if (!relationshipName || relationshipName.trim() === '') {
        errors.push({
          type: 'error',
          message: `Relationship ต้องมีชื่อ`,
          componentId: relationshipId,
          suggestion: 'กำหนดชื่อให้กับ Relationship'
        })
      }

      // ตรวจสอบการเชื่อมต่อกับ entities
      const connectedEntities = this.getConnectedEntities(relationshipId)

      if (connectedEntities.length < 2) {
        errors.push({
          type: 'error',
          message: `Relationship "${relationshipName}" ต้องเชื่อมต่อกับ Entity อย่างน้อย 2 ตัว`,
          componentId: relationshipId,
          suggestion: 'เชื่อมต่อ Relationship กับ Entities ที่เกี่ยวข้อง'
        })
      } else if (connectedEntities.length > 3) {
        errors.push({
          type: 'warning',
          message: `Relationship "${relationshipName}" เชื่อมต่อกับ Entity มากกว่า 3 ตัว`,
          componentId: relationshipId,
          suggestion: 'พิจารณาแบ่ง relationship เป็นหลายส่วน'
        })
      }

      // ตรวจสอบ cardinality
      const validCardinalities = ['1:1', '1:N', 'N:1', 'N:M', 'M:N']
      if (cardinality && !validCardinalities.includes(cardinality)) {
        errors.push({
          type: 'warning',
          message: `Cardinality "${cardinality}" ของ relationship "${relationshipName}" ไม่ถูกต้อง`,
          componentId: relationshipId,
          suggestion: 'ใช้ cardinality ที่ถูกต้อง เช่น 1:1, 1:N, N:M'
        })
      }

      // ตรวจสอบ self-relationship
      if (connectedEntities.length === 1) {
        errors.push({
          type: 'warning',
          message: `Relationship "${relationshipName}" เป็น self-relationship`,
          componentId: relationshipId,
          suggestion: 'ตรวจสอบว่า self-relationship นี้ถูกต้องตาม business logic'
        })
      }
    })

    return errors
  }

  /**
   * ตรวจสอบ attributes
   */
  private validateAttributes(): ValidationError[] {
    const errors: ValidationError[] = []
    const attributeShapes = this.getShapesByType('attribute')

    attributeShapes.forEach((attribute) => {
      const attributeId = attribute.getAttr('componentId')
      const attributeName = attribute.getAttr('componentName')
      const dataType = attribute.getAttr('componentDataType')
      const isPrimaryKey = attribute.getAttr('componentIsPrimaryKey')
      const isMultiValue = attribute.getAttr('componentIsMultiValue')
      const isDerived = attribute.getAttr('componentIsDerived')

      // ตรวจสอบชื่อ attribute
      if (!attributeName || attributeName.trim() === '') {
        errors.push({
          type: 'error',
          message: `Attribute ต้องมีชื่อ`,
          componentId: attributeId,
          suggestion: 'กำหนดชื่อให้กับ Attribute'
        })
      }

      // ตรวจสอบ data type
      const validDataTypes = [
        'VARCHAR',
        'CHAR',
        'INT',
        'BIGINT',
        'FLOAT',
        'BOOLEAN',
        'DATE',
        'DATETIME',
        'TEXT'
      ]
      if (!dataType || !validDataTypes.includes(dataType)) {
        errors.push({
          type: 'warning',
          message: `Data type "${dataType}" ของ attribute "${attributeName}" อาจไม่ถูกต้อง`,
          componentId: attributeId,
          suggestion: 'ใช้ data type ที่รองรับ เช่น VARCHAR, INT, DATE'
        })
      }

      // ตรวจสอบการเชื่อมต่อกับ entity
      const connectedEntities = this.getConnectedEntities(attributeId)
      if (connectedEntities.length === 0) {
        errors.push({
          type: 'warning',
          message: `Attribute "${attributeName}" ไม่ได้เชื่อมต่อกับ Entity ใด`,
          componentId: attributeId,
          suggestion: 'เชื่อมต่อ Attribute กับ Entity ที่เหมาะสม'
        })
      } else if (connectedEntities.length > 1 && !isMultiValue) {
        errors.push({
          type: 'warning',
          message: `Attribute "${attributeName}" เชื่อมต่อกับหลาย Entity แต่ไม่ได้กำหนดเป็น Multi-value`,
          componentId: attributeId,
          suggestion: 'ตั้งค่า Multi-value หรือแยก Attribute'
        })
      }

      // ตรวจสอบ primary key conflicts
      if (isPrimaryKey && (isMultiValue || isDerived)) {
        errors.push({
          type: 'error',
          message: `Attribute "${attributeName}" ไม่สามารถเป็นทั้ง Primary Key และ Multi-value/Derived`,
          componentId: attributeId,
          suggestion: 'Primary Key ต้องเป็น single-value และไม่ใช่ derived'
        })
      }
    })

    // ตรวจสอบ attribute names ซ้ำในแต่ละ entity
    const entityShapes = this.getShapesByType('entity')
    entityShapes.forEach((entity) => {
      const entityId = entity.getAttr('componentId')
      const entityName = entity.getAttr('componentName')
      const entityAttributes = this.getConnectedAttributes(entityId)
      const attributeNames = entityAttributes
        .map((attr) => attr.getAttr('componentName'))
        .filter(Boolean)

      const duplicates = attributeNames.filter(
        (name, index) => attributeNames.indexOf(name) !== index
      )

      duplicates.forEach((name) => {
        errors.push({
          type: 'error',
          message: `Entity "${entityName}" มี attribute ชื่อ "${name}" ซ้ำกัน`,
          componentId: entityId,
          suggestion: 'เปลี่ยนชื่อ attribute ให้ไม่ซ้ำกันใน entity เดียวกัน'
        })
      })
    })

    return errors
  }

  /**
   * ตรวจสอบ connections
   */
  private validateConnections(): ValidationError[] {
    const errors: ValidationError[] = []

    // ตรวจสอบ orphaned shapes (shapes ที่ไม่มี connection)
    const connectedShapeIds = new Set<string>()

    this.connections.forEach((connection) => {
      connectedShapeIds.add(connection.startObjectId)
      connectedShapeIds.add(connection.endObjectId)
    })

    const relationshipShapes = this.getShapesByType('relationship')
    relationshipShapes.forEach((relationship) => {
      const relationshipId = relationship.getAttr('componentId')
      if (!connectedShapeIds.has(relationshipId)) {
        errors.push({
          type: 'warning',
          message: `Relationship "${relationship.getAttr('componentName')}" ไม่ได้เชื่อมต่อกับ component ใด`,
          componentId: relationshipId,
          suggestion: 'เชื่อมต่อ Relationship กับ Entities ที่เกี่ยวข้อง'
        })
      }
    })

    // ตรวจสอบ invalid connections (เช่น attribute เชื่อมกับ attribute)
    this.connections.forEach((connection) => {
      const startShape = this.getShapeById(connection.startObjectId)
      const endShape = this.getShapeById(connection.endObjectId)

      if (startShape && endShape) {
        const startType = startShape.getAttr('componentType')
        const endType = endShape.getAttr('componentType')

        // ตรวจสอบ connection patterns ที่ไม่ถูกต้อง
        if (startType === 'attribute' && endType === 'attribute') {
          errors.push({
            type: 'error',
            message: 'ไม่สามารถเชื่อมต่อ Attribute กับ Attribute ได้โดยตรง',
            suggestion: 'เชื่อมต่อ Attribute กับ Entity เท่านั้น'
          })
        }

        if (startType === 'relationship' && endType === 'relationship') {
          errors.push({
            type: 'warning',
            message: 'การเชื่อมต่อ Relationship กับ Relationship โดยตรงอาจไม่ถูกต้อง',
            suggestion: 'พิจารณาใช้ Entity เป็นตัวกลาง'
          })
        }
      }
    })

    return errors
  }

  /**
   * ตรวจสอบ business rules
   */
  private validateBusinessRules(): ValidationError[] {
    const errors: ValidationError[] = []

    // Rule: Entity ควรมีอย่างน้อย 1 relationship
    const entityShapes = this.getShapesByType('entity')
    const isolatedEntities = entityShapes.filter((entity) => {
      const entityId = entity.getAttr('componentId')
      return this.getConnectedRelationships(entityId).length === 0
    })

    isolatedEntities.forEach((entity) => {
      errors.push({
        type: 'warning',
        message: `Entity "${entity.getAttr('componentName')}" ไม่ได้เชื่อมต่อกับ Relationship ใด`,
        componentId: entity.getAttr('componentId'),
        suggestion: 'พิจารณาเชื่อมต่อกับ Entity อื่นผ่าน Relationship'
      })
    })

    // Rule: ตรวจสอบ many-to-many relationships
    const manyToManyRelationships = this.getShapesByType('relationship').filter((rel) => {
      const cardinality = rel.getAttr('componentCardinality')
      return cardinality === 'N:M' || cardinality === 'M:N'
    })

    manyToManyRelationships.forEach((relationship) => {
      errors.push({
        type: 'warning',
        message: `Relationship "${relationship.getAttr('componentName')}" เป็น Many-to-Many`,
        componentId: relationship.getAttr('componentId'),
        suggestion: 'ในการแปลงเป็น SQL จะต้องสร้างตารางกลาง (Junction Table)'
      })
    })

    return errors
  }

  // ===== Helper Methods =====

  private getShapesByType(type: string): Konva.Group[] {
    return this.shapes.filter((shape) => shape.getAttr('componentType') === type)
  }

  private getShapeById(id: string): Konva.Group | undefined {
    return this.shapes.find((shape) => shape.getAttr('componentId') === id)
  }

  private getConnectedAttributes(entityId: string): Konva.Group[] {
    const connectedIds = this.connections
      .filter((conn) => conn.startObjectId === entityId || conn.endObjectId === entityId)
      .map((conn) => (conn.startObjectId === entityId ? conn.endObjectId : conn.startObjectId))

    return this.shapes.filter(
      (shape) =>
        connectedIds.includes(shape.getAttr('componentId')) &&
        shape.getAttr('componentType') === 'attribute'
    )
  }

  private getConnectedEntities(componentId: string): Konva.Group[] {
    const connectedIds = this.connections
      .filter((conn) => conn.startObjectId === componentId || conn.endObjectId === componentId)
      .map((conn) => (conn.startObjectId === componentId ? conn.endObjectId : conn.startObjectId))

    return this.shapes.filter(
      (shape) =>
        connectedIds.includes(shape.getAttr('componentId')) &&
        shape.getAttr('componentType') === 'entity'
    )
  }

  private getConnectedRelationships(entityId: string): Konva.Group[] {
    const connectedIds = this.connections
      .filter((conn) => conn.startObjectId === entityId || conn.endObjectId === entityId)
      .map((conn) => (conn.startObjectId === entityId ? conn.endObjectId : conn.startObjectId))

    return this.shapes.filter(
      (shape) =>
        connectedIds.includes(shape.getAttr('componentId')) &&
        shape.getAttr('componentType') === 'relationship'
    )
  }

  /**
   * สร้าง validation report
   */
  static generateReport(errors: ValidationError[]): string {
    if (errors.length === 0) {
      return 'Diagram ผ่านการตรวจสอบแล้ว ไม่พบข้อผิดพลาด'
    }

    const errorCount = errors.filter((e) => e.type === 'error').length
    const warningCount = errors.filter((e) => e.type === 'warning').length

    let report = `พบปัญหาในการตรวจสอบ Diagram:\n`
    report += `- ข้อผิดพลาด: ${errorCount}\n`
    report += `- คำแนะนำ: ${warningCount}\n\n`

    errors.forEach((error, index) => {
      const icon = error.type === 'error' ? '❌' : '⚠️'
      report += `${index + 1}. ${icon} ${error.message}\n`

      if (error.suggestion) {
        report += `   💡 ${error.suggestion}\n`
      }

      report += '\n'
    })

    return report
  }
}
