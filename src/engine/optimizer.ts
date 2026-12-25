import { MATERIALS, absorptionAreaFromAlpha, brandedById } from '../data/materials'
import { USE_CASE_PRESETS } from '../data/presets'
import type {
  Anchor,
  CatalogMode,
  Opening,
  ProjectState,
  TreatmentItem,
  TreatmentKind,
  Vec3,
  WallId,
} from '../types/room'
import {
  SPEED_OF_SOUND,
  collectAbsorption,
  computeAcousticReport,
  computeGeometry,
  firstReflections,
  formatHz,
} from './acoustics'
import { formatLength } from '../utils/units'

export interface OptimizeOptions {
  catalogMode?: CatalogMode
  furnitureAsTreatment?: boolean
}

function stableTreatmentId(kind: string, wall: string, position: Vec3, extra: string): string {
  const raw = `${kind}-${wall}-${position.x.toFixed(2)}-${position.y.toFixed(2)}-${position.z.toFixed(2)}-${extra}`
  return raw.toLowerCase().replace(/[^a-z0-9.-]+/g, '-').replace(/-+/g, '-')
}

function faceArea(width: number, height: number, alphaKey: keyof typeof MATERIALS): TreatmentItem['absorptionArea'] {
  return absorptionAreaFromAlpha(MATERIALS[alphaKey].alpha, width * height)
}

function brandedArea(id: string, fallback: TreatmentItem['absorptionArea']): TreatmentItem['absorptionArea'] {
  return brandedById(id)?.absorptionArea ?? fallback
}

function wallLength(wall: WallId, project: ProjectState): number {
  const geometry = computeGeometry(project)
  if (wall === 'front' || wall === 'back') return geometry.boundingWidth
  if (wall === 'left' || wall === 'right') return geometry.boundingLength
  return geometry.boundingLength
}

function clampOnWall(value: number, span: number, size: number): number {
  const half = size / 2
  return Math.min(span - half, Math.max(half, value))
}

function placementText(project: ProjectState, wall: TreatmentItem['wall'], position: Vec3, extra: string): string {
  const units = project.units
  if (wall === 'corner') return extra
  if (wall === 'ceiling') {
    return `Ceiling, ${formatLength(position.x, units)} from the left wall and ${formatLength(position.y, units)} from the front wall`
  }
  if (wall === 'floor') {
    return `Floor, centred ${formatLength(position.x, units)} from the left wall and ${formatLength(position.y, units)} from the front wall`
  }
  const along = wall === 'front' || wall === 'back' ? position.x : position.y
  const height = position.z
  return `${capitalize(wall)} wall, ${formatLength(along, units)} along the wall, centre ${formatLength(height, units)} above the floor. ${extra}`.trim()
}

function capitalize(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1)
}

function makeTreatment(
  project: ProjectState,
  partial: Omit<TreatmentItem, 'id' | 'why' | 'placement'> & { placementExtra?: string },
): TreatmentItem {
  return {
    ...partial,
    id: stableTreatmentId(partial.kind, partial.wall, partial.position, partial.placementExtra ?? partial.catalogId),
    placement: placementText(project, partial.wall, partial.position, partial.placementExtra ?? ''),
    why: '',
  }
}

function lowBandNeedsHelp(project: ProjectState): boolean {
  const report = computeAcousticReport(project, [])
  const low = report.rt60.bands.filter((band) => band.band === 63 || band.band === 125)
  const rtHigh = low.some((band) => band.sabine > band.target + band.tolerance)
  return rtHigh || report.modes.severity !== 'optimal' || report.modes.clusters.length > 0
}

function hardFloor(project: ProjectState): boolean {
  return project.materials.floor === 'hardwood' || project.materials.floor === 'tile' || project.materials.floor === 'brick_concrete'
}

function windowOpenings(project: ProjectState): Opening[] {
  return project.openings.filter((opening) => opening.type === 'window')
}

