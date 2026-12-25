import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../store/defaults'
import { optimizeTreatments } from './optimizer'

describe('treatment ids', () => {
  it('keeps the same ids when the same room is optimized twice', () => {
    const project = createDefaultProject()
    const first = optimizeTreatments(project).map((item) => item.id)
    const second = optimizeTreatments(project).map((item) => item.id)
    expect(first.length).toBeGreaterThan(0)
    expect(second).toEqual(first)
  })
})
