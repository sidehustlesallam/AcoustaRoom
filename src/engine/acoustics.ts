import { MATERIALS, absorptionAreaFromAlpha } from '../data/materials'
import { USE_CASE_PRESETS } from '../data/presets'
import type {
  AcousticReport,
  Anchor,
  BoltResult,
  BonelloResult,
  ModeAnalysis,
  ModeCluster,
  OctaveBand,
  OctaveValues,
  Opening,
  ProjectState,
  ReflectionPoint,
  RoomGeometry,
  RoomMode,
  Rt60BandResult,
  Rt60Result,
  SbirNotch,
  Severity,
  TreatmentItem,
  UseCaseId,
  Vec3,
  WallId,
} from '../types/room'
import { OCTAVE_BANDS } from '../types/room'

/** Speed of sound in dry air near 20 °C, metres per second. */
export const SPEED_OF_SOUND = 343

/**
 * Approximate energy air-absorption coefficients m (1/m) at 20 °C and 50% RH.
 * Added to Sabine/Eyring as 4 m V. Negligible at 63 Hz, material at 4 kHz.
 */
export const AIR_ABSORPTION_M: OctaveValues = {
  63: 0.0001,
  125: 0.0003,
  250: 0.0007,
  500: 0.0016,
  1000: 0.0036,
  2000: 0.0098,
  4000: 0.029,
}

export const MIN_DIM = 0.5
export const MAX_DIM = 30

export function clampDimension(value: number): number {
  if (!Number.isFinite(value)) return MIN_DIM
  return Math.min(MAX_DIM, Math.max(MIN_DIM, value))
}

export function emptyOctaves(fill = 0): OctaveValues {
  return { 63: fill, 125: fill, 250: fill, 500: fill, 1000: fill, 2000: fill, 4000: fill }
}

export function addOctaves(a: OctaveValues, b: OctaveValues): OctaveValues {
  const out = emptyOctaves()
  for (const band of OCTAVE_BANDS) out[band] = a[band] + b[band]
  return out
}

export function scaleOctaves(a: OctaveValues, factor: number): OctaveValues {
  const out = emptyOctaves()
  for (const band of OCTAVE_BANDS) out[band] = a[band] * factor
  return out
}

/** Rectangular room-mode frequency. Indices are non-negative integers, not all zero. */
export function modeFrequency(
  nx: number,
  ny: number,
  nz: number,
  length: number,
  width: number,
  height: number,
  speed = SPEED_OF_SOUND,
): number {
  return (
    (speed / 2) *
    Math.sqrt((nx / length) ** 2 + (ny / width) ** 2 + (nz / height) ** 2)
  )
}

export function classifyMode(nx: number, ny: number, nz: number): RoomMode['modeClass'] {
  const zeros = [nx, ny, nz].filter((n) => n === 0).length
  if (zeros === 2) return 'axial'
  if (zeros === 1) return 'tangential'
  return 'oblique'
}

export function modeEnergyWeight(modeClass: RoomMode['modeClass']): number {
  if (modeClass === 'axial') return 1
  if (modeClass === 'tangential') return 0.5
  return 0.25
}

/**
 * All rectangular modes up to `maxHz`.
 * Axial energy weight 1, tangential 0.5, oblique 0.25.
 */
export function roomModes(
  length: number,
  width: number,
  height: number,
  maxHz = 300,
  speed = SPEED_OF_SOUND,
): RoomMode[] {
  const L = clampDimension(length)
  const W = clampDimension(width)
  const H = clampDimension(height)
  const maxN = (dim: number) => Math.ceil((2 * maxHz * dim) / speed) + 1
  const modes: RoomMode[] = []
  for (let nx = 0; nx <= maxN(L); nx += 1) {
    for (let ny = 0; ny <= maxN(W); ny += 1) {
      for (let nz = 0; nz <= maxN(H); nz += 1) {
        if (nx === 0 && ny === 0 && nz === 0) continue
        const frequency = modeFrequency(nx, ny, nz, L, W, H, speed)
        if (frequency > maxHz) continue
        const modeClass = classifyMode(nx, ny, nz)
        modes.push({
          nx,
          ny,
          nz,
          frequency,
          modeClass,
          energyWeight: modeEnergyWeight(modeClass),
        })
      }
    }
  }
  return modes.sort((a, b) => a.frequency - b.frequency || a.nx - b.nx)
}