/**
 * Deterministic treatment plan.
 * Order: corner bass control, window curtains, floor rug, first-reflection panels,
 * then rear-wall diffusion or absorption.
 */
export function optimizeTreatments(project: ProjectState, options: OptimizeOptions = {}): TreatmentItem[] {
  const catalogMode = options.catalogMode ?? project.catalogMode
  const furnitureOk = options.furnitureAsTreatment ?? true
  const preset = USE_CASE_PRESETS[project.useCase]
  const geometry = computeGeometry(project)
  const length = geometry.boundingLength
  const width = geometry.boundingWidth
  const height = geometry.meanHeight
  const items: TreatmentItem[] = []

  const needsBass = lowBandNeedsHelp(project)
  const trapHeight = Math.min(height, Math.max(1.2, height))
  const trapFace = 0.4
  const corners: Array<{ name: string; x: number; y: number }> = [
    { name: 'Front-left corner, floor to ceiling', x: 0, y: 0 },
    { name: 'Front-right corner, floor to ceiling', x: width, y: 0 },
    { name: 'Rear-left corner, floor to ceiling', x: 0, y: length },
    { name: 'Rear-right corner, floor to ceiling', x: width, y: length },
  ]

  if (needsBass) {
    const severe = computeAcousticReport(project, []).modes.severity === 'severe'
    const chosen = severe ? corners : corners.slice(0, 2)
    for (const corner of chosen) {
      const genericArea = faceArea(trapFace, trapHeight, 'corner_bass_trap')
      const branded = catalogMode === 'branded'
      items.push(
        makeTreatment(project, {
          kind: 'bass_trap',
          catalogId: branded ? 'gik-tritrap' : 'generic-corner-trap',
          name: branded
            ? 'GIK Acoustics Tri-Trap (reference spec), stacked floor to ceiling'
            : `Porous corner bass trap, ${Math.round(trapFace * 1000)} mm faces, floor to ceiling`,
          quantity: branded ? Math.max(1, Math.ceil(trapHeight / 1.22)) : 1,
          width: trapFace,
          height: trapHeight,
          depth: 0.4,
          position: { x: corner.x, y: corner.y, z: trapHeight / 2 },
          wall: 'corner',
          absorptionArea: branded ? brandedArea('gik-tritrap', genericArea) : genericArea,
          placementExtra: corner.name,
        }),
      )
    }
  }

  if (furnitureOk) {
    for (const window of windowOpenings(project)) {
      const curtainWidth = Math.min(wallLength(window.wall, project) - 0.05, window.width + 0.3)
      const curtainHeight = Math.min(height - 0.05, window.height + window.sill + 0.15)
      const along = clampOnWall(window.offset, wallLength(window.wall, project), curtainWidth)
      const position = wallPoint(window.wall, along, curtainHeight / 2, length, width)
      const area = faceArea(curtainWidth, curtainHeight, 'heavy_curtains')
      items.push(
        makeTreatment(project, {
          kind: 'curtain',
          catalogId: 'generic-curtain',
          name: `Heavy thermal/acoustic curtains, 300+ gsm, ${formatLength(curtainWidth, project.units)} × ${formatLength(curtainHeight, project.units)}`,
          quantity: 1,
          width: curtainWidth,
          height: curtainHeight,
          depth: 0.08,
          position,
          wall: window.wall,
          absorptionArea: area,
          placementExtra: 'Cover the window with fullness, not a flat pane of fabric.',
        }),
      )
    }

    const alreadyHasRug = project.anchors.some((anchor) => anchor.type === 'rug')
    if (hardFloor(project) && !alreadyHasRug) {
      const rugWidth = Math.min(width * 0.7, Math.max(1.2, width - 1.2))
      const rugDepth = Math.min(length * 0.45, Math.max(1.4, length * 0.35))
      const listener = project.anchors.find((anchor) => anchor.type === 'listening')
      const y = listener ? Math.min(length - rugDepth / 2 - 0.1, Math.max(rugDepth / 2 + 0.4, listener.position.y - 0.3)) : length * 0.55
      items.push(
        makeTreatment(project, {
          kind: 'rug',
          catalogId: 'generic-rug',
          name: `Thick rug with underlay, ${formatLength(rugWidth, project.units)} × ${formatLength(rugDepth, project.units)}`,
          quantity: 1,
          width: rugWidth,
          height: rugDepth,
          depth: 0.02,
          position: { x: width / 2, y, z: 0.01 },
          wall: 'floor',
          absorptionArea: faceArea(rugWidth, rugDepth, 'thick_rug'),
          placementExtra: 'Lay it between the speakers and the listening seat.',
        }),
      )
    }
  }

  const reflections = firstReflections(project)
  const panelW = 0.6
  const panelH = 1.2
  const wantedSurfaces: WallId[] = ['left', 'right', 'ceiling']
  for (const reflection of reflections) {
    if (!wantedSurfaces.includes(reflection.surface)) continue
    // One panel per speaker per surface is enough; skip the opposite side wall for each speaker.
    if (reflection.speaker === 'left' && reflection.surface === 'right') continue
    if (reflection.speaker === 'right' && reflection.surface === 'left') continue
    const branded = catalogMode === 'branded'
    const isCeiling = reflection.surface === 'ceiling'
    const genericKey = isCeiling ? 'ceiling_cloud' : 'mineral_wool_100'
    const genericArea = faceArea(panelW, panelH, genericKey)
    const position = { ...reflection.point }
    if (reflection.surface === 'left' || reflection.surface === 'right') {
      position.y = clampOnWall(position.y, length, panelH)
      position.z = Math.min(height - panelH / 2, Math.max(panelH / 2, position.z))
    }
    if (isCeiling) {
      position.x = clampOnWall(position.x, width, panelW)
      position.y = clampOnWall(position.y, length, panelH)
    }
    items.push(
      makeTreatment(project, {
        kind: isCeiling ? 'ceiling_cloud' : 'broadband_panel',
        catalogId: branded ? (isCeiling ? 'gik-242-cloud' : 'gik-242') : isCeiling ? 'generic-cloud' : 'generic-panel-100',
        name: branded
          ? isCeiling
            ? 'GIK Acoustics 242 / FlexRange ceiling cloud (reference spec), 600×1200 mm'
            : 'GIK Acoustics 242 / FlexRange panel (reference spec), 600×1200 mm'
          : isCeiling
            ? '100 mm mineral wool ceiling cloud, 600×1200 mm'
            : '100 mm mineral wool broadband panel, 600×1200 mm',
        quantity: 1,
        width: panelW,
        height: panelH,
        depth: 0.1,
        position,
        wall: reflection.surface,
        absorptionArea: branded ? brandedArea(isCeiling ? 'gik-242-cloud' : 'gik-242', genericArea) : genericArea,
        placementExtra: `First reflection from the ${reflection.speaker} speaker, ${reflection.delayMs.toFixed(1)} ms path.`,
      }),
    )
  }

  const rearDepth = length
  const useDiffusion = preset.rearStrategy === 'diffusion' && rearDepth >= 3.6
  const rearCount = width >= 3.6 ? 2 : 1
  for (let i = 0; i < rearCount; i += 1) {
    const x = rearCount === 1 ? width / 2 : width * (i === 0 ? 0.32 : 0.68)
    const branded = catalogMode === 'branded' && !useDiffusion
    const kind: TreatmentKind = useDiffusion ? 'diffuser' : 'broadband_panel'
    const genericArea = faceArea(panelW, panelH, useDiffusion ? 'qrd_diffuser' : 'mineral_wool_100')
    items.push(
      makeTreatment(project, {
        kind,
        catalogId: useDiffusion ? 'generic-qrd' : branded ? 'gik-244' : 'generic-panel-100',
        name: useDiffusion
          ? 'QRD rear-wall diffuser, about 600×600 mm well depth sized for the room'
          : branded
            ? 'GIK Acoustics 244 Bass Trap (reference spec), 600×1200 mm'
            : '100 mm mineral wool broadband panel, 600×1200 mm',
        quantity: 1,
        width: panelW,
        height: useDiffusion ? 0.6 : panelH,
        depth: useDiffusion ? 0.15 : 0.1,
        position: { x, y: length, z: Math.min(height - 0.7, 1.4) },
        wall: 'back',
        absorptionArea: branded ? brandedArea('gik-244', genericArea) : genericArea,
        placementExtra: useDiffusion
          ? 'Rear wall, centred near seated ear height, to scatter the late reflection.'
          : 'Rear wall, to absorb the reflection coming back to the listening seat.',
      }),
    )
  }

  const seen = new Map<string, number>()
  const unique = items.map((item) => {
    const count = seen.get(item.id) ?? 0
    seen.set(item.id, count + 1)
    return count === 0 ? item : { ...item, id: `${item.id}-${count + 1}` }
  })
  return explainTreatments(project, unique)
}

