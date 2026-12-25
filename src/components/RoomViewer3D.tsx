import { Canvas, useThree } from '@react-three/fiber'
import { DoubleSide } from 'three'
import { OrbitControls } from '@react-three/drei'
import { Component, useEffect, useRef, useState, type ReactNode } from 'react'
import { FeatureGate } from '../config/featureFlags'
import { plainPlacement, plainWhy, severityWords, untreatedSummary } from '../copy/plain'
import { computeGeometry, firstReflections, formatSeconds } from '../engine/acoustics'
import { explainTreatments, swapTreatment } from '../engine/optimizer'
import { useAcousticReports } from '../hooks/useAcousticReports'
import { useProjectStore } from '../store/projectStore'
import type { Anchor, Opening, ProjectState, TreatmentItem, WallId } from '../types/room'
import { formatLength } from '../utils/units'

const MATERIAL_COLOR: Record<string, string> = {
  drywall_studs: '#d4d4d8',
  brick_concrete: '#78716c',
  plaster: '#e7e5e4',
  hardwood: '#a16207',
  carpet: '#57534e',
  tile: '#a8a29e',
}

const TREATMENT_COLOR: Record<TreatmentItem['kind'], string> = {
  bass_trap: '#b45309',
  broadband_panel: '#e4e4e7',
  ceiling_cloud: '#f4f4f5',
  diffuser: '#a1a1aa',
  curtain: '#d6d3d1',
  rug: '#78716c',
}

function webglAvailable(): boolean {
  try {
    const canvas = document.createElement('canvas')
    return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'))
  } catch {
    return false
  }
}

/** Acoustics coordinates are X right, Y toward the back, Z up. Three.js uses Y up. */
function toScene(x: number, y: number, z: number, width: number, length: number): [number, number, number] {
  return [x - width / 2, z, y - length / 2]
}

function RoomShell({ project }: { project: ProjectState }) {
  const geometry = computeGeometry(project)
  const width = geometry.boundingWidth
  const length = project.dimensions.length
  const height = project.dimensions.height
  const rear = project.shape === 'sloped' ? project.shapeParams.rearHeight : height
  const wallT = 0.04

  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 0]} receiveShadow>
        <planeGeometry args={[width, geometry.boundingLength]} />
        <meshStandardMaterial color={MATERIAL_COLOR[project.materials.floor]} />
      </mesh>
      <mesh position={[0, (height + rear) / 2, -length / 2]}>
        <boxGeometry args={[width, height, wallT]} />
        <meshStandardMaterial color={MATERIAL_COLOR[project.materials.front]} transparent opacity={0.28} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh position={[0, rear / 2, length / 2 + (project.shape === 'alcove' ? project.shapeParams.alcoveDepth : 0)]}>
        <boxGeometry args={[width, rear, wallT]} />
        <meshStandardMaterial color={MATERIAL_COLOR[project.materials.back]} transparent opacity={0.28} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh position={[-width / 2, height / 2, 0]}>
        <boxGeometry args={[wallT, height, length]} />
        <meshStandardMaterial color={MATERIAL_COLOR[project.materials.left]} transparent opacity={0.28} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh position={[width / 2, height / 2, 0]}>
        <boxGeometry args={[wallT, height, length]} />
        <meshStandardMaterial color={MATERIAL_COLOR[project.materials.right]} transparent opacity={0.28} depthWrite={false} side={DoubleSide} />
      </mesh>
      <mesh
        position={[0, (height + rear) / 2, 0]}
        rotation={[Math.atan2(rear - height, length), 0, 0]}
      >
        <boxGeometry args={[width, wallT, Math.hypot(length, rear - height)]} />
        <meshStandardMaterial color={MATERIAL_COLOR[project.materials.ceiling]} transparent opacity={0.18} depthWrite={false} side={DoubleSide} />
      </mesh>
      {project.shape === 'l_shape' && (
        <mesh
          position={[
            width / 2 - project.shapeParams.cutWidth / 2,
            height / 2,
            length / 2 - project.shapeParams.cutLength / 2,
          ]}
        >
          <boxGeometry args={[project.shapeParams.cutWidth, height, project.shapeParams.cutLength]} />
          <meshStandardMaterial color="#09090b" />
        </mesh>
      )}
      {project.shape === 'alcove' && (
        <mesh position={[0, height / 2, length / 2 + project.shapeParams.alcoveDepth / 2]}>
          <boxGeometry args={[project.shapeParams.alcoveWidth, height, project.shapeParams.alcoveDepth]} />
          <meshStandardMaterial color={MATERIAL_COLOR[project.materials.back]} transparent opacity={0.35} />
        </mesh>
      )}
    </group>
  )
}