function thirdOctaveCenters(minHz: number, maxHz: number): number[] {
  const centers: number[] = []
  let freq = 20
  while (freq < minHz) freq *= 2 ** (1 / 3)
  while (freq <= maxHz * 1.01) {
    centers.push(freq)
    freq *= 2 ** (1 / 3)
  }
  return centers
}

/** Bonello criterion: 1/3-octave mode counts should not fall as frequency rises, and sparse bands should not contain coincident modes. */
export function bonelloCheck(modes: RoomMode[], maxHz = 200): BonelloResult {
  const centers = thirdOctaveCenters(25, maxHz)
  const bands = centers.map((centerHz) => {
    const low = centerHz / 2 ** (1 / 6)
    const high = centerHz * 2 ** (1 / 6)
    const inBand = modes.filter((mode) => mode.frequency >= low && mode.frequency < high)
    let coincident = false
    for (let i = 0; i < inBand.length; i += 1) {
      for (let j = i + 1; j < inBand.length; j += 1) {
        if (Math.abs(inBand[i].frequency - inBand[j].frequency) <= 1) coincident = true
      }
    }
    return { centerHz, modeCount: inBand.length, coincident }
  })

  const notes: string[] = []
  let passed = true
  for (let i = 1; i < bands.length; i += 1) {
    if (bands[i].modeCount < bands[i - 1].modeCount && bands[i - 1].modeCount > 0) {
      passed = false
      notes.push(
        `Mode count falls from ${bands[i - 1].modeCount} near ${bands[i - 1].centerHz.toFixed(0)} Hz to ${bands[i].modeCount} near ${bands[i].centerHz.toFixed(0)} Hz.`,
      )
    }
  }
  for (const band of bands) {
    if (band.coincident && band.modeCount < 5) {
      passed = false
      notes.push(
        `Coincident modes near ${band.centerHz.toFixed(0)} Hz with only ${band.modeCount} modes in that third-octave band.`,
      )
    }
  }
  if (passed) notes.push('Mode counts rise or hold steady through the third-octave bands, and no sparse band contains coincident modes.')
  return { passed, bands, notes }
}

/**
 * Approximate Bolt region for a rectangular room, height-normalised, with the
 * longer plan dimension as length. Vertices follow the published Bolt chart.
 */
const BOLT_POLYGON: Array<[number, number]> = [
  [1.15, 1.15],
  [1.45, 1.15],
  [1.9, 1.3],
  [2.1, 1.45],
  [2.1, 1.7],
  [1.7, 2.05],
  [1.35, 1.7],
  [1.15, 1.4],
]

function pointInPolygon(x: number, y: number, polygon: Array<[number, number]>): boolean {
  let inside = false
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i, i += 1) {
    const [xi, yi] = polygon[i]
    const [xj, yj] = polygon[j]
    const intersect = yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi
    if (intersect) inside = !inside
  }
  return inside
}

export function boltAreaCheck(length: number, width: number, height: number): BoltResult {
  const longSide = Math.max(length, width)
  const shortSide = Math.min(length, width)
  const H = clampDimension(height)
  const lengthOverHeight = longSide / H
  const widthOverHeight = shortSide / H
  const insideBoltArea = pointInPolygon(lengthOverHeight, widthOverHeight, BOLT_POLYGON)
  const notes = insideBoltArea
    ? `Length/height ${lengthOverHeight.toFixed(2)} and width/height ${widthOverHeight.toFixed(2)} sit inside the approximate Bolt region.`
    : `Length/height ${lengthOverHeight.toFixed(2)} and width/height ${widthOverHeight.toFixed(2)} sit outside the approximate Bolt region, so low-frequency spacing is likely to be uneven.`
  return { lengthOverHeight, widthOverHeight, insideBoltArea, notes }
}

