import { useMemo, useRef, useState, type PointerEvent } from 'react'
import { FeatureGate } from '../config/featureFlags'
import { MATERIALS, SURFACE_MATERIAL_IDS } from '../data/materials'
import { clampDimension, computeGeometry, MAX_DIM, MIN_DIM } from '../engine/acoustics'
import { useProject, useProjectStore } from '../store/projectStore'
import type { Anchor, AnchorType, Opening, RoomShape, SurfaceMaterialId, WallId } from '../types/room'
import { formatArea, formatLength, formatVolume, lengthInputValue, parseLengthInput } from '../utils/units'

const WALLS: Array<Exclude<WallId, 'floor' | 'ceiling'>> = ['front', 'back', 'left', 'right']
const SURFACES: WallId[] = ['front', 'back', 'left', 'right', 'floor', 'ceiling']

const ANCHOR_LABEL: Record<AnchorType, string> = {
  listening: 'Listen',
  desk: 'Desk',
  sofa_seat: 'Seat',
  speaker_left: 'L',
  speaker_right: 'R',
  subwoofer: 'Sub',
  sofa: 'Sofa',
  bookshelf: 'Books',
  wardrobe: 'Wardrobe',
  rug: 'Rug',
  curtains: 'Curtain',
}

const PALETTE: Array<{ type: AnchorType; label: string }> = [
  { type: 'listening', label: 'Listening position' },
  { type: 'speaker_left', label: 'Left speaker' },
  { type: 'speaker_right', label: 'Right speaker' },
  { type: 'subwoofer', label: 'Subwoofer' },
  { type: 'desk', label: 'Desk' },
  { type: 'sofa', label: 'Sofa' },
  { type: 'bookshelf', label: 'Bookshelf' },
  { type: 'wardrobe', label: 'Wardrobe' },
  { type: 'rug', label: 'Area rug' },
  { type: 'curtains', label: 'Heavy curtains' },
]

function defaultAnchor(type: AnchorType, x: number, y: number): Anchor {
  const sizes: Record<AnchorType, { width: number; depth: number; height: number; z: number }> = {
    listening: { width: 0.45, depth: 0.45, height: 1.2, z: 1.2 },
    desk: { width: 1.2, depth: 0.6, height: 0.75, z: 0.75 },
    sofa_seat: { width: 0.6, depth: 0.6, height: 0.9, z: 0.9 },
    speaker_left: { width: 0.28, depth: 0.32, height: 0.45, z: 1.05 },
    speaker_right: { width: 0.28, depth: 0.32, height: 0.45, z: 1.05 },
    subwoofer: { width: 0.4, depth: 0.4, height: 0.45, z: 0.25 },
    sofa: { width: 1.8, depth: 0.9, height: 0.85, z: 0.45 },
    bookshelf: { width: 0.9, depth: 0.35, height: 1.8, z: 0.9 },
    wardrobe: { width: 1.2, depth: 0.6, height: 2, z: 1 },
    rug: { width: 2, depth: 1.6, height: 0.02, z: 0.01 },
    curtains: { width: 1.6, depth: 0.1, height: 2.2, z: 1.2 },
  }
  const size = sizes[type]
  return {
    id: `${type}-${Math.random().toString(36).slice(2, 10)}`,
    type,
    position: { x, y, z: size.z },
    width: size.width,
    depth: size.depth,
    height: size.height,
    wall: type === 'curtains' ? 'right' : undefined,
    rotationDeg: 0,
  }
}

