import { Project } from '@shared/models/project'
import { format, isValid } from 'date-fns'
import React from 'react'

interface ProjectCardProps {
  project: Project
  onClick?: () => void
}

export function ProjectCard({ project, onClick }: ProjectCardProps): React.JSX.Element {
  // Safely handle date formatting with validation
  const getFormattedDate = (dateString: string | undefined): string => {
    if (!dateString) return 'No date'

    const date = new Date(dateString)
    if (!isValid(date)) return 'Invalid date'

    return format(date, 'd MMM yyyy, HH:mm')
  }

  const formattedDate = getFormattedDate(project.createdAt)

  return (
    <div className="cursor-pointer border-b px-6 py-4 hover:bg-gray-100" onClick={onClick}>
      <div className="text-md font-semibold">{project.project_name}</div>
      <div className="text-sm text-gray-500">{project.description}</div>
      <div className="text-sm text-gray-400">{formattedDate}</div>
    </div>
  )
}