function wallPoint(wall: Opening['wall'], along: number, z: number, length: number, width: number): Vec3 {
  if (wall === 'front') return { x: along, y: 0, z }
  if (wall === 'back') return { x: along, y: length, z }
  if (wall === 'left') return { x: 0, y: along, z }
  return { x: width, y: along, z }
}

function levelDeltaDb(beforeArea: number, afterArea: number): number {
  if (!(beforeArea > 0) || !(afterArea > 0)) return 0
  return 10 * Math.log10(afterArea / beforeArea)
}

/** Attach a plain-English reason that uses this room's own before/after numbers. */
export function explainTreatments(project: ProjectState, treatments: TreatmentItem[]): TreatmentItem[] {
  const before = computeAcousticReport(project, [])
  const after = computeAcousticReport(project, treatments)
  const lengthMode = SPEED_OF_SOUND / (2 * Math.max(0.5, project.dimensions.length))
  const lengthHarmonic = lengthMode * Math.max(1, Math.round(80 / lengthMode))

  return treatments.map((item) => {
    const absorptionBefore = collectAbsorption(project, []).areaByBand
    const absorptionAfter = collectAbsorption(project, [item]).areaByBand
    const band = item.kind === 'bass_trap' ? 125 : item.kind === 'rug' || item.kind === 'curtain' ? 1000 : 500
    const delta = levelDeltaDb(absorptionBefore[band], absorptionAfter[band])
    const rtBefore = before.rt60.bands.find((entry) => entry.band === band)?.sabine ?? 0
    const rtAfter = after.rt60.bands.find((entry) => entry.band === band)?.sabine ?? 0
    const parallel =
      project.materials.left === project.materials.right
        ? 'the left and right walls'
        : 'the parallel room surfaces'

    let why: string
    if (item.kind === 'bass_trap') {
      const cluster = before.modes.clusters[0]
      const clusterText = cluster
        ? ` Mode clustering around ${formatHz(cluster.centerHz)} is one reason the low end builds up.`
        : ''
      why = `This corner trap adds absorption at ${band} Hz, where the untreated Sabine decay is ${rtBefore.toFixed(2)} s and the full treated plan is ${rtAfter.toFixed(2)} s. On its own, against the untreated room, it lowers the ${band} Hz reverberant level by about ${delta.toFixed(1)} dB. The ${formatHz(lengthHarmonic)} length-related mode of this ${formatLength(project.dimensions.length, project.units)} room is in the range these traps are meant to calm.${clusterText}`
    } else if (item.kind === 'curtain') {
      why = `The window is more reflective than a heavy curtain above about 250 Hz. With the recommended plan, 1 kHz Sabine RT60 moves from ${before.rt60.bands.find((entry) => entry.band === 1000)?.sabine.toFixed(2)} s to ${after.rt60.bands.find((entry) => entry.band === 1000)?.sabine.toFixed(2)} s. On its own, this curtain lowers the 1 kHz reverberant level by about ${delta.toFixed(1)} dB, and it covers glass that would otherwise slap sound straight back into the room.`
    } else if (item.kind === 'rug') {
      why = `The floor is ${MATERIALS[project.materials.floor].name.toLowerCase()}, so the bounce from speaker to seat arrives almost unchanged. The rug replaces that hard finish under the listening area. At 1 kHz the room's Sabine decay changes from ${rtBefore.toFixed(2)} s to ${rtAfter.toFixed(2)} s with the full plan; on its own the rug lowers the 1 kHz reverberant level by about ${delta.toFixed(1)} dB.`
    } else if (item.kind === 'ceiling_cloud' || item.kind === 'broadband_panel') {
      why = `This panel sits on a calculated first-reflection or rear-wall point. At 500 Hz the untreated decay is ${before.rt60.bands.find((entry) => entry.band === 500)?.sabine.toFixed(2)} s against a ${USE_CASE_PRESETS[project.useCase].targetRt60[500].toFixed(2)} s target, and the treated decay is ${after.rt60.bands.find((entry) => entry.band === 500)?.sabine.toFixed(2)} s. On its own, this panel lowers the 500 Hz reverberant level by about ${delta.toFixed(1)} dB. It also breaks the flutter path between ${parallel}.`
    } else {
      why = `The rear wall is ${formatLength(project.dimensions.length, project.units)} from the speakers, deep enough for a scattered return rather than a single hard slap. A diffuser keeps more of the room's energy while breaking the echo. Its absorption is modest: on its own it changes the 500 Hz reverberant level by about ${delta.toFixed(1)} dB compared with leaving this spot bare. Treated 500 Hz RT60 is ${rtAfter.toFixed(2)} s.`
    }

    return { ...item, why }
  })
}