export function findModeClusters(modes: RoomMode[], variancePercent: number): ModeCluster[] {
  const clusters: ModeCluster[] = []
  let index = 0
  while (index < modes.length) {
    const group = [modes[index]]
    let cursor = index + 1
    while (cursor < modes.length) {
      const next = modes[cursor]
      const lowest = group[0].frequency
      // Keep a cluster tight around its lowest mode. Chaining neighbour-to-neighbour
      // gaps would otherwise merge the dense high-frequency modes into one group.
      const allowedSpread = Math.max(2, (lowest * variancePercent) / 100)
      if (next.frequency - lowest <= allowedSpread) {
        group.push(next)
        cursor += 1
      } else {
        break
      }
    }
    if (group.length >= 2) {
      const frequencies = group.map((mode) => mode.frequency)
      const spreadHz = frequencies[frequencies.length - 1] - frequencies[0]
      const severity: Severity = group.length >= 4 || spreadHz < 3 ? 'severe' : 'moderate'
      clusters.push({
        frequencies,
        centerHz: frequencies.reduce((sum, value) => sum + value, 0) / frequencies.length,
        spreadHz,
        severity,
      })
    }
    index = cursor
  }
  return clusters
}

export function stackedAxialModes(modes: RoomMode[]): number[] {
  const axial = modes.filter((mode) => mode.modeClass === 'axial')
  const stacked: number[] = []
  for (let i = 0; i < axial.length; i += 1) {
    for (let j = i + 1; j < axial.length; j += 1) {
      const a = axial[i]
      const b = axial[j]
      if (Math.abs(a.frequency - b.frequency) <= 2) {
        stacked.push((a.frequency + b.frequency) / 2)
      }
    }
  }
  return [...new Set(stacked.map((value) => Math.round(value * 10) / 10))]
}

export function schroederFrequency(rt60Mid: number, volume: number): number | null {
  if (!(rt60Mid > 0) || !(volume > 0) || !Number.isFinite(rt60Mid)) return null
  return 2000 * Math.sqrt(rt60Mid / volume)
}

function openingArea(opening: Opening): number {
  return Math.max(0, opening.width) * Math.max(0, opening.height)
}

function wallSpan(wall: Opening['wall'], length: number, width: number): number {
  return wall === 'front' || wall === 'back' ? width : length
}

export function computeGeometry(project: ProjectState): RoomGeometry {
  const length = clampDimension(project.dimensions.length)
  const width = clampDimension(project.dimensions.width)
  const height = clampDimension(project.dimensions.height)
  const params = project.shapeParams

  let floorArea = length * width
  let ceilingArea = length * width
  let meanHeight = height
  let frontArea = width * height
  let backArea = width * height
  let leftArea = length * height
  let rightArea = length * height
  let boundingLength = length

  if (project.shape === 'l_shape') {
    const cutLength = Math.min(length * 0.8, Math.max(0.3, params.cutLength))
    const cutWidth = Math.min(width * 0.8, Math.max(0.3, params.cutWidth))
    floorArea = length * width - cutLength * cutWidth
    ceilingArea = floorArea
    // A single rectangular corner cut leaves the outer perimeter unchanged.
    frontArea = width * height
    backArea = (width - cutWidth) * height
    leftArea = length * height
    rightArea = (length - cutLength) * height
    // Inner step faces restore the wall area removed from the back and right walls.
    backArea += cutWidth * height
    rightArea += cutLength * height
  } else if (project.shape === 'alcove') {
    const alcoveWidth = Math.min(width * 0.9, Math.max(0.4, params.alcoveWidth))
    const alcoveDepth = Math.min(4, Math.max(0.3, params.alcoveDepth))
    floorArea = length * width + alcoveWidth * alcoveDepth
    ceilingArea = floorArea
    boundingLength = length + alcoveDepth
    backArea = (width - alcoveWidth) * height + alcoveWidth * height
    leftArea = length * height + alcoveDepth * height
    rightArea = length * height + alcoveDepth * height
    frontArea = width * height
  } else if (project.shape === 'sloped') {
    const rearHeight = clampDimension(params.rearHeight)
    meanHeight = (height + rearHeight) / 2
    const rise = rearHeight - height
    ceilingArea = width * Math.sqrt(length * length + rise * rise)
    floorArea = length * width
    frontArea = width * height
    backArea = width * rearHeight
    leftArea = length * meanHeight
    rightArea = length * meanHeight
  }

  const wallAreas: Record<WallId, number> = {
    front: frontArea,
    back: backArea,
    left: leftArea,
    right: rightArea,
    floor: floorArea,
    ceiling: ceilingArea,
  }

  for (const opening of project.openings) {
    const span = wallSpan(opening.wall, boundingLength, width)
    const area = Math.min(openingArea(opening), Math.max(0, wallAreas[opening.wall] - 0.05))
    if (opening.offset < 0 || opening.offset > span) continue
    wallAreas[opening.wall] = Math.max(0, wallAreas[opening.wall] - area)
  }

  const volume = floorArea * meanHeight
  const surfaceArea =
    wallAreas.front + wallAreas.back + wallAreas.left + wallAreas.right + wallAreas.floor + wallAreas.ceiling

  return {
    volume,
    floorArea,
    ceilingArea,
    surfaceArea,
    wallAreas,
    boundingLength,
    boundingWidth: width,
    meanHeight,
  }
}

