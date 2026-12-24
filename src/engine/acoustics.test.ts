import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '../store/defaults'
import {
  computeAcousticReport,
  eyringRt60,
  findModeClusters,
  firstReflections,
  modeFrequency,
  roomModes,
  sabineRt60,
  sbirNotches,
  SPEED_OF_SOUND,
} from './acoustics'
import { optimizeTreatments, swapTreatment } from './optimizer'

describe('room modes', () => {
  it('matches the axial length mode c / 2L', () => {
    const frequency = modeFrequency(1, 0, 0, 5, 4, 2.6)
    expect(frequency).toBeCloseTo(SPEED_OF_SOUND / 10, 6)
  })

  it('classifies axial, tangential and oblique modes up to 300 Hz', () => {
    const modes = roomModes(5, 4, 2.6, 300)
    expect(modes.some((mode) => mode.modeClass === 'axial' && mode.energyWeight === 1)).toBe(true)
    expect(modes.some((mode) => mode.modeClass === 'tangential' && mode.energyWeight === 0.5)).toBe(true)
    expect(modes.some((mode) => mode.modeClass === 'oblique' && mode.energyWeight === 0.25)).toBe(true)
    expect(modes.every((mode) => mode.frequency <= 300)).toBe(true)
  })

  it('does not chain dense high-frequency modes into one cluster', () => {
    const clusters = findModeClusters(roomModes(5, 4, 2.6, 300), 8)
    expect(clusters.length).toBeGreaterThan(0)
    expect(clusters.every((cluster) => cluster.spreadHz <= Math.max(2, cluster.frequencies[0] * 0.08) + 0.05)).toBe(true)
    expect(Math.max(...clusters.map((cluster) => cluster.spreadHz))).toBeLessThan(40)
    expect(clusters.some((cluster) => cluster.frequencies.length > 80)).toBe(false)
  })
})

describe('reverberation', () => {
  it('computes Sabine RT60 from volume and absorption', () => {
    expect(sabineRt60(50, 20)).toBeCloseTo((0.161 * 50) / 20, 8)
  })

  it('computes Eyring RT60 and stays finite for a live room', () => {
    const rt = eyringRt60(52, 86.8, 18, 0.2)
    expect(rt).toBeGreaterThan(0)
    expect(Number.isFinite(rt)).toBe(true)
  })

  it('recomputes RT60 when the floor changes from hardwood to carpet', () => {
    const hard = createDefaultProject()
    const soft = createDefaultProject()
    soft.materials = { ...soft.materials, floor: 'carpet' }
    const hardRt = computeAcousticReport(hard, []).rt60.bands.find((band) => band.band === 1000)?.sabine ?? 0
    const softRt = computeAcousticReport(soft, []).rt60.bands.find((band) => band.band === 1000)?.sabine ?? 0
    expect(softRt).toBeLessThan(hardRt)
  })
})

describe('reflections and SBIR', () => {
  it('finds side-wall reflection points for the default speakers', () => {
    const reflections = firstReflections(createDefaultProject())
    expect(reflections.some((item) => item.speaker === 'left' && item.surface === 'left')).toBe(true)
    expect(reflections.some((item) => item.speaker === 'right' && item.surface === 'right')).toBe(true)
  })

  it('uses c / 4d for the front-wall notch', () => {
    const project = createDefaultProject()
    const left = project.anchors.find((anchor) => anchor.type === 'speaker_left')
    const notch = sbirNotches(project).find((item) => item.speaker === 'left' && item.boundary === 'front')
    expect(left).toBeTruthy()
    expect(notch?.notchHz).toBeCloseTo(SPEED_OF_SOUND / (4 * (left?.position.y ?? 1)), 6)
  })
})

describe('optimizer', () => {
  it('recommends bass traps and lowers low-frequency RT60', () => {
    const project = createDefaultProject()
    const plan = optimizeTreatments(project, { catalogMode: 'generic', furnitureAsTreatment: true })
    expect(plan.some((item) => item.kind === 'bass_trap')).toBe(true)
    expect(plan.every((item) => item.why.length > 20)).toBe(true)
    const before = computeAcousticReport(project, []).rt60.bands.find((band) => band.band === 125)?.sabine ?? 0
    const after = computeAcousticReport(project, plan).rt60.bands.find((band) => band.band === 125)?.sabine ?? 0
    expect(after).toBeLessThan(before)
  })

  it('swaps a broadband panel for a curtain', () => {
    const project = createDefaultProject()
    const panel = optimizeTreatments(project).find((item) => item.kind === 'broadband_panel')
    expect(panel).toBeTruthy()
    const swapped = swapTreatment(project, panel!, 'generic')
    expect(swapped.kind).toBe('curtain')
  })
})
