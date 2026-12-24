/** Octave-band centre frequencies used throughout the engine (Hz). */
export const OCTAVE_BANDS = [63, 125, 250, 500, 1000, 2000, 4000] as const

export type OctaveBand = (typeof OCTAVE_BANDS)[number]

export type OctaveValues = Record<OctaveBand, number>

export type UnitSystem = 'metric' | 'imperial'

export type RoomShape = 'rectangular' | 'l_shape' | 'alcove' | 'sloped'

export type WallId = 'front' | 'back' | 'left' | 'right' | 'floor' | 'ceiling'

export type SurfaceMaterialId =
  | 'drywall_studs'
  | 'brick_concrete'
  | 'plaster'
  | 'hardwood'
  | 'carpet'
  | 'tile'

export type MaterialId =
  | SurfaceMaterialId
  | 'glass_window'
  | 'wood_door'
  | 'heavy_curtains'
  | 'sofa'
  | 'bookshelf'
  | 'wardrobe'
  | 'thick_rug'
  | 'mineral_wool_100'
  | 'corner_bass_trap'
  | 'membrane_trap'
  | 'qrd_diffuser'
  | 'ceiling_cloud'

export type OpeningType = 'door' | 'window'

export type AnchorType =
  | 'listening'
  | 'desk'
  | 'sofa_seat'
  | 'speaker_left'
  | 'speaker_right'
  | 'subwoofer'
  | 'sofa'
  | 'bookshelf'
  | 'wardrobe'
  | 'rug'
  | 'curtains'

export type TreatmentKind =
  | 'bass_trap'
  | 'broadband_panel'
  | 'ceiling_cloud'
  | 'diffuser'
  | 'curtain'
  | 'rug'

export type UseCaseId = 'cinema' | 'hifi' | 'studio' | 'podcast' | 'living'

export type CatalogMode = 'generic' | 'branded'

export type Severity = 'optimal' | 'moderate' | 'severe'

export type ModeClass = 'axial' | 'tangential' | 'oblique'

/** Metres. X runs left→right, Y front→back, Z floor→ceiling. */
export interface Vec3 {
  x: number
  y: number
  z: number
}

export interface RoomDimensions {
  /** Front-to-back length in metres. */
  length: number
  /** Left-to-right width in metres. */
  width: number
  /** Ceiling height in metres. For a sloped ceiling this is the front-wall height. */
  height: number
}

export interface ShapeParams {
  /** L-shape: depth of the missing corner measured along the length (m). */
  cutLength: number
  /** L-shape: width of the missing corner measured along the width (m). */
  cutWidth: number
  /** Alcove: opening width on the rear wall (m). */
  alcoveWidth: number
  /** Alcove: extra depth beyond the rear wall (m). */
  alcoveDepth: number
  /** Sloped ceiling: height at the rear wall (m). */
  rearHeight: number
}

export interface SurfaceMaterials {
  front: SurfaceMaterialId
  back: SurfaceMaterialId
  left: SurfaceMaterialId
  right: SurfaceMaterialId
  floor: SurfaceMaterialId
  ceiling: SurfaceMaterialId
}

export interface Opening {
  id: string
  type: OpeningType
  wall: Exclude<WallId, 'floor' | 'ceiling'>
  /** Distance from the left/front start of the wall to the opening centre, metres. */
  offset: number
  width: number
  height: number
  /** Height of the bottom edge above the floor, metres. Doors use 0. */
  sill: number
}

export interface Anchor {
  id: string
  type: AnchorType
  position: Vec3
  /** Footprint or face width, metres. */
  width: number
  /** Footprint or face depth, metres. */
  depth: number
  /** Height, metres. */
  height: number
  /** Wall for wall-mounted items such as curtains. */
  wall?: Exclude<WallId, 'floor' | 'ceiling'>
  rotationDeg: number
}

