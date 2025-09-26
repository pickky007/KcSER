import Konva from 'konva'
import { type DiagramComponent, isAttribute } from '@shared/models/types'

/**
 * ShapeStyler - Utility class สำหรับจัดการ styling ของ shapes
 */
export class ShapeStyler {
  /**
   * อัพเดต style ของ shape ตาม component properties
   */
  static updateShapeStyle(shapeGroup: Konva.Group, component: DiagramComponent): void {
    if (!isAttribute(component)) return

    const shapeNode = shapeGroup.findOne('Ellipse') as Konva.Ellipse
    const textNode = shapeGroup.findOne('Text') as Konva.Text

    if (!shapeNode || !textNode) return

    // อัพเดต shape style
    this.updateAttributeShapeStyle(shapeNode, component)

    // อัพเดต text style
    this.updateAttributeTextStyle(textNode, component)
  }

  /**
   * อัพเดต style ของ attribute shape (ellipse)
   */
  private static updateAttributeShapeStyle(
    ellipse: Konva.Ellipse,
    attribute: DiagramComponent
  ): void {
    if (!isAttribute(attribute)) return

    // รีเซ็ต style ก่อน
    ellipse.strokeWidth(2)
    ellipse.dash([])

    if (attribute.isMultiValue) {
      // Multi-value attribute: double border (จำลองด้วย thick border + dash)
      ellipse.strokeWidth(3)
      ellipse.dash([5, 5])
    } else if (attribute.isDerived) {
      // Derived attribute: dashed border
      ellipse.strokeWidth(2)
      ellipse.dash([8, 4])
    }
  }

  /**
   * อัพเดต style ของ attribute text
   */
  private static updateAttributeTextStyle(textNode: Konva.Text, attribute: DiagramComponent): void {
    if (!isAttribute(attribute)) return

    // รีเซ็ต style ก่อน
    textNode.fontStyle('normal')
    textNode.textDecoration('')
    textNode.shadowColor('')
    textNode.shadowBlur(0)
    textNode.shadowOffset({ x: 0, y: 0 })

    if (attribute.isPrimaryKey) {
      // Primary key: bold + underline
      textNode.fontStyle('bold')
      textNode.textDecoration('underline')
    } else if (attribute.isMultiValue) {
      // Multi-value: shadow effect
      textNode.shadowColor('black')
      textNode.shadowBlur(2)
      textNode.shadowOffset({ x: 1, y: 1 })
    } else if (attribute.isDerived) {
      // Derived: italic
      textNode.fontStyle('italic')
    }
  }

  /**
   * ใช้ theme colors ต่างๆ สำหรับ shape types
   */
  static applyTheme(
    shapeGroup: Konva.Group,
    theme: 'default' | 'colorful' | 'minimal' = 'default'
  ): void {
    const componentType = shapeGroup.getAttr('componentType')
    const shapeNode = shapeGroup.children[0] as Konva.Shape

    if (!shapeNode) return

    switch (theme) {
      case 'colorful':
        this.applyColorfulTheme(shapeNode, componentType)
        break
      case 'minimal':
        this.applyMinimalTheme(shapeNode, componentType)
        break
      default:
        this.applyDefaultTheme(shapeNode, componentType)
    }
  }

  private static applyDefaultTheme(shapeNode: Konva.Shape, componentType: string): void {
    shapeNode.fill('#ffffff')
    shapeNode.stroke('black')
    shapeNode.strokeWidth(2)
  }

  private static applyColorfulTheme(shapeNode: Konva.Shape, componentType: string): void {
    switch (componentType) {
      case 'entity':
        shapeNode.fill('#e1f5fe')
        shapeNode.stroke('#0277bd')
        break
      case 'relationship':
        shapeNode.fill('#f3e5f5')
        shapeNode.stroke('#7b1fa2')
        break
      case 'attribute':
        shapeNode.fill('#e8f5e8')
        shapeNode.stroke('#388e3c')
        break
      default:
        shapeNode.fill('#ffffff')
        shapeNode.stroke('black')
    }
    shapeNode.strokeWidth(2)
  }

  private static applyMinimalTheme(shapeNode: Konva.Shape, componentType: string): void {
    shapeNode.fill('transparent')
    shapeNode.stroke('#666666')
    shapeNode.strokeWidth(1)
  }

  /**
   * Highlight shape เมื่อ hover หรือ select
   */
  static highlightShape(shapeGroup: Konva.Group, highlight: boolean): void {
    const shapeNode = shapeGroup.children[0] as Konva.Shape

    if (!shapeNode) return

    if (highlight) {
      shapeNode.shadowColor('rgba(0, 0, 255, 0.5)')
      shapeNode.shadowBlur(10)
      shapeNode.shadowOffset({ x: 0, y: 0 })
    } else {
      shapeNode.shadowColor('')
      shapeNode.shadowBlur(0)
    }
  }

  /**
   * ใช้ animation effects
   */
  static animateShape(shapeGroup: Konva.Group, animation: 'pulse' | 'shake' | 'bounce'): void {
    switch (animation) {
      case 'pulse':
        this.pulseAnimation(shapeGroup)
        break
      case 'shake':
        this.shakeAnimation(shapeGroup)
        break
      case 'bounce':
        this.bounceAnimation(shapeGroup)
        break
    }
  }

  private static pulseAnimation(shapeGroup: Konva.Group): void {
    const tween = new Konva.Tween({
      node: shapeGroup,
      duration: 0.5,
      scaleX: 1.1,
      scaleY: 1.1,
      yoyo: true,
      onFinish: () => {
        shapeGroup.scale({ x: 1, y: 1 })
      }
    })
    tween.play()
  }

  private static shakeAnimation(shapeGroup: Konva.Group): void {
    const originalX = shapeGroup.x()
    const tween = new Konva.Tween({
      node: shapeGroup,
      duration: 0.1,
      x: originalX + 5,
      yoyo: true,
      repeat: 3,
      onFinish: () => {
        shapeGroup.x(originalX)
      }
    })
    tween.play()
  }

  private static bounceAnimation(shapeGroup: Konva.Group): void {
    const originalY = shapeGroup.y()
    const tween = new Konva.Tween({
      node: shapeGroup,
      duration: 0.3,
      y: originalY - 10,
      easing: Konva.Easings.BounceEaseOut,
      onFinish: () => {
        const returnTween = new Konva.Tween({
          node: shapeGroup,
          duration: 0.3,
          y: originalY,
          easing: Konva.Easings.BounceEaseIn
        })
        returnTween.play()
      }
    })
    tween.play()
  }
}
