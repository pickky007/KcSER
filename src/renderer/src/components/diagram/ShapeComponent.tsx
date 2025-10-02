import React from 'react'
import { type DiagramComponent } from '@shared/models/types'

interface ShapeComponentProps {
  component: DiagramComponent
  isSelected: boolean
  onSelect: () => void
  onUpdate: (component: DiagramComponent) => void
}

/**
 * ShapeComponent - UI component สำหรับแสดง shape information (ไม่ใช่ Konva shape)
 * ใช้สำหรับแสดงรายการ shapes ใน sidebar หรือ properties panel
 */
export const ShapeComponent: React.FC<ShapeComponentProps> = ({
  component,
  isSelected,
  onSelect,
  onUpdate
}) => {
  const getShapeIcon = () => {
    switch (component.type) {
      case 'entity':
        return '⬛'
      case 'relationship':
        return '◆'
      case 'attribute':
        return '⭕'
      default:
        return '⬜'
    }
  }

  const getTypeColor = () => {
    switch (component.type) {
      case 'entity':
        return 'text-blue-600 bg-blue-50'
      case 'relationship':
        return 'text-purple-600 bg-purple-50'
      case 'attribute':
        return 'text-green-600 bg-green-50'
      default:
        return 'text-gray-600 bg-gray-50'
    }
  }

  return (
    <div
      className={`cursor-pointer rounded-lg border p-3 transition-all hover:shadow-md ${isSelected ? 'border-blue-500 bg-blue-50' : 'border-gray-200 bg-white'} `}
      onClick={onSelect}
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <span className="text-lg">{getShapeIcon()}</span>
          <div>
            <div className="font-medium text-gray-900">{component.name}</div>
            <div className={`inline-block rounded px-2 py-1 text-xs font-medium ${getTypeColor()}`}>
              {component.type}
            </div>
          </div>
        </div>

        <div className="text-xs text-gray-500">
          ({Math.round(component.x)}, {Math.round(component.y)})
        </div>
      </div>

      {/* แสดงข้อมูลเพิ่มเติมตามประเภท */}
      <div className="mt-2 space-y-1 text-sm text-gray-600">
        {component.type === 'entity' && (
          <div>Primary Keys: {component.primaryKeys?.join(', ') || 'ไม่มี'}</div>
        )}

        {component.type === 'relationship' && (
          <div>Cardinality: {component.cardinality || 'ไม่ระบุ'}</div>
        )}

        {component.type === 'attribute' && (
          <div className="space-y-1">
            <div>Data Type: {component.dataType}</div>
            <div className="flex flex-wrap gap-1">
              {component.isPrimaryKey && (
                <span className="rounded bg-yellow-100 px-1 py-0.5 text-xs text-yellow-800">
                  PK
                </span>
              )}
              {component.isUnique && (
                <span className="rounded bg-orange-100 px-1 py-0.5 text-xs text-orange-800">
                  Unique
                </span>
              )}
              {component.isForeignKey && (
                <span className="rounded bg-red-100 px-1 py-0.5 text-xs text-red-800">FK</span>
              )}
              {component.isMultiValue && (
                <span className="rounded bg-purple-100 px-1 py-0.5 text-xs text-purple-800">
                  Multi
                </span>
              )}
              {component.isDerived && (
                <span className="rounded bg-indigo-100 px-1 py-0.5 text-xs text-indigo-800">
                  Derived
                </span>
              )}
              {!component.isNullable && (
                <span className="rounded bg-gray-100 px-1 py-0.5 text-xs text-gray-800">
                  NOT NULL
                </span>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