export interface TreatmentItem {
  id: string
  kind: TreatmentKind
  /** Catalog key used for generic or branded lookup. */
  catalogId: string
  name: string
  quantity: number
  /** Face width, metres. */
  width: number
  /** Face height or length, metres. */
  height: number
  /** Depth, metres. */
  depth: number
  position: Vec3
  wall: WallId | 'corner'
  /** Human placement, recomputed from coordinates and the unit system at render time if needed. */
  placement: string
  /** Why this item was recommended, filled after the acoustic comparison. */
  why: string
  /** Octave-band absorption area contributed by one unit, square metres. */
  absorptionArea: OctaveValues
}

export interface Material {
  id: MaterialId
  name: string
  category: 'surface' | 'opening' | 'furnishing' | 'treatment'
  /** Random-incidence absorption coefficient by octave band. */
  alpha: OctaveValues
  notes: string
}

export interface BrandedProduct {
  id: string
  brand: string
  sku: string
  name: string
  kind: TreatmentKind
  width: number
  height: number
  depth: number
  /**
   * Absorption area of one unit in square metres (metric sabins).
   * Where the lab reports imperial sabins, values are converted with 1 ft² = 0.092903 m².
   */
  absorptionArea: OctaveValues
  source: string
  referenceOnly: true
}

export interface UseCasePreset {
  id: UseCaseId
  name: string
  summary: string
  /** Target RT60 centre and half-width by band, seconds. */
  targetRt60: OctaveValues
  targetTolerance: OctaveValues
  /** Acceptable spread of nearby mode frequencies, percent. */
  modalVariancePercent: number
  rearStrategy: 'diffusion' | 'absorption'
  priority: string[]
}

export interface RoomMode {
  nx: number
  ny: number
  nz: number
  frequency: number
  modeClass: ModeClass
  /** Relative modal energy weight: axial 1, tangential 0.5, oblique 0.25. */
  energyWeight: number
}

export interface ModeCluster {
  frequencies: number[]
  centerHz: number
  spreadHz: number
  severity: Severity
}

export interface BonelloBand {
  centerHz: number
  modeCount: number
  coincident: boolean
}

export interface BonelloResult {
  passed: boolean
  bands: BonelloBand[]
  notes: string[]
}

export interface BoltResult {
  lengthOverHeight: number
  widthOverHeight: number
  insideBoltArea: boolean
  notes: string
}

export interface ModeAnalysis {
  modes: RoomMode[]
  clusters: ModeCluster[]
  stackedAxialHz: number[]
  bonello: BonelloResult
  bolt: BoltResult
  schroederHz: number | null
  model: 'rectangular' | 'rectangular-approximation'
  severity: Severity
}

export interface Rt60BandResult {
  band: OctaveBand
  sabine: number
  eyring: number
  absorptionArea: number
  meanAlpha: number
  target: number
  tolerance: number
  severity: Severity
}

export interface Rt60Result {
  volume: number
  surfaceArea: number
  bands: Rt60BandResult[]
  formulaNotes: string[]
}

export interface ReflectionPoint {
  speaker: 'left' | 'right'
  surface: WallId
  point: Vec3
  pathLength: number
  delayMs: number
}

export interface SbirNotch {
  speaker: 'left' | 'right' | 'subwoofer'
  boundary: 'front' | 'left' | 'right' | 'ceiling' | 'floor'
  distanceM: number
  notchHz: number
  severity: Severity
}

export interface RoomGeometry {
  volume: number
  floorArea: number
  ceilingArea: number
  surfaceArea: number
  wallAreas: Record<WallId, number>
  boundingLength: number
  boundingWidth: number
  meanHeight: number
}

export interface AcousticReport {
  geometry: RoomGeometry
  modes: ModeAnalysis
  rt60: Rt60Result
  reflections: ReflectionPoint[]
  sbir: SbirNotch[]
  missingAnchors: string[]
  warnings: string[]
}

export interface ProjectState {
  version: 1
  name: string
  units: UnitSystem
  shape: RoomShape
  dimensions: RoomDimensions
  shapeParams: ShapeParams
  materials: SurfaceMaterials
  openings: Opening[]
  anchors: Anchor[]
  treatments: TreatmentItem[]
  useCase: UseCaseId
  catalogMode: CatalogMode
  comparison: 'before' | 'after'
}
