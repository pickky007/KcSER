import React from 'react'
import {
  type Entity,
  type Relationship,
  type Attribute,
  type DiagramComponent
} from '@shared/models/types'

interface PropertiesPanelProps {
  selectedComponent: DiagramComponent | null
  onComponentUpdate: (component: DiagramComponent) => void
}

const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  selectedComponent,
  onComponentUpdate
}) => {
  const isEntity = (c: DiagramComponent): c is Entity => c.type === 'entity'
  const isRelationship = (c: DiagramComponent): c is Relationship => c.type === 'relationship'
  const isAttribute = (c: DiagramComponent): c is Attribute => c.type === 'attribute'

  const handleInputChange = (field: string, value: any) => {
    if (!selectedComponent) return
    onComponentUpdate({ ...selectedComponent, [field]: value })
  }

  if (!selectedComponent) return <div></div>

  return (
    <div className="w-[20%] overflow-y-auto border-l border-gray-200 p-6">
      <h3 className="text-lg font-semibold text-gray-800">Properties</h3>

      <div className="my-2 rounded-lg bg-blue-50 p-3">
        <span className="text-sm font-medium text-blue-800">
          {selectedComponent.type.charAt(0).toUpperCase() + selectedComponent.type.slice(1)}
        </span>
      </div>

      {/* Common Properties */}
      <div className="space-y-3">
        <div>
          <label className="block text-sm font-medium text-gray-700">Name</label>
          <input
            type="text"
            value={selectedComponent.name}
            onChange={(e) => handleInputChange('name', e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-sm font-medium text-gray-700">X</label>
            <input
              type="number"
              value={selectedComponent.x}
              onChange={(e) => handleInputChange('x', parseInt(e.target.value))}
              className="w-full rounded border border-gray-300 px-3 py-2"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700">Y</label>
            <input
              type="number"
              value={selectedComponent.y}
              onChange={(e) => handleInputChange('y', parseInt(e.target.value))}
              className="w-full rounded border border-gray-300 px-3 py-2"
            />
          </div>
        </div>
      </div>

      {/* Entity Properties */}
      {isEntity(selectedComponent) && (
        <div className="space-y-3 pt-3">
          <h4 className="font-medium text-gray-700">Entity Properties</h4>
          <label className="block text-sm font-medium text-gray-700">
            Primary Keys (comma-separated)
          </label>
          <input
            type="text"
            value={selectedComponent.primaryKeys?.join(', ') || ''}
            onChange={(e) =>
              handleInputChange(
                'primaryKeys',
                e.target.value.split(',').map((s) => s.trim())
              )
            }
            className="w-full rounded border border-gray-300 px-3 py-2"
          />
        </div>
      )}

      {/* Relationship Properties */}
      {isRelationship(selectedComponent) && (
        <div className="space-y-3 pt-3">
          <h4 className="font-medium text-gray-700">Relationship Properties</h4>
          <label className="block text-sm font-medium text-gray-700">Cardinality</label>
          <select
            value={selectedComponent.cardinality || ''}
            onChange={(e) => handleInputChange('cardinality', e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2"
          >
            <option value="">Select</option>
            <option value="1:1">1:1</option>
            <option value="1:N">1:N</option>
            <option value="N:1">N:1</option>
            <option value="N:M">N:M</option>
          </select>
        </div>
      )}

      {/* Attribute Properties */}
      {isAttribute(selectedComponent) && (
        <div className="space-y-3 pt-3">
          <h4 className="font-medium text-gray-700">Attribute Properties</h4>

          {/* PK / Unique / FK */}
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={selectedComponent.isPrimaryKey || false}
              onChange={(e) => handleInputChange('isPrimaryKey', e.target.checked)}
            />
            <span className="text-sm text-gray-700">Primary Key</span>
          </label>

          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={selectedComponent.isUnique || false}
              onChange={(e) => handleInputChange('isUnique', e.target.checked)}
            />
            <span className="text-sm text-gray-700">Unique</span>
          </label>

          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={selectedComponent.isForeignKey || false}
              onChange={(e) => handleInputChange('isForeignKey', e.target.checked)}
            />
            <span className="text-sm text-gray-700">Foreign Key</span>
          </label>

          {/* Data Type */}
          <label className="block text-sm font-medium text-gray-700">Data Type</label>
          <select
            value={selectedComponent.dataType}
            onChange={(e) => handleInputChange('dataType', e.target.value)}
            className="w-full rounded border border-gray-300 px-3 py-2"
          >
            <option value="VARCHAR">VARCHAR</option>
            <option value="CHAR">CHAR</option>
            <option value="INT">INT</option>
            <option value="BIGINT">BIGINT</option>
            <option value="FLOAT">FLOAT</option>
            <option value="BOOLEAN">BOOLEAN</option>
            <option value="DATE">DATE</option>
            <option value="DATETIME">DATETIME</option>
            <option value="TEXT">TEXT</option>
          </select>

          {/* Length */}
          {(selectedComponent.dataType === 'VARCHAR' || selectedComponent.dataType === 'CHAR') && (
            <div>
              <label className="block text-sm font-medium text-gray-700">Length</label>
              <input
                type="number"
                value={selectedComponent.length || 255}
                onChange={(e) => handleInputChange('length', parseInt(e.target.value))}
                className="w-full rounded border border-gray-300 px-3 py-2"
              />
            </div>
          )}

          {/* Nullable */}
          <label className="block text-sm font-medium text-gray-700">Nullable</label>
          <select
            value={selectedComponent.isNullable ? 'true' : 'false'}
            onChange={(e) => handleInputChange('isNullable', e.target.value === 'true')}
            className="w-full rounded border border-gray-300 px-3 py-2"
          >
            <option value="false">NOT NULL</option>
            <option value="true">NULL</option>
          </select>

          {/* Default Value */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Default Value</label>
            <input
              type="text"
              value={selectedComponent.defaultValue || ''}
              onChange={(e) => handleInputChange('defaultValue', e.target.value)}
              className="w-full rounded border border-gray-300 px-3 py-2"
            />
          </div>

          {/* Auto Increment */}
          <label className="flex items-center space-x-2">
            <input
              type="checkbox"
              checked={selectedComponent.autoIncrement || false}
              onChange={(e) => handleInputChange('autoIncrement', e.target.checked)}
            />
            <span className="text-sm text-gray-700">Auto Increment</span>
          </label>

          {/* Check Constraint */}
          <div>
            <label className="block text-sm font-medium text-gray-700">Check Constraint</label>
            <input
              type="text"
              value={selectedComponent.checkConstraint || ''}
              onChange={(e) => handleInputChange('checkConstraint', e.target.value)}
              className="w-full rounded border border-gray-300 px-3 py-2"
            />
          </div>
        </div>
      )}
    </div>
  )
}

export default PropertiesPanel
