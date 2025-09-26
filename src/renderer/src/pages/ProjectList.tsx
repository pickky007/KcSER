import { ProjectCard } from '@/components/ProjectCard'
import { ActionButton } from '@renderer/components/ActionButton'
import { JSX, useState } from 'react'
import { Project } from '@shared/models/project'
import { Link } from 'react-router'

function CreateProjectModal({
  isOpen,
  onClose,
  onSubmit
}: {
  isOpen: boolean
  onClose: () => void
  onSubmit: (projectData: { name: string; description: string; owner: string }) => void
}): JSX.Element {
  const [projectName, setProjectName] = useState('')
  const [description, setDescription] = useState('')
  const [owner, setOwner] = useState('')

  const handleSubmit = () => {
    if (!projectName.trim()) return

    onSubmit({
      name: projectName.trim(),
      description: description.trim(),
      owner: owner.trim()
    })

    setProjectName('')
    setDescription('')
    setOwner('')
    onClose()
  }

  const handleClose = () => {
    setProjectName('')
    setDescription('')
    setOwner('')
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="bg-opacity-50 fixed inset-0 z-50 flex items-center justify-center bg-black">
      <div className="relative w-96 rounded-lg bg-white p-6">
        <button
          onClick={handleClose}
          className="absolute top-4 right-4 text-xl font-bold text-gray-500 hover:text-gray-700"
        >
          ×
        </button>

        <h2 className="mb-6 text-center text-xl font-semibold">Create Project</h2>

        <div className="space-y-4">
          <input
            type="text"
            placeholder="Project name"
            value={projectName}
            onChange={(e) => setProjectName(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 focus:border-transparent focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />

          <textarea
            placeholder="Description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={4}
            className="w-full resize-none rounded-md border border-gray-300 px-3 py-2 focus:border-transparent focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />

          <input
            type="text"
            placeholder="Owner"
            value={owner}
            onChange={(e) => setOwner(e.target.value)}
            className="w-full rounded-md border border-gray-300 px-3 py-2 focus:border-transparent focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />

          <div className="flex justify-center pt-4">
            <button
              onClick={handleSubmit}
              disabled={!projectName.trim()}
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

function ProjectList(): React.JSX.Element {
  const [isModalOpen, setIsModalOpen] = useState(false)

  const [projects, setProjects] = useState<Project[]>([
    {
      id: 1,
      project_name: 'Course Management System',
      description: 'An online course management system for universities',
      createdAt: '2025-02-01T09:00:00',
      updatedAt: '2025-07-01T18:30:00',
      diagramData: {
        diagrams: [
          {
            id: '1',
            name: 'Main Diagram',
            entities: [
              {
                id: 'entity-1',
                type: 'entity' as const,
                name: 'Student',
                shape: 'rectangle' as const,
                x: 300,
                y: 200,
                width: 120,
                height: 70,
                attributes: [],
                primaryKey: undefined
              },
              {
                id: 'entity-2',
                type: 'entity' as const,
                name: 'Course',
                shape: 'rectangle' as const,
                x: 600,
                y: 200,
                width: 120,
                height: 70,
                attributes: [],
                primaryKey: undefined
              }
            ],
            relationships: [
              {
                id: 'rel-1',
                type: 'relationship' as const,
                name: 'Enrolls',
                shape: 'diamond' as const,
                x: 450,
                y: 200,
                width: 140,
                height: 100,
                connectedEntities: ['entity-1', 'entity-2'],
                cardinality: 'M:N'
              }
            ],
            attributes: [
              {
                id: 'attr-1',
                type: 'attribute' as const,
                name: 'student_id',
                shape: 'oval' as const,
                x: 200,
                y: 150,
                width: 100,
                height: 60,
                dataType: 'INT',
                isPrimaryKey: true,
                isMultiValue: false,
                isDerived: false,
                parentEntityId: 'entity-1'
              }
            ]
          },
          {
            id: '2',
            name: 'Empty Diagram',
            entities: [],
            relationships: [],
            attributes: []
          }
        ],
        connections: [
          {
            id: 'conn-1',
            startObjectId: 'entity-1',
            endObjectId: 'rel-1',
            startAnchor: { name: 'right', x: 420, y: 235 },
            endAnchor: { name: 'left', x: 450, y: 250 },
            points: [420, 235, 450, 250],
            stroke: 'black'
          },
          {
            id: 'conn-2',
            startObjectId: 'rel-1',
            endObjectId: 'entity-2',
            startAnchor: { name: 'right', x: 590, y: 250 },
            endAnchor: { name: 'left', x: 600, y: 235 },
            points: [590, 250, 600, 235],
            stroke: 'black'
          }
        ]
      }
    },

    {
      id: 2,
      project_name: 'Library Management System',
      description: 'A comprehensive library management system',
      createdAt: '2025-01-15T10:00:00',
      updatedAt: '2025-06-20T16:45:00',
      diagramData: {
        diagrams: [
          {
            id: '1',
            name: 'Just Books',
            entities: [
              {
                id: 'entity-lib-1',
                type: 'entity' as const,
                name: 'Book',
                shape: 'rectangle' as const,
                x: 400,
                y: 300,
                width: 120,
                height: 70,
                attributes: [],
                primaryKey: undefined
              }
            ],
            relationships: [],
            attributes: []
          }
        ],
        connections: []
      }
    }
  ])

  const handleNewProject = (): void => {
    setIsModalOpen(true)
  }

  const handleCreateProject = (projectData: {
    name: string
    description: string
    owner: string
  }) => {
    const now = new Date().toISOString()
    const newId = Math.max(...projects.map((p) => p.id)) + 1

    const newProject: Project = {
      id: newId,
      project_name: projectData.name,
      description: projectData.description,
      createdAt: now,
      updatedAt: now,
      diagramData: {
        diagrams: [],
        connections: []
      }
    }

    setProjects((prevProjects) => [...prevProjects, newProject])
  }

  return (
    <div className="p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold">DTools</h1>
        <ActionButton text="New project" onClick={handleNewProject} />
      </div>
      <div className="space-y-6 rounded bg-white px-30 py-20">
        {projects.map((project) => (
          <Link to="/projects" key={project.id} state={{ project }}>
            <ProjectCard project={project} />
          </Link>
        ))}
      </div>

      {/* Modal */}
      <CreateProjectModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSubmit={handleCreateProject}
      />
    </div>
  )
}

export default ProjectList
