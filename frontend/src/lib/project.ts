import { useParams } from 'react-router-dom'

export function projectApiPath(projectSlug: string, path: string): string {
  const slug = encodeURIComponent(projectSlug)
  return `/projects/${slug}${path}`
}

export function useProjectSlug(): string {
  const { projectSlug } = useParams()
  return projectSlug || 'default'
}

