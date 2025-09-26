import { useState } from 'react'

interface CreateDiagramModalProps {
  isOpen: boolean
  onClose: () => void
  onSubmit: (diagramData: { name: string }) => void
}

export default function CreateDiagramModal({ isOpen, onClose, onSubmit }: CreateDiagramModalProps) {
  const [diagramName, setDiagramName] = useState('')

  const handleSubmit = () => {
    if (!diagramName.trim()) return

    onSubmit({ name: diagramName.trim() })

    setDiagramName('')
    onClose()
  }

  const handleClose = () => {
    setDiagramName('')
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="bg-opacity-50 fixed inset-0 z-50 flex items-center justify-center bg-black/40">
      <div className="relative w-96 rounded-lg bg-white p-6">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-xl font-bold text-gray-500 hover:text-gray-700"
        >
          ×
        </button>

        <h2 className="mb-6 text-center text-xl font-semibold">Create Diagram</h2>

        <div className="space-y-4">
          <input
            type="text"
            placeholder="Diagram name"
            value={diagramName}
            onChange={(e) => setDiagramName(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 focus:border-transparent focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />

          <div className="flex justify-center pt-4">
            <button
              onClick={handleSubmit}
              disabled={!diagramName.trim()}
              className="rounded-full bg-green-500 px-8 py-2 font-medium text-white hover:bg-green-600 disabled:cursor-not-allowed disabled:bg-gray-300"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