function OpeningMesh({ opening, project }: { opening: Opening; project: ProjectState }) {
  const width = project.dimensions.width
  const length = project.dimensions.length
  const along = opening.offset
  const y = opening.sill + opening.height / 2
  let position: [number, number, number]
  let size: [number, number, number]
  if (opening.wall === 'front') {
    position = toScene(along, 0.03, y, width, length)
    size = [opening.width, opening.height, 0.05]
  } else if (opening.wall === 'back') {
    position = toScene(along, length - 0.03, y, width, length)
    size = [opening.width, opening.height, 0.05]
  } else if (opening.wall === 'left') {
    position = toScene(0.03, along, y, width, length)
    size = [0.05, opening.height, opening.width]
  } else {
    position = toScene(width - 0.03, along, y, width, length)
    size = [0.05, opening.height, opening.width]
  }
  return (
    <mesh position={position}>
      <boxGeometry args={size} />
      <meshStandardMaterial color={opening.type === 'window' ? '#bae6fd' : '#78716c'} transparent opacity={opening.type === 'window' ? 0.7 : 1} />
    </mesh>
  )
}

function AnchorMesh({ anchor, project }: { anchor: Anchor; project: ProjectState }) {
  const position = toScene(anchor.position.x, anchor.position.y, Math.max(anchor.height / 2, anchor.position.z > 1.5 ? anchor.position.z : anchor.height / 2), project.dimensions.width, project.dimensions.length)
  const color =
    anchor.type === 'speaker_left' || anchor.type === 'speaker_right' || anchor.type === 'subwoofer'
      ? '#fafafa'
      : anchor.type === 'listening'
        ? '#34d399'
        : '#52525b'
  return (
    <mesh position={position}>
      <boxGeometry args={[anchor.width, Math.max(0.08, anchor.height), anchor.depth]} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

function TreatmentMesh({
  item,
  project,
  selected,
  ghost,
  onSelect,
}: {
  item: TreatmentItem
  project: ProjectState
  selected: boolean
  ghost: boolean
  onSelect: () => void
}) {
  const width = project.dimensions.width
  const length = project.dimensions.length
  const inset = 0.06
  let position = toScene(item.position.x, item.position.y, item.position.z, width, length)
  let size: [number, number, number] = [item.width, item.height, Math.max(0.04, item.depth)]
  if (item.wall === 'left') {
    position = toScene(inset, item.position.y, item.position.z, width, length)
    size = [Math.max(0.05, item.depth), item.height, item.width]
  } else if (item.wall === 'right') {
    position = toScene(width - inset, item.position.y, item.position.z, width, length)
    size = [Math.max(0.05, item.depth), item.height, item.width]
  } else if (item.wall === 'front') {
    position = toScene(item.position.x, inset, item.position.z, width, length)
    size = [item.width, item.height, Math.max(0.05, item.depth)]
  } else if (item.wall === 'back') {
    position = toScene(item.position.x, length - inset, item.position.z, width, length)
    size = [item.width, item.height, Math.max(0.05, item.depth)]
  } else if (item.wall === 'ceiling') {
    position = toScene(item.position.x, item.position.y, project.dimensions.height - 0.08, width, length)
    size = [item.width, 0.08, item.height]
  } else if (item.wall === 'floor') {
    position = toScene(item.position.x, item.position.y, 0.02, width, length)
    size = [item.width, 0.03, item.height]
  } else if (item.wall === 'corner') {
    position = toScene(item.position.x === 0 ? 0.22 : width - 0.22, item.position.y === 0 ? 0.22 : length - 0.22, item.height / 2, width, length)
    size = [0.4, item.height, 0.4]
  }

  return (
    <mesh
      position={position}
      onClick={(event) => {
        event.stopPropagation()
        onSelect()
      }}
    >
      <boxGeometry args={size} />
      <meshStandardMaterial
        color={selected ? '#34d399' : TREATMENT_COLOR[item.kind]}
        transparent={ghost || item.kind === 'curtain'}
        opacity={ghost ? 0.35 : item.kind === 'curtain' ? 0.75 : 1}
      />
    </mesh>
  )
}

function Hotspots({ project, softened, severity }: { project: ProjectState; softened: boolean; severity: 'optimal' | 'moderate' | 'severe' }) {
  const width = project.dimensions.width
  const length = project.dimensions.length
  const height = project.dimensions.height
  const color = severity === 'severe' ? '#ef4444' : severity === 'moderate' ? '#f59e0b' : '#22c55e'
  const opacity = softened ? 0.18 : 0.55
  const corners: Array<[number, number]> = [
    [0.15, 0.15],
    [width - 0.15, 0.15],
    [0.15, length - 0.15],
    [width - 0.15, length - 0.15],
  ]
  const reflections = firstReflections(project).filter(
    (item) => item.surface === 'left' || item.surface === 'right' || item.surface === 'ceiling',
  )

  return (
    <group>
      {corners.map(([x, y]) => (
        <mesh key={`${x}-${y}`} position={toScene(x, y, height / 2, width, length)}>
          <boxGeometry args={[0.28, height, 0.28]} />
          <meshStandardMaterial color={color} transparent opacity={opacity} emissive={color} emissiveIntensity={softened ? 0.2 : 0.7} />
        </mesh>
      ))}
      {reflections.map((reflection) => {
        const surface = reflection.surface as WallId
        const point = reflection.point
        const position = toScene(point.x, point.y, point.z, width, length)
        return (
          <mesh key={`${reflection.speaker}-${surface}`} position={position}>
            <sphereGeometry args={[0.16, 16, 16]} />
            <meshStandardMaterial color="#f59e0b" transparent opacity={softened ? 0.2 : 0.8} emissive="#f59e0b" emissiveIntensity={softened ? 0.15 : 0.6} />
          </mesh>
        )
      })}
    </group>
  )
}

function FitCamera({ span, resetKey }: { span: number; resetKey: number }) {
  const camera = useThree((state) => state.camera)
  const size = useThree((state) => state.size)
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    const distance = aspect < 0.9 ? span * 1.35 : span * 1.15
    camera.position.set(distance * 0.82, distance * 0.7, distance)
    camera.lookAt(0, 0.8, 0)
    camera.updateProjectionMatrix()
  }, [camera, span, resetKey, size.width, size.height])

  return null
}

