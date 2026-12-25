import { describe, expect, it } from 'vitest'
import { computeAcousticReport } from '../engine/acoustics'
import { createDefaultProject } from '../store/defaults'
import { bassSummary, plainBandLabel, plainPlacement } from './plain'

describe('plain copy', () => {
  it('uses everyday band names', () => {
    expect(plainBandLabel(500)).toBe('Mids')
  })

  it('does not claim bass is fine when notes bunch up', () => {
    const report = computeAcousticReport(createDefaultProject(), [])
    const summary = bassSummary(report, true)
    if (report.modes.clusters.some((cluster) => cluster.centerHz <= 200) || report.modes.severity !== 'optimal') {
      expect(summary).toContain('uneven')
      expect(summary).not.toContain('reasonably spread out')
    }
  })

  it('rewrites technical placement notes', () => {
    expect(plainPlacement('Left wall. First reflection from the left speaker, 10.9 ms path.')).toContain('first bounces')
  })
})
