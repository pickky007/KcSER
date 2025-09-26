import { Project } from '@shared/models/project'
import { format } from 'date-fns'
import React from 'react'

interface ProjectCardProps {
  project: Project
  onClick?: () => void
}

export function ProjectCard({ project, onClick }: ProjectCardProps): React.JSX.Element {
  const formattedDate = format(new Date(project.createdAt), 'd MMM yyyy, HH:mm')

  return (
    <div className="cursor-pointer border-b px-6 py-4 hover:bg-gray-100" onClick={onClick}>
      <div className="text-md font-semibold">{project.project_name}</div>
      <div className="text-sm text-gray-500">{project.description}</div>
      <div className="text-sm text-gray-400">{formattedDate}</div>
    </div>
  )
}