function severityForRt(rt: number, target: number, tolerance: number): Severity {
  if (!Number.isFinite(rt)) return 'severe'
  const delta = Math.abs(rt - target)
  if (delta <= tolerance) return 'optimal'
  if (delta <= tolerance * 2) return 'moderate'
  return 'severe'
}

interface AbsorptionBuild {
  areaByBand: OctaveValues
  notes: string[]
}

function anchorAbsorption(anchor: Anchor): OctaveValues | null {
  const plan = Math.max(0.05, anchor.width) * Math.max(0.05, anchor.depth)
  const face = Math.max(0.05, anchor.width) * Math.max(0.05, anchor.height)
  switch (anchor.type) {
    case 'sofa':
    case 'sofa_seat':
      return absorptionAreaFromAlpha(MATERIALS.sofa.alpha, plan)
    case 'bookshelf':
      return absorptionAreaFromAlpha(MATERIALS.bookshelf.alpha, face)
    case 'wardrobe':
      return absorptionAreaFromAlpha(MATERIALS.wardrobe.alpha, face)
    case 'curtains':
      return absorptionAreaFromAlpha(MATERIALS.heavy_curtains.alpha, face)
    case 'desk':
      return absorptionAreaFromAlpha(MATERIALS.hardwood.alpha, plan * 0.4)
    default:
      return null
  }
}

export function collectAbsorption(
  project: ProjectState,
  treatments: TreatmentItem[],
): AbsorptionBuild {
  const geometry = computeGeometry(project)
  const areaByBand = emptyOctaves()
  const notes: string[] = []

  const walls: WallId[] = ['front', 'back', 'left', 'right', 'floor', 'ceiling']
  for (const wall of walls) {
    const material = MATERIALS[project.materials[wall]]
    const contribution = absorptionAreaFromAlpha(material.alpha, geometry.wallAreas[wall])
    for (const band of OCTAVE_BANDS) areaByBand[band] += contribution[band]
  }

  for (const opening of project.openings) {
    const material = opening.type === 'window' ? MATERIALS.glass_window : MATERIALS.wood_door
    const contribution = absorptionAreaFromAlpha(material.alpha, openingArea(opening))
    for (const band of OCTAVE_BANDS) areaByBand[band] += contribution[band]
  }

  const rugAnchors = project.anchors.filter((anchor) => anchor.type === 'rug')
  for (const anchor of project.anchors) {
    if (anchor.type === 'rug') continue
    const contribution = anchorAbsorption(anchor)
    if (!contribution) continue
    for (const band of OCTAVE_BANDS) areaByBand[band] += contribution[band]
  }

  const coverFloor = (area: number, alpha: OctaveValues) => {
    const covered = Math.min(area, geometry.floorArea)
    const floorAlpha = MATERIALS[project.materials.floor].alpha
    for (const band of OCTAVE_BANDS) {
      areaByBand[band] += covered * (alpha[band] - floorAlpha[band])
    }
  }

  for (const rug of rugAnchors) {
    coverFloor(rug.width * rug.depth, MATERIALS.thick_rug.alpha)
  }

  for (const treatment of treatments) {
    const qty = Math.max(1, treatment.quantity)
    if (treatment.kind === 'rug') {
      coverFloor(treatment.width * treatment.height * qty, MATERIALS.thick_rug.alpha)
      continue
    }
    if (treatment.kind === 'curtain' && treatment.wall !== 'corner') {
      const area = treatment.width * treatment.height * qty
      const curtain = MATERIALS.heavy_curtains.alpha
      for (const band of OCTAVE_BANDS) {
        // Curtain hangs in front of the opening: add curtain absorption and keep the glass.
        areaByBand[band] += area * curtain[band]
      }
      continue
    }

    const face = treatment.width * treatment.height * qty
    const wallMaterial =
      treatment.wall === 'corner' || treatment.wall === 'floor'
        ? MATERIALS[project.materials.front]
        : MATERIALS[project.materials[treatment.wall]]
    for (const band of OCTAVE_BANDS) {
      const added = treatment.absorptionArea[band] * qty
      const displaced = face * wallMaterial.alpha[band]
      areaByBand[band] += Math.max(0, added - displaced)
    }
  }

  if (geometry.volume < 8) notes.push('Room volume is very small; RT60 formulas become less reliable below about 8 m³.')
  if (geometry.meanHeight > 4.5) notes.push('Ceiling is unusually tall; vertical modes and the ceiling bounce will dominate the result.')

  return { areaByBand, notes }
}