function Scene({
  project,
  treatments,
  ghost,
  softened,
  selectedId,
  onSelect,
  severity,
  resetKey,
  controlsRef,
}: {
  project: ProjectState
  treatments: TreatmentItem[]
  ghost: boolean
  softened: boolean
  selectedId: string | null
  onSelect: (id: string) => void
  severity: 'optimal' | 'moderate' | 'severe'
  resetKey: number
  controlsRef: { current: { dollyIn?: (scale: number) => void; dollyOut?: (scale: number) => void } | null }
}) {
  const span = Math.max(project.dimensions.width, project.dimensions.length, project.dimensions.height)
  return (
    <>
      <color attach="background" args={['#09090b']} />
      <ambientLight intensity={0.7} />
      <directionalLight position={[4, 8, 3]} intensity={1.1} />
      <RoomShell project={project} />
      {project.openings.map((opening) => (
        <OpeningMesh key={opening.id} opening={opening} project={project} />
      ))}
      {project.anchors.map((anchor) => (
        <AnchorMesh key={anchor.id} anchor={anchor} project={project} />
      ))}
      <Hotspots project={project} softened={softened} severity={severity} />
      {treatments.map((item) => (
        <TreatmentMesh
          key={item.id}
          item={item}
          project={project}
          selected={selectedId === item.id}
          ghost={ghost}
          onSelect={() => onSelect(item.id)}
        />
      ))}
      <FitCamera span={span} resetKey={resetKey} />
      <OrbitControls ref={controlsRef as never} makeDefault enableDamping target={[0, 0.8, 0]} minPolarAngle={0.25} maxPolarAngle={Math.PI / 2.05} touches={{ ONE: 0, TWO: 2 }} />
      <hemisphereLight args={['#fafafa', '#18181b', 0.35]} />
      <mesh visible={false} position={[0, span, 0]} />
    </>
  )
}

