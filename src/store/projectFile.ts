import type { ProjectState } from '../types/room'

const SURFACE_IDS = new Set(['drywall_studs', 'brick_concrete', 'plaster', 'hardwood', 'carpet', 'tile'])

export function isProject(value: unknown): value is ProjectState {
  if (!value || typeof value !== 'object') return false
  const project = value as ProjectState
  const materials = project.materials
  const walls = ['front', 'back', 'left', 'right', 'floor', 'ceiling'] as const
  return (
    project.version === 1 &&
    typeof project.dimensions?.length === 'number' &&
    typeof project.dimensions?.width === 'number' &&
    typeof project.dimensions?.height === 'number' &&
    Boolean(materials) &&
    walls.every((wall) => SURFACE_IDS.has(materials[wall])) &&
    Array.isArray(project.openings) &&
    Array.isArray(project.anchors) &&
    Array.isArray(project.treatments)
  )
}

export function parseProjectFile(raw: string): { ok: true; project: ProjectState } | { ok: false; error: string } {
  try {
    const parsed: unknown = JSON.parse(raw)
    if (!isProject(parsed)) return { ok: false, error: 'That file is not an AcoustaRoom project.' }
    return { ok: true, project: parsed }
  } catch {
    return { ok: false, error: 'The file could not be read as JSON.' }
  }
}