export function sabineRt60(volume: number, absorptionArea: number): number {
  if (!(absorptionArea > 0) || !(volume > 0)) return Number.POSITIVE_INFINITY
  return (0.161 * volume) / absorptionArea
}

export function eyringRt60(volume: number, surfaceArea: number, absorptionArea: number, airTerm: number): number {
  if (!(volume > 0) || !(surfaceArea > 0)) return Number.POSITIVE_INFINITY
  const meanAlpha = Math.min(0.99, Math.max(0, absorptionArea / surfaceArea))
  const denom = -surfaceArea * Math.log(1 - meanAlpha) + airTerm
  if (!(denom > 0)) return Number.POSITIVE_INFINITY
  return (0.161 * volume) / denom
}

export function computeRt60(
  project: ProjectState,
  treatments: TreatmentItem[],
  useCase: UseCaseId = project.useCase,
): Rt60Result {
  const geometry = computeGeometry(project)
  const preset = USE_CASE_PRESETS[useCase]
  const { areaByBand, notes } = collectAbsorption(project, treatments)
  const bands: Rt60BandResult[] = OCTAVE_BANDS.map((band) => {
    const air = 4 * AIR_ABSORPTION_M[band] * geometry.volume
    const absorptionArea = areaByBand[band] + air
    const sabine = sabineRt60(geometry.volume, absorptionArea)
    const eyring = eyringRt60(geometry.volume, geometry.surfaceArea, areaByBand[band], air)
    const target = preset.targetRt60[band]
    const tolerance = preset.targetTolerance[band]
    return {
      band,
      sabine,
      eyring,
      absorptionArea,
      meanAlpha: geometry.surfaceArea > 0 ? areaByBand[band] / geometry.surfaceArea : 0,
      target,
      tolerance,
      severity: severityForRt(sabine, target, tolerance),
    }
  })

  const formulaNotes = [
    'Sabine: T = 0.161 V / A, with A the total absorption area including air.',
    'Eyring: T = 0.161 V / (−S ln(1 − ā) + 4 m V), with ā clamped at 0.99.',
    ...notes,
  ]
  return {
    volume: geometry.volume,
    surfaceArea: geometry.surfaceArea,
    bands,
    formulaNotes,
  }
}

function findAnchor(project: ProjectState, type: Anchor['type']): Anchor | undefined {
  return project.anchors.find((anchor) => anchor.type === type)
}