function nudgeTreatment(project: ProjectState, item: TreatmentItem, along: number, up: number): TreatmentItem {
  const next = { ...item, position: { ...item.position } }
  if (item.wall === 'left' || item.wall === 'right') next.position.y = clamp(item.position.y + along, 0.3, project.dimensions.length - 0.3)
  else if (item.wall === 'front' || item.wall === 'back') next.position.x = clamp(item.position.x + along, 0.3, project.dimensions.width - 0.3)
  else {
    next.position.x = clamp(item.position.x + along, 0.3, project.dimensions.width - 0.3)
    next.position.y = clamp(item.position.y + up, 0.3, project.dimensions.length - 0.3)
    return next
  }
  next.position.z = clamp(item.position.z + up, 0.3, project.dimensions.height - 0.3)
  return next
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

class ViewerBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

export function RoomViewer3D() {
  const simplified = useProjectStore((state) => state.simplified)
  const comparison = useProjectStore((state) => state.comparison)
  const setComparison = useProjectStore((state) => state.setComparison)
  const selectedId = useProjectStore((state) => state.selectedId)
  const setSelectedId = useProjectStore((state) => state.setSelectedId)
  const apply = useProjectStore((state) => state.applyRecommendedTreatment)
  const setTreatments = useProjectStore((state) => state.setTreatments)
  const setStep = useProjectStore((state) => state.setStep)
  const { project, recommended, placed, before, after } = useAcousticReports()
  const [webgl] = useState(() => webglAvailable())
  const [resetKey, setResetKey] = useState(0)
  const controlsRef = useRef<{ dollyIn?: (scale: number) => void; dollyOut?: (scale: number) => void } | null>(null)
  const inspectorRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (selectedId) inspectorRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [selectedId])

  const showingAfter = comparison === 'after'
  const sceneTreatments = showingAfter ? (placed.length > 0 ? placed : recommended) : []
  const report = showingAfter ? after : before
  const selected = sceneTreatments.find((item) => item.id === selectedId) ?? placed.find((item) => item.id === selectedId)
  const mid = report.rt60.bands.find((band) => band.band === 500)
  const fallback = (
    <div className="rounded-xl border border-zinc-700 p-4 text-sm text-zinc-300">
      This browser cannot draw the 3D room. The same treatment plan and charts are still available.
      <p className="mt-2">{simplified ? untreatedSummary(before) : `500 Hz RT60 is ${mid ? formatSeconds(mid.sabine) : '—'}.`}</p>
    </div>
  )

  function commit(next: TreatmentItem[]) {
    setTreatments(explainTreatments(project, next))
    setComparison('after')
  }

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">{simplified ? 'See the room' : '3D acoustic view'}</h2>
        <p className="mt-1 text-sm text-zinc-400">
          {simplified
            ? 'Drag to look around. Red corners are where bass piles up. Amber spots are where the speakers bounce off a wall or the ceiling.'
            : 'Drag to rotate. Pinch or use the buttons to zoom. Red corners are bass build-up. Amber markers are the first speaker bounces.'}
        </p>
      </header>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setComparison('before')}
          className={`rounded-full px-3 py-2 text-sm ${comparison === 'before' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
        >
          Before
        </button>
        <button
          type="button"
          onClick={() => setComparison('after')}
          className={`rounded-full px-3 py-2 text-sm ${comparison === 'after' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
        >
          After
        </button>
      </div>

      <div className="grid gap-3 lg:grid-cols-[minmax(0,1.4fr)_minmax(260px,0.8fr)]">
        <div>
          {webgl ? (
            <ViewerBoundary fallback={fallback}>
              <div className="relative h-[42vh] min-h-[280px] overflow-hidden rounded-xl border border-zinc-800 lg:h-[62vh]">
                <Canvas camera={{ position: [7, 6, 8], fov: 48 }}>
                  <Scene
                    project={project}
                    treatments={sceneTreatments}
                    ghost={placed.length === 0 && showingAfter}
                    softened={showingAfter}
                    selectedId={selectedId}
                    onSelect={setSelectedId}
                    severity={before.modes.severity}
                    resetKey={resetKey}
                    controlsRef={controlsRef}
                  />
                </Canvas>
                <div className="absolute bottom-2 left-2 flex flex-wrap gap-2 text-xs text-zinc-200">
                  <span className="rounded-full bg-zinc-950/80 px-2 py-1">Red: bass corners</span>
                  <span className="rounded-full bg-zinc-950/80 px-2 py-1">Amber: first bounces</span>
                </div>
              </div>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm" onClick={() => controlsRef.current?.dollyIn?.(1.2)}>
                  Zoom in
                </button>
                <button type="button" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm" onClick={() => controlsRef.current?.dollyOut?.(1.2)}>
                  Zoom out
                </button>
                <button type="button" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm" onClick={() => setResetKey((value) => value + 1)}>
                  Reset view
                </button>
              </div>
            </ViewerBoundary>
          ) : (
            fallback
          )}
        </div>

        <div className="space-y-3">
          <p className="text-sm text-zinc-400">
            {simplified
              ? showingAfter
                ? `With treatment, midrange sound hangs for ${mid ? formatSeconds(mid.sabine) : '—'}. Bass shape still depends on the room size: ${severityWords(before.modes.severity, true)}.`
                : untreatedSummary(before)
              : `${showingAfter ? 'Treated' : 'Untreated'} 500 Hz RT60 is ${mid ? formatSeconds(mid.sabine) : '—'}. Echo can improve with treatment. Bass modes stay ${before.modes.severity} because they come from the room dimensions.`}
          </p>
          <button type="button" onClick={() => apply()} className="w-full rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950">
            {simplified ? 'Place the recommended treatment' : 'Auto-Optimize Treatment'}
          </button>

      {selected && (
        <div ref={inspectorRef} className="space-y-2 rounded-xl border border-zinc-800 p-3">
          <h3 className="text-sm font-medium">{selected.name}</h3>
          <p className="text-sm text-zinc-400">{simplified ? plainPlacement(selected.placement) : selected.placement}</p>
          <p className="text-sm leading-relaxed text-zinc-200">
            {simplified ? plainWhy(selected, before) : selected.why}
          </p>
          <div className="grid grid-cols-4 gap-2">
            <button type="button" className="rounded-lg border border-zinc-700 px-2 py-2 text-xs" onClick={() => commit((placed.length ? placed : recommended).map((item) => (item.id === selected.id ? nudgeTreatment(project, item, -0.1, 0) : item)))}>
              Left
            </button>
            <button type="button" className="rounded-lg border border-zinc-700 px-2 py-2 text-xs" onClick={() => commit((placed.length ? placed : recommended).map((item) => (item.id === selected.id ? nudgeTreatment(project, item, 0.1, 0) : item)))}>
              Right
            </button>
            <button type="button" className="rounded-lg border border-zinc-700 px-2 py-2 text-xs" onClick={() => commit((placed.length ? placed : recommended).map((item) => (item.id === selected.id ? nudgeTreatment(project, item, 0, 0.1) : item)))}>
              Up
            </button>
            <button type="button" className="rounded-lg border border-zinc-700 px-2 py-2 text-xs" onClick={() => commit((placed.length ? placed : recommended).map((item) => (item.id === selected.id ? nudgeTreatment(project, item, 0, -0.1) : item)))}>
              Down
            </button>
          </div>
          <div className="flex gap-2">
            <FeatureGate flag="furnitureAsTreatment">
              {selected.kind === 'broadband_panel' || selected.kind === 'curtain' ? (
                <button
                  type="button"
                  className="flex-1 rounded-lg border border-zinc-700 px-3 py-2 text-sm"
                  onClick={() => {
                    const source = placed.length ? placed : recommended
                    const swapped = swapTreatment(project, selected, project.catalogMode)
                    commit(source.map((item) => (item.id === selected.id ? { ...swapped, id: item.id } : item)))
                  }}
                >
                  {simplified ? 'Try a curtain or shelf instead' : 'Swap treatment'}
                </button>
              ) : (
                <p className="flex-1 text-xs text-zinc-500">{simplified ? 'This item has no simple swap.' : 'No alternate catalog item for this treatment.'}</p>
              )}
            </FeatureGate>
            <button
              type="button"
              className="rounded-lg border border-zinc-700 px-3 py-2 text-sm"
              onClick={() => {
                const source = placed.length ? placed : recommended
                commit(source.filter((item) => item.id !== selected.id))
                setSelectedId(null)
              }}
            >
              Remove
            </button>
          </div>
          <p className="text-xs text-zinc-500">
            Position {formatLength(selected.position.x, project.units)} across, {formatLength(selected.position.y, project.units)} deep.
          </p>
        </div>
      )}

          <button type="button" onClick={() => setStep(4)} className="w-full rounded-xl border border-zinc-700 px-4 py-3 text-sm font-medium">
            {simplified ? 'See what to buy' : 'Open the shopping list and charts'}
          </button>
        </div>
      </div>
    </section>
  )
}