export function swapTreatment(project: ProjectState, item: TreatmentItem, catalogMode: CatalogMode): TreatmentItem {
  if (item.kind === 'broadband_panel') {
    const bookshelf = project.anchors.find((anchor: Anchor) => anchor.type === 'bookshelf')
    if (bookshelf) {
      const next: TreatmentItem = {
        ...item,
        kind: 'broadband_panel',
        catalogId: 'anchor-bookshelf',
        name: 'Filled bookshelf used as a scattering absorber',
        width: bookshelf.width,
        height: bookshelf.height,
        depth: bookshelf.depth,
        absorptionArea: absorptionAreaFromAlpha(MATERIALS.bookshelf.alpha, bookshelf.width * bookshelf.height),
      }
      return explainTreatments(project, [next])[0]
    }
    const curtainWidth = Math.max(item.width, 1.2)
    const next: TreatmentItem = {
      ...item,
      kind: 'curtain',
      catalogId: 'generic-curtain',
      name: 'Heavy curtain in place of the wall panel',
      width: curtainWidth,
      height: Math.min(project.dimensions.height, 2.2),
      absorptionArea: absorptionAreaFromAlpha(MATERIALS.heavy_curtains.alpha, curtainWidth * Math.min(project.dimensions.height, 2.2)),
    }
    return explainTreatments(project, [next])[0]
  }
  if (item.kind === 'curtain') {
    const next: TreatmentItem = {
      ...item,
      kind: 'broadband_panel',
      catalogId: catalogMode === 'branded' ? 'gik-242' : 'generic-panel-100',
      name: catalogMode === 'branded' ? 'GIK Acoustics 242 / FlexRange panel (reference spec)' : '100 mm mineral wool broadband panel, 600×1200 mm',
      width: 0.6,
      height: 1.2,
      absorptionArea:
        catalogMode === 'branded'
          ? brandedArea('gik-242', faceArea(0.6, 1.2, 'mineral_wool_100'))
          : faceArea(0.6, 1.2, 'mineral_wool_100'),
    }
    return explainTreatments(project, [next])[0]
  }
  return item
}

