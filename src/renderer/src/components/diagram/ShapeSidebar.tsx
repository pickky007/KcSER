import React, { useState } from 'react'
import { IoIosSave } from 'react-icons/io'
import { FaRegFolderOpen } from 'react-icons/fa6'
import { TbFileTypeSql } from 'react-icons/tb'

interface BaseComponent {
  id: string
  name: string
  x: number
  y: number
  width: number
  height: number
}

interface Entity extends BaseComponent {
  type: 'entity'
  shape: 'rectangle'
  attributes: string[]
  primaryKey?: string
}

interface Relationship extends BaseComponent {
  type: 'relationship'
  shape: 'diamond'
  connectedEntities: string[]
  cardinality?: string
}

interface Attribute extends BaseComponent {
  type: 'attribute'
  shape: 'oval'
  dataType: string
  isPrimaryKey: boolean
  isMultiValue: boolean
  isDerived: boolean
  parentEntityId?: string
}

type DiagramComponent = Entity | Relationship | Attribute

interface Diagram {
  id: string
  name: string
  entities: Entity[]
  relationships: Relationship[]
  attributes: Attribute[]
}

interface SidebarProps {
  diagrams: Diagram[]
  selectedId: string
  onSelect: (id: string) => void
  selectedComponent: DiagramComponent | null
  onComponentUpdate: (component: DiagramComponent) => void
  onShapeDrag: (shapeType: string) => void
  onSave: () => void
  onLoad: () => void
  onTransform: () => void
}

export default function ShapeSidebar({
  diagrams,
  selectedId,
  onSelect,
  selectedComponent,
  onComponentUpdate,
  onShapeDrag,
  onSave,
  onLoad,
  onTransform
}: SidebarProps) {
  const [showModal, setShowModal] = useState(false)

  const handleEntityChange = (field: keyof Entity, value: string | boolean) => {
    if (selectedComponent) {
      onComponentUpdate({
        ...selectedComponent,
        [field]: value
      })
    }
  }

  const handleShapeMouseDown = (shapeType: string) => {
    onShapeDrag(shapeType)
  }

  const openModal = () => setShowModal(true)
  const closeModal = () => setShowModal(false)

  return (
    <div className="relative flex h-screen w-60 flex-col p-4">
      <div className="flex flex-row justify-between">
        {/* <h2 className="text-lg font-bold">Course</h2> */}
        <div className="flex-1"></div>
        <button
          onClick={onSave}
          className="cursor-pointer px-1 text-lg transition-colors hover:text-gray-600"
        >
          <IoIosSave />
        </button>

        <button
          onClick={onLoad}
          className="cursor-pointer px-1 text-lg transition-colors hover:text-gray-600"
        >
          <FaRegFolderOpen />
        </button>
        <button
          onClick={onTransform}
          className="cursor-pointer text-lg transition-colors hover:text-gray-600"
        >
          <TbFileTypeSql />
        </button>
      </div>

      <div className="mb-16 flex flex-grow flex-col overflow-y-auto">
        <div className="border-b border-gray-200 py-1 pb-4"></div>
        <div className="p-2">
          <h3 className="text-md mb-3 font-semibold">Shapes</h3>
          <div className="grid grid-cols-3 gap-2">
            <div
              className="flex h-12 cursor-pointer items-center justify-center"
              onMouseDown={() => handleShapeMouseDown('rectangle')}
            >
              <div className="h-6 w-8 border"></div>
            </div>

            {/* Diamond */}
            <div
              className="flex h-12 cursor-pointer items-center justify-center"
              onMouseDown={() => handleShapeMouseDown('diamond')}
            >
              <div className="h-6 w-6 rotate-45 transform border"></div>
            </div>

            {/* Oval */}
            <div
              className="flex h-12 cursor-pointer items-center justify-center"
              onMouseDown={() => handleShapeMouseDown('oval')}
            >
              <div className="h-6 w-8 rounded-full border"></div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
