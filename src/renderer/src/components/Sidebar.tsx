import React, { useState } from 'react'
import { RxHamburgerMenu } from 'react-icons/rx'
import { IoMdArrowRoundBack } from 'react-icons/io'
import CreateDiagramModal from './modal/CreateDiagramModal'

interface SidebarProps {
  diagrams: { id: string; name: string }[]
  selectedId: string
  onSelect: (id: string) => void
  onAddDiagram: (name: string) => void
  project_name?: string
}

export function Sidebar({
  diagrams,
  selectedId,
  onSelect,
  project_name,
  onAddDiagram
}: SidebarProps): React.JSX.Element {
  const [open, setOpen] = useState(true)
  const [isModalOpen, setIsModalOpen] = useState(false)
  const handleNewDiagram = () => {
    setIsModalOpen(true)
  }

  const handleModalSubmit = (diagramData: { name: string }): void => {
    onAddDiagram(diagramData.name)
    setIsModalOpen(false)
  }

  return (
    <div className="flex-start flex">
      <button
        onClick={() => setOpen(!open)}
        className="flex-start flex cursor-pointer bg-zinc-800 p-3 text-white"
      >
        <RxHamburgerMenu />
      </button>
      {open && (
        <div className="h-screen w-60 bg-zinc-900 p-4 text-white">
          <div className="flex-start row-auto flex">
            <button
              onClick={() => (window.location.href = '/')}
              className="cursor-pointer px-1 pb-4 text-center text-lg transition-colors hover:text-gray-600"
            >
              <IoMdArrowRoundBack />
            </button>
            <h2 className="mb-4 text-lg font-bold">{project_name || 'Project'}</h2>
          </div>
          <div className="space-y-1">
            {diagrams.map((d) => (
              <button
                key={d.id}
                onClick={() => onSelect(d.id)}
                className={`block w-full cursor-pointer rounded px-3 py-2 text-left ${
                  d.id === selectedId ? 'bg-zinc-700 font-semibold' : 'hover:bg-zinc-800'
                }`}
              >
                {d.name}
              </button>
            ))}
            <button
              onClick={handleNewDiagram}
              className="mt-2 w-full cursor-pointer rounded px-3 py-2 text-left text-white hover:text-gray-300"
            >
              + New Diagram
            </button>
          </div>
        </div>
      )}
      <CreateDiagramModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleModalSubmit}
      />
    </div>
  )
}
