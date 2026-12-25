import { describe, expect, it } from 'vitest'
import { createDefaultProject } from './defaults'
import { parseProjectFile } from './projectFile'

describe('project file import', () => {
  it('accepts a saved default project', () => {
    const result = parseProjectFile(JSON.stringify(createDefaultProject()))
    expect(result.ok).toBe(true)
    if (result.ok) expect(result.project.name).toBe('Untitled room')
  })

  it('rejects text that is not JSON', () => {
    expect(parseProjectFile('not a project')).toEqual({
      ok: false,
      error: 'The file could not be read as JSON.',
    })
  })

  it('rejects a file that is missing the room surfaces', () => {
    const project = createDefaultProject()
    const broken = { ...project, materials: { ...project.materials, floor: 'carpet_tile' } }
    expect(parseProjectFile(JSON.stringify(broken))).toEqual({
      ok: false,
      error: 'That file is not an AcoustaRoom project.',
    })
  })
})