function wallPlanePoint(
  wall: WallId,
  speaker: Vec3,
  listener: Vec3,
  length: number,
  width: number,
  height: number,
): Vec3 | null {
  // Mirror the listener through the chosen plane, then intersect the speaker→image line with that plane.
  let image: Vec3
  if (wall === 'left') image = { x: -listener.x, y: listener.y, z: listener.z }
  else if (wall === 'right') image = { x: 2 * width - listener.x, y: listener.y, z: listener.z }
  else if (wall === 'front') image = { x: listener.x, y: -listener.y, z: listener.z }
  else if (wall === 'back') image = { x: listener.x, y: 2 * length - listener.y, z: listener.z }
  else if (wall === 'floor') image = { x: listener.x, y: listener.y, z: -listener.z }
  else image = { x: listener.x, y: listener.y, z: 2 * height - listener.z }

  const dx = image.x - speaker.x
  const dy = image.y - speaker.y
  const dz = image.z - speaker.z

  let t: number | null = null
  if (wall === 'left' && dx !== 0) t = (0 - speaker.x) / dx
  if (wall === 'right' && dx !== 0) t = (width - speaker.x) / dx
  if (wall === 'front' && dy !== 0) t = (0 - speaker.y) / dy
  if (wall === 'back' && dy !== 0) t = (length - speaker.y) / dy
  if (wall === 'floor' && dz !== 0) t = (0 - speaker.z) / dz
  if (wall === 'ceiling' && dz !== 0) t = (height - speaker.z) / dz
  if (t === null || t <= 0 || t >= 1) return null

  const point = {
    x: speaker.x + dx * t,
    y: speaker.y + dy * t,
    z: speaker.z + dz * t,
  }
  const eps = 1e-4
  if (point.x < -eps || point.x > width + eps) return null
  if (point.y < -eps || point.y > length + eps) return null
  if (point.z < -eps || point.z > height + eps) return null
  return {
    x: Math.min(width, Math.max(0, point.x)),
    y: Math.min(length, Math.max(0, point.y)),
    z: Math.min(height, Math.max(0, point.z)),
  }
}

export function firstReflections(project: ProjectState): ReflectionPoint[] {
  const left = findAnchor(project, 'speaker_left')
  const right = findAnchor(project, 'speaker_right')
  const listener = findAnchor(project, 'listening')
  if (!left || !right || !listener) return []

  const length = clampDimension(project.dimensions.length)
  const width = clampDimension(project.dimensions.width)
  const height = project.shape === 'sloped' ? computeGeometry(project).meanHeight : clampDimension(project.dimensions.height)
  const surfaces: WallId[] = ['left', 'right', 'front', 'back', 'floor', 'ceiling']
  const results: ReflectionPoint[] = []

  const speakers: Array<{ id: 'left' | 'right'; anchor: Anchor }> = [
    { id: 'left', anchor: left },
    { id: 'right', anchor: right },
  ]

  for (const speaker of speakers) {
    for (const surface of surfaces) {
      const point = wallPlanePoint(surface, speaker.anchor.position, listener.position, length, width, height)
      if (!point) continue
      const toWall = Math.hypot(
        point.x - speaker.anchor.position.x,
        point.y - speaker.anchor.position.y,
        point.z - speaker.anchor.position.z,
      )
      const toEar = Math.hypot(
        listener.position.x - point.x,
        listener.position.y - point.y,
        listener.position.z - point.z,
      )
      const pathLength = toWall + toEar
      results.push({
        speaker: speaker.id,
        surface,
        point,
        pathLength,
        delayMs: (pathLength / SPEED_OF_SOUND) * 1000,
      })
    }
  }
  return results
}

function distanceToBoundary(position: Vec3, boundary: SbirNotch['boundary'], width: number, height: number): number {
  if (boundary === 'front') return Math.abs(position.y)
  if (boundary === 'left') return Math.abs(position.x)
  if (boundary === 'right') return Math.abs(width - position.x)
  if (boundary === 'floor') return Math.abs(position.z)
  return Math.abs(height - position.z)
}

