import { useMemo, useRef } from 'react'
import {
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Scatter,
  ScatterChart,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { FeatureGate, featureFlags } from '../config/featureFlags'
import { plainPlacement, plainWhy, severityWords } from '../copy/plain'
import { BRANDED_PRODUCTS } from '../data/materials'
import { USE_CASE_PRESETS } from '../data/presets'
import {
  computeAcousticReport,
  formatHz,
  formatSeconds,
  octaveLabel,
} from '../engine/acoustics'
import { optimizeTreatments } from '../engine/optimizer'
import { useProject, useProjectStore } from '../store/projectStore'
import { formatLength, formatVolume } from '../utils/units'
import type { Severity } from '../types/room'

function severityClass(severity: Severity): string {
  if (severity === 'optimal') return 'text-emerald-400'
  if (severity === 'moderate') return 'text-amber-400'
  return 'text-red-400'
}

function download(filename: string, contents: string, type: string) {
  const blob = new Blob([contents], { type })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}

export function ReportsAndBOM() {
  const project = useProject()
  const comparison = useProjectStore((state) => state.comparison)
  const setComparison = useProjectStore((state) => state.setComparison)
  const catalogMode = useProjectStore((state) => state.catalogMode)
  const simplified = useProjectStore((state) => state.simplified)
  const setCatalogMode = useProjectStore((state) => state.setCatalogMode)
  const apply = useProjectStore((state) => state.applyRecommendedTreatment)
  const exportJson = useProjectStore((state) => state.exportJson)
  const importJson = useProjectStore((state) => state.importJson)
  const fileRef = useRef<HTMLInputElement>(null)

  const recommended = useMemo(
    () =>
      optimizeTreatments(project, {
        catalogMode,
        furnitureAsTreatment: featureFlags.furnitureAsTreatment,
      }),
    [project, catalogMode],
  )
  const placed = project.treatments
  const afterTreatments = placed.length > 0 ? placed : recommended
  const before = useMemo(() => computeAcousticReport(project, []), [project])
  const after = useMemo(() => computeAcousticReport(project, afterTreatments), [project, afterTreatments])
  const shown = comparison === 'after' ? after : before
  const preset = USE_CASE_PRESETS[project.useCase]

  const rtData = before.rt60.bands.map((band, index) => ({
    name: octaveLabel(band.band),
    before: Number.isFinite(band.sabine) ? Number(band.sabine.toFixed(3)) : null,
    after: Number.isFinite(after.rt60.bands[index].sabine) ? Number(after.rt60.bands[index].sabine.toFixed(3)) : null,
    target: band.target,
    targetLow: Math.max(0, band.target - band.tolerance),
    targetHigh: band.target + band.tolerance,
  }))

  const modeData = before.modes.modes.map((mode) => {
    const stacked =
      mode.modeClass === 'axial' && before.modes.stackedAxialHz.some((hz) => Math.abs(hz - mode.frequency) < 1.5)
    return {
      name: `${mode.nx},${mode.ny},${mode.nz}`,
      frequency: Number(mode.frequency.toFixed(1)),
      energy: mode.energyWeight,
      stacked,
      fill: stacked ? '#f87171' : mode.modeClass === 'axial' ? '#f4f4f5' : mode.modeClass === 'tangential' ? '#d4d4d8' : '#a1a1aa',
    }
  })

  function exportCsv() {
    const rows = [
      ['Item', 'Quantity', 'Width_m', 'Height_m', 'Placement', 'Why'],
      ...afterTreatments.map((item) => [
        item.name,
        String(item.quantity),
        item.width.toFixed(2),
        item.height.toFixed(2),
        item.placement,
        item.why.replaceAll('"', "'"),
      ]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n')
    download('acoustaroom-bom.csv', csv, 'text/csv')
  }

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">{simplified ? 'What to buy, and why' : 'Shopping list, why, and reports'}</h2>
        <p className="mt-1 text-sm text-zinc-400">
          {simplified
            ? 'This list is worked out from your room size, surfaces, furniture and the treatment plan.'
            : 'Every figure below is recalculated from the current dimensions, materials, openings, furniture and treatment plan.'}
        </p>
      </header>

      <div className="no-print flex flex-wrap gap-2">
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
          {placed.length > 0 ? 'After' : 'After preview'}
        </button>
        <button type="button" onClick={apply} className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
          Apply recommended plan
        </button>
      </div>

      <div className="print-sheet space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Summary label="Volume" value={formatVolume(shown.geometry.volume, project.units)} />
          <Summary label="Preset" value={preset.name} />
          <Summary
            label={simplified ? 'How long midrange hangs' : '500 Hz Sabine'}
            value={formatSeconds(shown.rt60.bands.find((band) => band.band === 500)?.sabine ?? NaN)}
          />
          <Summary
            label={simplified ? 'Another hang-time estimate' : '500 Hz Eyring'}
            value={formatSeconds(shown.rt60.bands.find((band) => band.band === 500)?.eyring ?? NaN)}
          />
          <Summary label={simplified ? 'Bass turns into general echo above' : 'Schroeder'} value={shown.modes.schroederHz ? formatHz(shown.modes.schroederHz) : '—'} />
          <Summary label={simplified ? 'Bass balance' : 'Mode status'} value={severityWords(shown.modes.severity, simplified)} valueClass={simplified ? severityClass(shown.modes.severity) : `capitalize ${severityClass(shown.modes.severity)}`} />
        </div>

        <div className="rounded-xl border border-zinc-800 p-3">
          <h3 className="text-sm font-medium">{simplified ? 'How long sound hangs, before and after' : 'RT60 before and after'}</h3>
          <p className="mt-1 text-xs text-zinc-500">
            {simplified
              ? `Shorter is drier. The grey lines are the comfortable range for ${preset.name}.`
              : `Sabine decay with the ${preset.name} target. The band is the acceptable window.`}
          </p>
          <div className="mt-2 h-64 w-full">
            <ResponsiveContainer>
              <LineChart data={rtData}>
                <CartesianGrid stroke="#27272a" />
                <XAxis dataKey="name" stroke="#a1a1aa" tick={{ fontSize: 11 }} />
                <YAxis stroke="#a1a1aa" tick={{ fontSize: 11 }} unit="s" />
                <Tooltip contentStyle={{ background: '#09090b', border: '1px solid #3f3f46' }} />
                <Legend />
                <Line type="monotone" dataKey="targetLow" stroke="#3f3f46" dot={false} name={simplified ? 'Comfortable low' : 'Target low'} />
                <Line type="monotone" dataKey="targetHigh" stroke="#3f3f46" dot={false} name={simplified ? 'Comfortable high' : 'Target high'} />
                <Line type="monotone" dataKey="target" stroke="#a1a1aa" dot={false} name={simplified ? 'Aim for' : 'Target'} />
                <Line type="monotone" dataKey="before" stroke="#f4f4f5" strokeWidth={2} name="Before" />
                <Line type="monotone" dataKey="after" stroke="#34d399" strokeWidth={2} name="After" />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-xl border border-zinc-800 p-3">
          <h3 className="text-sm font-medium">{simplified ? 'Bass notes this room boosts' : 'Room mode spectrum'}</h3>
          <p className="mt-1 text-xs text-zinc-500">
            {simplified
              ? 'Each dot is a bass note the room can boost. Higher dots are stronger. Red dots are notes that pile up on top of each other.'
              : 'Frequency is on a real axis up to 300 Hz. Height is modal energy: axial 1, tangential 0.5, oblique 0.25. Red points are stacked axial modes within 2 Hz.'}
          </p>
          <div className="mt-2 h-56 w-full">
            <ResponsiveContainer>
              <ScatterChart>
                <CartesianGrid stroke="#27272a" />
                <XAxis type="number" dataKey="frequency" domain={[0, 300]} stroke="#a1a1aa" tick={{ fontSize: 11 }} unit=" Hz" />
                <YAxis type="number" dataKey="energy" domain={[0, 1.1]} ticks={[0.25, 0.5, 1]} stroke="#a1a1aa" tick={{ fontSize: 11 }} width={36} />
                <Tooltip
                  contentStyle={{ background: '#09090b', border: '1px solid #3f3f46' }}
                  formatter={(value, key) => [String(value), key === 'energy' ? 'Energy' : 'Frequency']}
                />
                <Scatter data={modeData} name="Modes">
                  {modeData.map((mode) => (
                    <Cell key={mode.name} fill={mode.fill} />
                  ))}
                </Scatter>
              </ScatterChart>
            </ResponsiveContainer>
          </div>
          <p className={`mt-2 text-sm ${severityClass(before.modes.severity)}`}>
            {simplified
              ? `${before.modes.bonello.passed ? 'Bass notes are reasonably spread out.' : 'Some bass notes sit too close together.'} ${before.modes.bolt.insideBoltArea ? 'The room proportions are in a comfortable range.' : 'The room proportions are likely to make bass uneven.'}`
              : `Bonello: ${before.modes.bonello.passed ? 'pass' : 'needs attention'}. ${before.modes.bolt.notes}`}
          </p>
          {before.modes.clusters.filter((cluster) => cluster.centerHz <= 200).slice(0, 4).map((cluster) => (
            <p key={cluster.centerHz} className={`text-sm ${severityClass(cluster.severity)}`}>
              {simplified
                ? `Several bass notes bunch up near ${formatHz(cluster.centerHz)}.`
                : `Cluster near ${formatHz(cluster.centerHz)} (${cluster.frequencies.length} modes, spread ${cluster.spreadHz.toFixed(1)} Hz).`}
            </p>
          ))}
        </div>

        <FeatureGate flag="sbirAndRayTracing">
          <div className="rounded-xl border border-zinc-800 p-3">
            <h3 className="text-sm font-medium">{simplified ? 'Where sound bounces, and where speakers fight the walls' : 'Early reflections and SBIR'}</h3>
            {shown.missingAnchors.length > 0 ? (
              <p className="mt-2 text-sm text-amber-400">Add the {shown.missingAnchors.join(', ')} to calculate reflection points.</p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm text-zinc-300">
                {shown.reflections
                  .filter((item) => item.surface === 'left' || item.surface === 'right' || item.surface === 'ceiling')
                  .map((item) => (
                    <li key={`${item.speaker}-${item.surface}`}>
                      {simplified
                        ? `${item.speaker === 'left' ? 'Left' : 'Right'} speaker bounces off the ${item.surface} about ${item.delayMs.toFixed(0)} thousandths of a second later.`
                        : `${item.speaker} speaker, ${item.surface}: ${formatLength(item.point.x, project.units)} across, ${formatLength(item.point.y, project.units)} deep, delay ${item.delayMs.toFixed(1)} ms.`}
                    </li>
                  ))}
              </ul>
            )}
            <ul className="mt-2 space-y-1 text-sm">
              {shown.sbir.slice(0, 6).map((notch) => (
                <li key={`${notch.speaker}-${notch.boundary}`} className={severityClass(notch.severity)}>
                  {simplified
                    ? `${notch.speaker} speaker is ${formatLength(notch.distanceM, project.units)} from the ${notch.boundary}, which can thin the sound near ${formatHz(notch.notchHz)}.`
                    : `${notch.speaker} to ${notch.boundary}: ${formatLength(notch.distanceM, project.units)}, cancellation near ${formatHz(notch.notchHz)}.`}
                </li>
              ))}
            </ul>
          </div>
        </FeatureGate>

        <div className="rounded-xl border border-zinc-800 p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-medium">{simplified ? 'What to buy' : 'Bill of materials'}</h3>
            <FeatureGate flag="brandedCatalog">
              <div className="no-print flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setCatalogMode('generic')
                    if (project.treatments.length > 0) apply()
                  }}
                  className={`rounded-full px-3 py-1 text-xs ${catalogMode === 'generic' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
                >
                  Generic / DIY
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogMode('branded')
                    if (project.treatments.length > 0) apply()
                  }}
                  className={`rounded-full px-3 py-1 text-xs ${catalogMode === 'branded' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
                >
                  Branded reference
                </button>
              </div>
            </FeatureGate>
          </div>
          {placed.length === 0 && (
            <p className="mt-2 text-xs text-amber-400">
              This list is a preview. The room is still untreated until you apply the recommended plan. Before shows the untreated decay; After preview shows the calculated result.
            </p>
          )}
          <div className="mt-3 space-y-3">
            {afterTreatments.map((item) => (
              <article key={item.id} className="rounded-lg bg-zinc-900 p-3">
                <div className="font-medium">{item.name}</div>
                <div className="mt-1 text-sm text-zinc-400">
                  Qty {item.quantity} · {formatLength(item.width, project.units)} × {formatLength(item.height, project.units)}
                </div>
                <div className="mt-1 text-sm text-zinc-300">{simplified ? plainPlacement(item.placement) : item.placement}</div>
                <div className="mt-2 rounded-md border border-zinc-800 p-2">
                  <div className="text-xs uppercase tracking-wide text-zinc-500">Why you need this</div>
                  <p className="mt-1 text-sm leading-relaxed text-zinc-200">{simplified ? plainWhy(item, before) : item.why}</p>
                </div>
              </article>
            ))}
          </div>
          {catalogMode === 'branded' && (
            <p className="mt-3 text-xs text-zinc-500">
              Branded rows are reference specs, not a store. Sources:{' '}
              {BRANDED_PRODUCTS.map((product) => product.sku).join(', ')}.
            </p>
          )}
        </div>

        <div className="rounded-xl border border-zinc-800 p-3 text-sm text-zinc-300">
          <h3 className="font-medium text-zinc-100">{simplified ? 'How long sound hangs, band by band' : 'Sabine / Eyring summary'}</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-zinc-500">
                  <th className="py-1">{simplified ? 'Pitch' : 'Band'}</th>
                  <th>{simplified ? 'Hang time' : 'Sabine'}</th>
                  <th>{simplified ? 'Other estimate' : 'Eyring'}</th>
                  <th>{simplified ? 'Aim for' : 'Target'}</th>
                  <th>{simplified ? 'Result' : 'Status'}</th>
                </tr>
              </thead>
              <tbody>
                {shown.rt60.bands.map((band) => (
                  <tr key={band.band}>
                    <td className="py-1">{octaveLabel(band.band)}</td>
                    <td>{formatSeconds(band.sabine)}</td>
                    <td>{formatSeconds(band.eyring)}</td>
                    <td>{band.target.toFixed(2)} s</td>
                    <td className={severityClass(band.severity)}>{severityWords(band.severity, simplified)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {shown.warnings.map((warning) => (
            <p key={warning} className="mt-2 text-xs text-zinc-500">
              {warning}
            </p>
          ))}
        </div>
      </div>

      <div className="no-print grid gap-2">
        <button
          type="button"
          className="rounded-xl border border-zinc-700 px-4 py-3 text-sm"
          onClick={() => download('acoustaroom-project.json', exportJson(), 'application/json')}
        >
          Save project (JSON)
        </button>
        <button type="button" className="rounded-xl border border-zinc-700 px-4 py-3 text-sm" onClick={() => fileRef.current?.click()}>
          Load project (JSON)
        </button>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            if (!file) return
            const result = importJson(await file.text())
            if (!result.ok) window.alert(result.error)
            event.target.value = ''
          }}
        />
        <button type="button" className="rounded-xl border border-zinc-700 px-4 py-3 text-sm" onClick={exportCsv}>
          Download BOM (CSV)
        </button>
        <FeatureGate flag="pdfAndCutListExport">
          <button type="button" className="rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950" onClick={() => window.print()}>
            Print / save acoustic report
          </button>
        </FeatureGate>
      </div>
    </section>
  )
}

function Summary({ label, value, valueClass = '' }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 px-3 py-2">
      <div className="text-xs text-zinc-500">{label}</div>
      <div className={`text-sm font-medium ${valueClass}`}>{value}</div>
    </div>
  )
}
