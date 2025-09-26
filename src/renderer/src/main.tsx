import './assets/index.css'

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter, RouterProvider } from 'react-router'
import RootLayout from '@/components/layouts/RootLayout'
import ProjectList from './pages/ProjectList'
import ProjectDetail from './pages/ProjectDetail'

const router = createBrowserRouter([
  {
    path: '/',
    Component: ProjectList
  },
  {
    path: '/projects',
    Component: ProjectDetail
  }
])

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>
)