export function sbirNotches(project: ProjectState): SbirNotch[] {
  const width = clampDimension(project.dimensions.width)
  const height = clampDimension(project.dimensions.height)
  const sources: Array<{ id: SbirNotch['speaker']; anchor: Anchor | undefined }> = [
    { id: 'left', anchor: findAnchor(project, 'speaker_left') },
    { id: 'right', anchor: findAnchor(project, 'speaker_right') },
    { id: 'subwoofer', anchor: findAnchor(project, 'subwoofer') },
  ]
  const notches: SbirNotch[] = []
  for (const source of sources) {
    if (!source.anchor) continue
    const boundaries: SbirNotch['boundary'][] =
      source.id === 'left'
        ? ['front', 'left', 'ceiling', 'floor']
        : source.id === 'right'
          ? ['front', 'right', 'ceiling', 'floor']
          : ['front', 'left', 'floor']
    for (const boundary of boundaries) {
      const distanceM = distanceToBoundary(source.anchor.position, boundary, width, height)
      if (distanceM < 0.05) continue
      const notchHz = SPEED_OF_SOUND / (4 * distanceM)
      const severity: Severity = notchHz >= 60 && notchHz <= 250 ? 'severe' : notchHz < 400 ? 'moderate' : 'optimal'
      notches.push({ speaker: source.id, boundary, distanceM, notchHz, severity })
    }
  }
  return notches
}

export function analyzeModes(project: ProjectState, midRt60: number | null): ModeAnalysis {
  const geometry = computeGeometry(project)
  const length = geometry.boundingLength
  const width = geometry.boundingWidth
  const height = geometry.meanHeight
  const modes = roomModes(length, width, height, 300)
  const preset = USE_CASE_PRESETS[project.useCase]
  const clusters = findModeClusters(modes, preset.modalVariancePercent)
  const stacked = stackedAxialModes(modes)
  const bonello = bonelloCheck(modes)
  const bolt = boltAreaCheck(length, width, height)
  const severeClusters = clusters.filter((cluster) => cluster.severity === 'severe').length
  let severity: Severity = 'optimal'
  if (!bonello.passed || stacked.length > 0 || severeClusters > 0 || !bolt.insideBoltArea) severity = 'moderate'
  if (severeClusters > 0 || stacked.length >= 2 || (!bonello.passed && !bolt.insideBoltArea)) severity = 'severe'

  return {
    modes,
    clusters,
    stackedAxialHz: stacked,
    bonello,
    bolt,
    schroederHz: midRt60 === null ? null : schroederFrequency(midRt60, geometry.volume),
    model: project.shape === 'rectangular' ? 'rectangular' : 'rectangular-approximation',
    severity,
  }
}

export function missingAcousticAnchors(project: ProjectState): string[] {
  const missing: string[] = []
  if (!findAnchor(project, 'listening')) missing.push('listening position')
  if (!findAnchor(project, 'speaker_left')) missing.push('left speaker')
  if (!findAnchor(project, 'speaker_right')) missing.push('right speaker')
  return missing
}

export function computeAcousticReport(project: ProjectState, treatments: TreatmentItem[] = project.treatments): AcousticReport {
  const geometry = computeGeometry(project)
  const rt60 = computeRt60(project, treatments)
  const mid = rt60.bands.find((band) => band.band === 500)?.sabine ?? null
  const modes = analyzeModes(project, mid !== null && Number.isFinite(mid) ? mid : null)
  const warnings = [...rt60.formulaNotes.filter((note) => !note.startsWith('Sabine') && !note.startsWith('Eyring'))]
  if (project.shape !== 'rectangular') {
    warnings.push('Room modes use a rectangular approximation of the bounding length, width and mean height. RT60 uses the true volume and surface area.')
  }
  const missing = missingAcousticAnchors(project)
  if (missing.length > 0) {
    warnings.push(`Place the ${missing.join(', ')} to calculate first reflections.`)
  }
  return {
    geometry,
    modes,
    rt60,
    reflections: firstReflections(project),
    sbir: sbirNotches(project),
    missingAnchors: missing,
    warnings,
  }
}

export function bandSeveritySummary(bands: Rt60BandResult[]): Severity {
  if (bands.some((band) => band.severity === 'severe')) return 'severe'
  if (bands.some((band) => band.severity === 'moderate')) return 'moderate'
  return 'optimal'
}

export function formatHz(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} Hz`
}

export function formatSeconds(value: number): string {
  if (!Number.isFinite(value)) return '—'
  return `${value.toFixed(2)} s`
}

export function octaveLabel(band: OctaveBand): string {
  return band >= 1000 ? `${band / 1000} kHz` : `${band} Hz`
}
