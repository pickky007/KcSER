import React from 'react'

interface ActionButtonProps {
  text: string
  onClick?: () => void
}

export function ActionButton({ text, onClick }: ActionButtonProps): React.JSX.Element {
  return (
    <button
      onClick={onClick}
      className="rounded-lg bg-purple-700 px-4 py-2 text-white hover:bg-purple-800"
    >
      {text}
    </button>
  )
}
