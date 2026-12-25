import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useShallow } from 'zustand/react/shallow'
import type {
  Anchor,
  CatalogMode,
  Opening,
  ProjectState,
  RoomShape,
  SurfaceMaterialId,
  TreatmentItem,
  UnitSystem,
  UseCaseId,
  WallId,
} from '../types/room'
import { createDefaultProject } from './defaults'
import { optimizeTreatments } from '../engine/optimizer'
import { featureFlags } from '../config/featureFlags'

interface ProjectStore extends ProjectState {
  step: 1 | 2 | 3 | 4
  selectedId: string | null
  simplified: boolean
  notice: string | null
  setNotice: (notice: string | null) => void
  setSimplified: (simplified: boolean) => void
  setStep: (step: 1 | 2 | 3 | 4) => void
  setSelectedId: (id: string | null) => void
  setUnits: (units: UnitSystem) => void
  setName: (name: string) => void
  setShape: (shape: RoomShape) => void
  setDimension: (key: 'length' | 'width' | 'height', value: number) => void
  setShapeParam: (key: keyof ProjectState['shapeParams'], value: number) => void
  setMaterial: (wall: WallId, material: SurfaceMaterialId) => void
  setUseCase: (useCase: UseCaseId) => void
  setCatalogMode: (mode: CatalogMode) => void
  setComparison: (comparison: 'before' | 'after') => void
  addOpening: (opening: Opening) => void
  updateOpening: (id: string, patch: Partial<Opening>) => void
  removeOpening: (id: string) => void
  addAnchor: (anchor: Anchor) => void
  updateAnchor: (id: string, patch: Partial<Anchor>) => void
  removeAnchor: (id: string) => void
  setTreatments: (treatments: TreatmentItem[]) => void
  updateTreatment: (id: string, patch: Partial<TreatmentItem>) => void
  removeTreatment: (id: string) => void
  applyRecommendedTreatment: () => void
  resetProject: () => void
  exportJson: () => string
  importJson: (raw: string) => { ok: true } | { ok: false; error: string }
}

function snapshot(state: ProjectState): ProjectState {
  return {
    version: 1,
    name: state.name,
    units: state.units,
    shape: state.shape,
    dimensions: state.dimensions,
    shapeParams: state.shapeParams,
    materials: state.materials,
    openings: state.openings,
    anchors: state.anchors,
    treatments: state.treatments,
    useCase: state.useCase,
    catalogMode: state.catalogMode,
    comparison: state.comparison,
  }
}

const SURFACE_IDS = new Set(['drywall_studs', 'brick_concrete', 'plaster', 'hardwood', 'carpet', 'tile'])

function isProject(value: unknown): value is ProjectState {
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

export const useProjectStore = create<ProjectStore>()(
  persist(
    (set, get) => ({
      ...createDefaultProject(),
      step: 1,
      selectedId: null,
      simplified: false,
      notice: null,
      setNotice: (notice) => set({ notice }),
      setStep: (step) => set({ step }),
      setSelectedId: (selectedId) => set({ selectedId }),
      setSimplified: (simplified) => set({ simplified }),
      setUnits: (units) => set({ units }),
      setName: (name) => set({ name }),
      setShape: (shape) => set({ shape }),
      setDimension: (key, value) =>
        set((state) => ({
          dimensions: { ...state.dimensions, [key]: value },
        })),
      setShapeParam: (key, value) =>
        set((state) => ({
          shapeParams: { ...state.shapeParams, [key]: value },
        })),
      setMaterial: (wall, material) =>
        set((state) => ({
          materials: { ...state.materials, [wall]: material },
        })),
      setUseCase: (useCase) => set({ useCase }),
      setCatalogMode: (catalogMode) => set({ catalogMode }),
      setComparison: (comparison) => set({ comparison }),
      addOpening: (opening) => set((state) => ({ openings: [...state.openings, opening], selectedId: opening.id })),
      updateOpening: (id, patch) =>
        set((state) => ({
          openings: state.openings.map((opening) => (opening.id === id ? { ...opening, ...patch } : opening)),
        })),
      removeOpening: (id) =>
        set((state) => ({
          openings: state.openings.filter((opening) => opening.id !== id),
          selectedId: state.selectedId === id ? null : state.selectedId,
        })),
      addAnchor: (anchor) => set((state) => ({ anchors: [...state.anchors, anchor], selectedId: anchor.id })),
      updateAnchor: (id, patch) =>
        set((state) => ({
          anchors: state.anchors.map((anchor) => (anchor.id === id ? { ...anchor, ...patch, position: patch.position ?? anchor.position } : anchor)),
        })),
      removeAnchor: (id) =>
        set((state) => ({
          anchors: state.anchors.filter((anchor) => anchor.id !== id),
          selectedId: state.selectedId === id ? null : state.selectedId,
        })),
      setTreatments: (treatments) => set({ treatments }),
      updateTreatment: (id, patch) =>
        set((state) => ({
          treatments: state.treatments.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        })),
      removeTreatment: (id) =>
        set((state) => ({
          treatments: state.treatments.filter((item) => item.id !== id),
          selectedId: state.selectedId === id ? null : state.selectedId,
        })),
      applyRecommendedTreatment: () => {
        const state = get()
        const treatments = optimizeTreatments(snapshot(state), {
          catalogMode: state.catalogMode,
          furnitureAsTreatment: featureFlags.furnitureAsTreatment,
        })
        set({
          treatments,
          comparison: 'after',
          notice: `Placed ${treatments.length} treatment ${treatments.length === 1 ? 'item' : 'items'}. Tap one in the room to adjust it.`,
        })
      },
      resetProject: () =>
        set({
          ...createDefaultProject(),
          step: 1,
          selectedId: null,
          simplified: get().simplified,
          notice: 'Room reset to the starting layout.',
        }),
      exportJson: () => JSON.stringify(snapshot(get()), null, 2),
      importJson: (raw) => {
        try {
          const parsed: unknown = JSON.parse(raw)
          if (!isProject(parsed)) return { ok: false, error: 'That file is not an AcoustaRoom project.' }
          set({ ...createDefaultProject(), ...parsed, version: 1, selectedId: null, notice: 'Project loaded.' })
          return { ok: true }
        } catch {
          return { ok: false, error: 'The file could not be read as JSON.' }
        }
      },
    }),
    {
      name: 'acoustaroom-project',
      version: 3,
      partialize: (state) => ({
        ...snapshot(state),
        step: state.step,
        simplified: state.simplified,
      }),
    },
  ),
)

export function selectProject(state: ProjectStore): ProjectState {
  return snapshot(state)
}

export function useProject(): ProjectState {
  return useProjectStore(useShallow(selectProject))
}