export function FloorPlan2D() {
  const project = useProject()
  const simplified = useProjectStore((state) => state.simplified)
  const units = project.units
  const selectedId = useProjectStore((state) => state.selectedId)
  const setSelectedId = useProjectStore((state) => state.setSelectedId)
  const setDimension = useProjectStore((state) => state.setDimension)
  const setShape = useProjectStore((state) => state.setShape)
  const setShapeParam = useProjectStore((state) => state.setShapeParam)
  const setMaterial = useProjectStore((state) => state.setMaterial)
  const addOpening = useProjectStore((state) => state.addOpening)
  const updateOpening = useProjectStore((state) => state.updateOpening)
  const removeOpening = useProjectStore((state) => state.removeOpening)
  const addAnchor = useProjectStore((state) => state.addAnchor)
  const updateAnchor = useProjectStore((state) => state.updateAnchor)
  const removeAnchor = useProjectStore((state) => state.removeAnchor)
  const setStep = useProjectStore((state) => state.setStep)
  const setNotice = useProjectStore((state) => state.setNotice)

  const svgRef = useRef<SVGSVGElement>(null)
  const dragRef = useRef<{ kind: 'anchor' | 'opening'; id: string } | null>(null)
  const idSeq = useRef(0)
  function nextLocalId(prefix: string) {
    const used = new Set([...project.openings, ...project.anchors].map((item) => item.id))
    let id: string
    do {
      idSeq.current += 1
      id = `${prefix}-${idSeq.current}`
    } while (used.has(id))
    return id
  }
  const [armed, setArmed] = useState<AnchorType | 'door' | 'window' | null>(null)

  const geometry = useMemo(() => computeGeometry(project), [project])
  const length = geometry.boundingLength
  const width = geometry.boundingWidth
  const pad = 0.45
  const viewW = width + pad * 2
  const viewH = length + pad * 2

  const selectedOpening = project.openings.find((opening) => opening.id === selectedId)
  const selectedAnchor = project.anchors.find((anchor) => anchor.id === selectedId)

  function clientToRoom(event: PointerEvent<SVGSVGElement>): { x: number; y: number } | null {
    const svg = svgRef.current
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    const x = ((event.clientX - rect.left) / rect.width) * viewW - pad
    const y = ((event.clientY - rect.top) / rect.height) * viewH - pad
    return { x, y }
  }

  function nearestWall(x: number, y: number): Exclude<WallId, 'floor' | 'ceiling'> {
    const distances: Array<[Exclude<WallId, 'floor' | 'ceiling'>, number]> = [
      ['front', Math.abs(y)],
      ['back', Math.abs(length - y)],
      ['left', Math.abs(x)],
      ['right', Math.abs(width - x)],
    ]
    distances.sort((a, b) => a[1] - b[1])
    return distances[0][0]
  }

  function placeArmed(x: number, y: number) {
    if (!armed) return
    if (armed === 'door' || armed === 'window') {
      const wall = nearestWall(x, y)
      const span = wall === 'front' || wall === 'back' ? width : length
      const along = wall === 'front' || wall === 'back' ? x : y
      const opening: Opening = {
        id: nextLocalId(armed),
        type: armed,
        wall,
        offset: Math.min(span - 0.4, Math.max(0.4, along)),
        width: armed === 'door' ? 0.9 : 1.2,
        height: armed === 'door' ? 2.05 : 1.2,
        sill: armed === 'door' ? 0 : 0.9,
      }
      addOpening(opening)
    } else {
      addAnchor({
        ...defaultAnchor(
          armed,
          Math.min(width - 0.2, Math.max(0.2, x)),
          Math.min(length - 0.2, Math.max(0.2, y)),
        ),
        id: nextLocalId(armed),
      })
    }
    setArmed(null)
  }

  function onPointerMove(event: PointerEvent<SVGSVGElement>) {
    const drag = dragRef.current
    if (!drag) return
    const point = clientToRoom(event)
    if (!point) return
    if (drag.kind === 'anchor') {
      updateAnchor(drag.id, {
        position: {
          x: Math.min(width - 0.15, Math.max(0.15, point.x)),
          y: Math.min(length - 0.15, Math.max(0.15, point.y)),
          z: project.anchors.find((anchor) => anchor.id === drag.id)?.position.z ?? 1,
        },
      })
    } else {
      const opening = project.openings.find((item) => item.id === drag.id)
      if (!opening) return
      const wall = nearestWall(point.x, point.y)
      const span = wall === 'front' || wall === 'back' ? width : length
      const along = wall === 'front' || wall === 'back' ? point.x : point.y
      updateOpening(drag.id, {
        wall,
        offset: Math.min(span - opening.width / 2, Math.max(opening.width / 2, along)),
      })
    }
  }

  function roomOutline(): string {
    if (project.shape === 'l_shape') {
      const cutL = Math.min(project.dimensions.length * 0.8, project.shapeParams.cutLength)
      const cutW = Math.min(project.dimensions.width * 0.8, project.shapeParams.cutWidth)
      const L = project.dimensions.length
      const W = project.dimensions.width
      return `${pad},${pad} ${pad + W},${pad} ${pad + W},${pad + L - cutL} ${pad + W - cutW},${pad + L - cutL} ${pad + W - cutW},${pad + L} ${pad},${pad + L}`
    }
    if (project.shape === 'alcove') {
      const L = project.dimensions.length
      const W = project.dimensions.width
      const aw = Math.min(W * 0.9, project.shapeParams.alcoveWidth)
      const ad = project.shapeParams.alcoveDepth
      const left = (W - aw) / 2
      return `${pad},${pad} ${pad + W},${pad} ${pad + W},${pad + L} ${pad + left + aw},${pad + L} ${pad + left + aw},${pad + L + ad} ${pad + left},${pad + L + ad} ${pad + left},${pad + L} ${pad},${pad + L}`
    }
    return `${pad},${pad} ${pad + width},${pad} ${pad + width},${pad + project.dimensions.length} ${pad},${pad + project.dimensions.length}`
  }

  return (
    <section className="flex flex-col gap-4">
      <header className="order-1">
        <h2 className="text-lg font-semibold tracking-tight">{simplified ? 'Your room' : 'Room and layout'}</h2>
        <p className="mt-1 text-sm text-zinc-400">
          {simplified
            ? 'Set how big the room is, then drag the speakers, seat and furniture. The front of the room is the top edge.'
            : 'Front of the room is the top edge. Drag speakers and furniture on the plan.'}
        </p>
      </header>

      <h3 className="order-2 text-sm font-medium text-zinc-300">{simplified ? 'Size' : 'Room size'}</h3>
      <div className="order-2 grid grid-cols-3 gap-2">
        {(['length', 'width', 'height'] as const).map((key) => (
          <DimensionField
            key={key}
            label={key === 'length' ? 'Length' : key === 'width' ? 'Width' : 'Height'}
            meters={project.dimensions[key]}
            units={units}
            onCommit={(meters) => {
              const clamped = clampDimension(meters)
              if (clamped !== meters) {
                setNotice(
                  `${key === 'length' ? 'Length' : key === 'width' ? 'Width' : 'Height'} was limited to ${formatLength(MIN_DIM, units)}–${formatLength(MAX_DIM, units)}.`,
                )
              }
              setDimension(key, clamped)
            }}
          />
        ))}
      </div>

      <h3 className="order-5 text-sm font-medium text-zinc-300">{simplified ? 'Shape' : 'Layout'}</h3>
      <div className="order-5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setShape('rectangular')}
          className={`rounded-full px-3 py-2 text-sm ${project.shape === 'rectangular' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
        >
          Basic rectangular
        </button>
        <FeatureGate flag="complexRoomShapes">
          {(['l_shape', 'alcove', 'sloped'] as RoomShape[]).map((shape) => (
            <button
              key={shape}
              type="button"
              onClick={() => setShape(shape)}
              className={`rounded-full px-3 py-2 text-sm ${project.shape === shape ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
            >
              {shape === 'l_shape' ? 'L-shape' : shape === 'alcove' ? 'Alcove' : 'Sloped ceiling'}
            </button>
          ))}
        </FeatureGate>
      </div>

      {project.shape === 'l_shape' && (
        <div className="order-5 grid grid-cols-2 gap-2">
          <NumberField label="Cut length" value={project.shapeParams.cutLength} units={units} onChange={(value) => setShapeParam('cutLength', value)} />
          <NumberField label="Cut width" value={project.shapeParams.cutWidth} units={units} onChange={(value) => setShapeParam('cutWidth', value)} />
        </div>
      )}
      {project.shape === 'alcove' && (
        <div className="order-5 grid grid-cols-2 gap-2">
          <NumberField label="Alcove width" value={project.shapeParams.alcoveWidth} units={units} onChange={(value) => setShapeParam('alcoveWidth', value)} />
          <NumberField label="Alcove depth" value={project.shapeParams.alcoveDepth} units={units} onChange={(value) => setShapeParam('alcoveDepth', value)} />
        </div>
      )}
      {project.shape === 'sloped' && (
        <div className="order-5">
          <NumberField label="Rear height" value={project.shapeParams.rearHeight} units={units} onChange={(value) => setShapeParam('rearHeight', value)} />
        </div>
      )}

      <h3 className="order-7 text-sm font-medium text-zinc-300">Surfaces</h3>
      <div className="order-7 grid grid-cols-2 gap-2">
        {SURFACES.map((wall) => (
          <label key={wall} className="text-xs capitalize text-zinc-400">
            {wall}
            <select
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-sm text-zinc-100"
              value={project.materials[wall]}
              onChange={(event) => setMaterial(wall, event.target.value as SurfaceMaterialId)}
            >
              {SURFACE_MATERIAL_IDS.map((id) => (
                <option key={id} value={id}>
                  {MATERIALS[id].name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>

      <div className="order-6 flex flex-wrap gap-2">
        <button type="button" onClick={() => setArmed('door')} className={`rounded-full px-3 py-2 text-sm ${armed === 'door' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}>
          Add door
        </button>
        <button type="button" onClick={() => setArmed('window')} className={`rounded-full px-3 py-2 text-sm ${armed === 'window' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}>
          Add window
        </button>
        {PALETTE.map((item) => (
          <button
            key={item.type}
            type="button"
            onClick={() => setArmed(item.type)}
            className={`rounded-full px-3 py-2 text-sm ${armed === item.type ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
          >
            {item.label}
          </button>
        ))}
      </div>
      {armed && (
        <p className="order-6 text-sm text-amber-300">
          {armed === 'door' || armed === 'window'
            ? `Tap a wall to place the ${armed}. The nearest wall is used.`
            : `Tap the plan to place ${armed.replace('_', ' ')}.`}
        </p>
      )}

      <svg
        ref={svgRef}
        viewBox={`0 0 ${viewW} ${viewH}`}
        className={`order-3 mx-auto h-auto max-h-[58vh] w-full max-w-xl touch-none rounded-xl border bg-zinc-950 ${armed === 'door' || armed === 'window' ? 'border-amber-300' : 'border-zinc-800'}`}
        onPointerMove={onPointerMove}
        onPointerUp={() => {
          dragRef.current = null
        }}
        onPointerLeave={() => {
          dragRef.current = null
        }}
        onPointerDown={(event) => {
          if (!armed) return
          const point = clientToRoom(event)
          if (point) placeArmed(point.x, point.y)
        }}
      >
        <polygon points={roomOutline()} fill="#18181b" stroke="#f4f4f5" strokeWidth={0.04} />
        <text x={pad + width / 2} y={pad - 0.12} textAnchor="middle" fill="#a1a1aa" fontSize={0.18}>
          Front · {formatLength(project.dimensions.width, units)}
        </text>
        <text x={pad - 0.12} y={pad + project.dimensions.length / 2} textAnchor="middle" fill="#a1a1aa" fontSize={0.18} transform={`rotate(-90 ${pad - 0.12} ${pad + project.dimensions.length / 2})`}>
          {formatLength(project.dimensions.length, units)}
        </text>

        {project.openings.map((opening) => {
          const span = opening.wall === 'front' || opening.wall === 'back' ? width : project.dimensions.length
          const half = Math.min(opening.width, span) / 2
          const a = Math.max(0, opening.offset - half)
          const b = Math.min(span, opening.offset + half)
          const ends =
            opening.wall === 'front'
              ? { x1: pad + a, y1: pad, x2: pad + b, y2: pad }
              : opening.wall === 'back'
                ? { x1: pad + a, y1: pad + project.dimensions.length, x2: pad + b, y2: pad + project.dimensions.length }
                : opening.wall === 'left'
                  ? { x1: pad, y1: pad + a, x2: pad, y2: pad + b }
                  : { x1: pad + width, y1: pad + a, x2: pad + width, y2: pad + b }
          const { x1, y1, x2, y2 } = ends
          return (
            <line
              key={opening.id}
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke={opening.type === 'window' ? '#e4e4e7' : '#a1a1aa'}
              strokeWidth={selectedId === opening.id ? 0.12 : 0.08}
              strokeLinecap="butt"
              onPointerDown={(event) => {
                event.stopPropagation()
                setSelectedId(opening.id)
                dragRef.current = { kind: 'opening', id: opening.id }
              }}
            />
          )
        })}

        {[...project.anchors]
          .sort((a, b) => Number(a.type === 'listening') - Number(b.type === 'listening'))
          .map((anchor) => {
          const x = pad + anchor.position.x
          const y = pad + anchor.position.y
          const selected = selectedId === anchor.id
          return (
            <g
              key={anchor.id}
              onPointerDown={(event) => {
                event.stopPropagation()
                setSelectedId(anchor.id)
                dragRef.current = { kind: 'anchor', id: anchor.id }
              }}
            >
              <rect
                x={x - anchor.width / 2}
                y={y - anchor.depth / 2}
                width={anchor.width}
                height={anchor.depth}
                rx={0.06}
                fill={selected ? '#f4f4f5' : '#3f3f46'}
                stroke="#fafafa"
                strokeWidth={0.02}
              />
              <text x={x} y={y + 0.05} textAnchor="middle" fill={selected ? '#09090b' : '#fafafa'} fontSize={0.16}>
                {ANCHOR_LABEL[anchor.type]}
              </text>
            </g>
          )
        })}
      </svg>

      {selectedOpening && (
        <div className="order-4 space-y-2 rounded-xl border border-zinc-800 p-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium capitalize">{selectedOpening.type}</h3>
            <button type="button" className="text-sm text-zinc-400" onClick={() => removeOpening(selectedOpening.id)}>
              Remove
            </button>
          </div>
          <label className="block text-xs text-zinc-400">
            Wall
            <select
              className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-sm"
              value={selectedOpening.wall}
              onChange={(event) => updateOpening(selectedOpening.id, { wall: event.target.value as Opening['wall'] })}
            >
              {WALLS.map((wall) => (
                <option key={wall} value={wall}>
                  {wall}
                </option>
              ))}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-2">
            <NumberField label="Width" value={selectedOpening.width} units={units} onChange={(value) => updateOpening(selectedOpening.id, { width: value })} />
            <NumberField label="Height" value={selectedOpening.height} units={units} onChange={(value) => updateOpening(selectedOpening.id, { height: value })} />
            <NumberField label="Along wall" value={selectedOpening.offset} units={units} onChange={(value) => updateOpening(selectedOpening.id, { offset: value })} />
            <NumberField label="Sill" value={selectedOpening.sill} units={units} onChange={(value) => updateOpening(selectedOpening.id, { sill: value })} />
          </div>
        </div>
      )}

      {selectedAnchor && (
        <div className="order-4 space-y-2 rounded-xl border border-zinc-800 p-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium">{PALETTE.find((item) => item.type === selectedAnchor.type)?.label ?? selectedAnchor.type}</h3>
            <button type="button" className="text-sm text-zinc-400" onClick={() => removeAnchor(selectedAnchor.id)}>
              Remove
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <NumberField
              label="From left"
              value={selectedAnchor.position.x}
              units={units}
              onChange={(value) => updateAnchor(selectedAnchor.id, { position: { ...selectedAnchor.position, x: value } })}
            />
            <NumberField
              label="From front"
              value={selectedAnchor.position.y}
              units={units}
              onChange={(value) => updateAnchor(selectedAnchor.id, { position: { ...selectedAnchor.position, y: value } })}
            />
            <NumberField
              label="Height"
              value={selectedAnchor.position.z}
              units={units}
              onChange={(value) => updateAnchor(selectedAnchor.id, { position: { ...selectedAnchor.position, z: value } })}
            />
            <NumberField label="Width" value={selectedAnchor.width} units={units} onChange={(value) => updateAnchor(selectedAnchor.id, { width: value })} />
          </div>
        </div>
      )}

      <p className="order-8 text-sm text-zinc-400">
        Floor {formatArea(geometry.floorArea, units)} · Volume {formatVolume(geometry.volume, units)}
      </p>

      <div className="order-4">
        <button type="button" onClick={() => setStep(2)} className="w-full rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950">
          {simplified ? 'Continue to what the room is for' : 'Continue to purpose and targets'}
        </button>
      </div>
    </section>
  )
}

function DimensionField({
  label,
  meters,
  units,
  onCommit,
}: {
  label: string
  meters: number
  units: 'metric' | 'imperial'
  onCommit: (meters: number) => void
}) {
  const formatted = lengthInputValue(meters, units)
  const [draft, setDraft] = useState<string | null>(null)
  const text = draft ?? formatted

  function commit(raw: string) {
    const parsed = parseLengthInput(raw, units)
    setDraft(null)
    if (parsed) onCommit(parsed)
  }

  return (
    <label className="block text-xs text-zinc-400">
      {label} ({units === 'metric' ? 'm' : 'ft'})
      <input
        className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-sm text-zinc-100"
        inputMode="decimal"
        value={text}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={(event) => commit(event.target.value)}
      />
      <input
        className="mt-2 w-full"
        type="range"
        min={units === 'metric' ? 1.5 : 5}
        max={units === 'metric' ? 12 : 40}
        step={units === 'metric' ? 0.05 : 0.1}
        value={Number(lengthInputValue(meters, units))}
        onChange={(event) => {
          const parsed = parseLengthInput(event.target.value, units)
          if (parsed) onCommit(parsed)
        }}
      />
      <span className="text-xs text-zinc-400">
        {formatLength(meters, units)} · {units === 'metric' ? `${MIN_DIM}–${MAX_DIM} m` : 'feet, or 18 ft 6 in'}
      </span>
    </label>
  )
}

function NumberField({
  label,
  value,
  units,
  onChange,
}: {
  label: string
  value: number
  units: 'metric' | 'imperial'
  onChange: (meters: number) => void
}) {
  return (
    <label className="block text-xs text-zinc-400">
      {label} ({units === 'metric' ? 'm' : 'ft'})
      <input
        className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-sm text-zinc-100"
        inputMode="decimal"
        defaultValue={lengthInputValue(value, units)}
        key={`${label}-${units}-${value.toFixed(3)}`}
        onBlur={(event) => {
          const meters = parseLengthInput(event.target.value, units)
          if (meters) onChange(meters)
        }}
      />
    </label>
  )
}
