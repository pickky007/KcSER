import Konva from 'konva'
import { type DiagramComponent, isAttribute, isRelationship, isEntity } from '@shared/models/types'

/**
 * ShapeFactory - Utility class สำหรับสร้างและจัดการ Konva shapes
 */
export class ShapeFactory {
  /**
   * สร้าง shape ใหม่ตามประเภทที่กำหนด
   */
  static createShape(
    shapeType: string,
    x: number,
    y: number,
    componentData?: DiagramComponent
  ): Konva.Group | null {
    // กำหนดขนาดเริ่มต้น
    let width = 120,
      height = 70

    switch (shapeType) {
      case 'diamond':
        width = 140
        height = 100
        break
      case 'oval':
        width = 100
        height = 60
        break
    }

    // ใช้ขนาดจากข้อมูลเดิมถ้ามี
    if (componentData) {
      width = componentData.width
      height = componentData.height
      x = componentData.x
      y = componentData.y
    }

    // สร้างข้อมูล component
    const componentId =
      componentData?.id || `${shapeType}-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    const componentType = this.getComponentType(shapeType)
    const componentName = componentData?.name || this.getDefaultName(componentType)

    // สร้าง Group container
    const shapeGroup = new Konva.Group({
      x: componentData ? x : x - width / 2,
      y: componentData ? y : y - height / 2,
      draggable: true,
      name: `shape-${shapeType}`,
      id: componentId
    })

    // ตั้งค่า attributes
    this.setShapeAttributes(shapeGroup, {
      componentId,
      componentType,
      componentName,
      componentData
    })

    // สร้าง shape geometry
    const shapeNode = this.createShapeGeometry(shapeType, width, height, componentData)
    const textNode = this.createShapeText(componentName, width, height, componentData)

    // เพิ่ม nodes เข้า group
    shapeGroup.add(shapeNode)
    shapeGroup.add(textNode)

    return shapeGroup
  }

  /**
   * สร้าง temporary shape สำหรับ drag preview
   */
  static createTempShape(shapeType: string): Konva.Group | null {
    let width = 60,
      height = 30

    if (shapeType === 'diamond') {
      width = 70
      height = 50
    } else if (shapeType === 'oval') {
      width = 50
      height = 30
    }

    const tempGroup = new Konva.Group({
      draggable: true,
      opacity: 0.7
    })

    const shapeNode = this.createShapeGeometry(shapeType, width, height)
    if (shapeNode) {
      tempGroup.add(shapeNode)
      return tempGroup
    }

    return null
  }

  /**
   * อัพเดต shape หลัง transform
   */
  static updateShapeAfterTransform(
    shapeGroup: Konva.Group,
    shapeNode: Konva.Shape,
    textNode: Konva.Text
  ): void {
    const scaleX = shapeGroup.scaleX()
    const scaleY = shapeGroup.scaleY()

    if (shapeNode instanceof Konva.Rect) {
      // Rectangle shape
      const newWidth = shapeNode.width() * scaleX
      const newHeight = shapeNode.height() * scaleY

      shapeNode.setAttrs({
        width: newWidth,
        height: newHeight
      })

      textNode.setAttrs({
        x: 5,
        y: (newHeight - textNode.height()) / 2,
        width: newWidth - 10
      })
    } else if (shapeNode instanceof Konva.Ellipse) {
      // Oval shape
      const newRadiusX = shapeNode.radiusX() * scaleX
      const newRadiusY = shapeNode.radiusY() * scaleY

      shapeNode.setAttrs({
        radiusX: newRadiusX,
        radiusY: newRadiusY
      })

      textNode.setAttrs({
        x: newRadiusX - textNode.width() / 2,
        y: newRadiusY - textNode.height() / 2
      })
    } else if (shapeNode instanceof Konva.Line) {
      // Diamond shape
      const baseWidth = 140 // original diamond width
      const baseHeight = 100 // original diamond height
      const newWidth = baseWidth * scaleX
      const newHeight = baseHeight * scaleY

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

      shapeNode.setAttrs({ points: newPoints })

      textNode.setAttrs({
        x: (newWidth - textNode.width()) / 2,
        y: (newHeight - textNode.height()) / 2
      })
    }

    // รีเซ็ต scale กลับเป็น 1
    shapeGroup.setAttrs({
      scaleX: 1,
      scaleY: 1
    })
  }

  // ===== Private Methods =====

  private static getComponentType(shapeType: string): string {
    switch (shapeType) {
      case 'rectangle':
        return 'entity'
      case 'diamond':
        return 'relationship'
      case 'oval':
        return 'attribute'
      default:
        return 'entity'
    }
  }

  private static getDefaultName(componentType: string): string {
    switch (componentType) {
      case 'entity':
        return 'Entity'
      case 'relationship':
        return 'Relationship'
      case 'attribute':
        return 'Attribute'
      default:
        return 'Component'
    }
  }

  private static setShapeAttributes(
    shapeGroup: Konva.Group,
    options: {
      componentId: string
      componentType: string
      componentName: string
      componentData?: DiagramComponent
    }
  ): void {
    const { componentId, componentType, componentName, componentData } = options

    // Basic attributes
    shapeGroup.setAttrs({
      componentId,
      componentType,
      componentName
    })

    // Type-specific attributes
    if (componentType === 'attribute' && componentData && isAttribute(componentData)) {
      shapeGroup.setAttrs({
        componentDataType: componentData.dataType || 'VARCHAR',
        componentIsPrimaryKey: componentData.isPrimaryKey || false,
        componentIsMultiValue: componentData.isMultiValue || false,
        componentIsDerived: componentData.isDerived || false
      })
    } else if (componentType === 'relationship' && componentData && isRelationship(componentData)) {
      shapeGroup.setAttrs({
        componentCardinality: componentData.cardinality || ''
      })
    } else if (componentType === 'entity' && componentData && isEntity(componentData)) {
      shapeGroup.setAttrs({
        componentPrimaryKeys: componentData.primaryKeys || []
      })
    }

    // Default attributes for new components
    if (!componentData) {
      if (componentType === 'attribute') {
        shapeGroup.setAttrs({
          componentDataType: 'VARCHAR',
          componentIsPrimaryKey: false,
          componentIsMultiValue: false,
          componentIsDerived: false
        })
      }
    }
  }

  private static createShapeGeometry(
    shapeType: string,
    width: number,
    height: number,
    componentData?: DiagramComponent
  ): Konva.Shape {
    const fillColor = '#ffffff'
    const strokeColor = 'black'
    const strokeWidth = 2

    switch (shapeType) {
      case 'rectangle':
        return new Konva.Rect({
          width,
          height,
          fill: fillColor,
          stroke: strokeColor,
          strokeWidth,
          strokeScaleEnabled: false
        })

      case 'diamond': {
        const points = [width / 2, 0, width, height / 2, width / 2, height, 0, height / 2]
        return new Konva.Line({
          points,
          fill: fillColor,
          stroke: strokeColor,
          strokeWidth,
          strokeScaleEnabled: false,
          closed: true
        })
      }

      case 'oval': {
        const ellipse = new Konva.Ellipse({
          x: width / 2,
          y: height / 2,
          radiusX: width / 2,
          radiusY: height / 2,
          fill: fillColor,
          stroke: strokeColor,
          strokeWidth,
          strokeScaleEnabled: false
        })

        // Apply special styling for attributes
        if (componentData && isAttribute(componentData)) {
          this.applyAttributeStyle(ellipse, componentData)
        }

        return ellipse
      }

      default:
        return new Konva.Rect({
          width,
          height,
          fill: fillColor,
          stroke: strokeColor,
          strokeWidth,
          strokeScaleEnabled: false
        })
    }
  }

  private static createShapeText(
    text: string,
    width: number,
    height: number,
    componentData?: DiagramComponent
  ): Konva.Text {
    const textNode = new Konva.Text({
      x: 5,
      y: height / 2 - 10,
      width: width - 10,
      height: 20,
      text,
      fontSize: 14,
      fontFamily: 'Arial',
      fill: 'black',
      align: 'center',
      wrap: 'word'
    })

    // Apply special styling for attributes
    if (componentData && isAttribute(componentData)) {
      this.applyAttributeTextStyle(textNode, componentData)
    }

    return textNode
  }

  private static applyAttributeStyle(ellipse: Konva.Ellipse, attribute: DiagramComponent): void {
    if (!isAttribute(attribute)) return

    if (attribute.isMultiValue) {
      ellipse.strokeWidth(3)
      ellipse.dash([5, 5])
    } else if (attribute.isDerived) {
      ellipse.strokeWidth(2)
      ellipse.dash([8, 4])
    } else {
      ellipse.strokeWidth(2)
      ellipse.dash([])
    }
  }

  private static applyAttributeTextStyle(textNode: Konva.Text, attribute: DiagramComponent): void {
    if (!isAttribute(attribute)) return

    if (attribute.isPrimaryKey) {
      textNode.fontStyle('bold')
      textNode.textDecoration('underline')
    } else if (attribute.isMultiValue) {
      textNode.fontStyle('normal')
      textNode.shadowColor('black')
      textNode.shadowBlur(2)
      textNode.shadowOffset({ x: 1, y: 1 })
    } else if (attribute.isDerived) {
      textNode.fontStyle('italic')
    } else {
      textNode.fontStyle('normal')
      textNode.textDecoration('')
      textNode.shadowColor('')
      textNode.shadowBlur(0)
    }
  }
}
