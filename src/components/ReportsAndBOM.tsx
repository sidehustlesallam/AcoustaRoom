import { lazy, Suspense, useRef, useState } from 'react'
import { FeatureGate } from '../config/featureFlags'
import { bassSummary, plainBandLabel, plainPlacement, plainWhy, severityWords } from '../copy/plain'
import { BRANDED_PRODUCTS } from '../data/materials'
import { USE_CASE_PRESETS } from '../data/presets'
import { bandSeveritySummary, formatHz, formatSeconds, octaveLabel } from '../engine/acoustics'
import { useAcousticReports } from '../hooks/useAcousticReports'
import { useProjectStore } from '../store/projectStore'
import type { Severity } from '../types/room'
import { exportBasename } from '../utils/exportName'
import { formatLength, formatVolume } from '../utils/units'

const ReportCharts = lazy(() => import('./ReportCharts').then((module) => ({ default: module.ReportCharts })))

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
  const comparison = useProjectStore((state) => state.comparison)
  const setComparison = useProjectStore((state) => state.setComparison)
  const catalogMode = useProjectStore((state) => state.catalogMode)
  const simplified = useProjectStore((state) => state.simplified)
  const setCatalogMode = useProjectStore((state) => state.setCatalogMode)
  const apply = useProjectStore((state) => state.applyRecommendedTreatment)
  const exportJson = useProjectStore((state) => state.exportJson)
  const importJson = useProjectStore((state) => state.importJson)
  const setNotice = useProjectStore((state) => state.setNotice)
  const setStep = useProjectStore((state) => state.setStep)
  const fileRef = useRef<HTMLInputElement>(null)
  const [pendingLoad, setPendingLoad] = useState<string | null>(null)

  const { project, placed, afterTreatments, before, after } = useAcousticReports()
  const shown = comparison === 'after' ? after : before
  const preset = USE_CASE_PRESETS[project.useCase]
  const echoSeverity = bandSeveritySummary(shown.rt60.bands)
  const speakerNotes = shown.sbir.filter((notch) => notch.severity !== 'optimal').slice(0, 3)
  const groupedItems = afterTreatments.reduce<Array<{ key: string; name: string; quantity: number; width: number; height: number }>>((rows, item) => {
    const key = `${item.name}|${item.width.toFixed(2)}|${item.height.toFixed(2)}`
    const existing = rows.find((row) => row.key === key)
    if (existing) existing.quantity += item.quantity
    else rows.push({ key, name: item.name, quantity: item.quantity, width: item.width, height: item.height })
    return rows
  }, [])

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
    download(exportBasename(project.name, 'bom', 'csv'), csv, 'text/csv')
    setNotice('Shopping list downloaded.')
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
        <p className="mt-2 hidden text-sm print:block">
          {project.name} · {new Date().toLocaleDateString()}
        </p>
      </header>

      <div className="no-print flex flex-wrap gap-2">
        <button type="button" onClick={() => download(exportBasename(project.name, 'project', 'json'), exportJson(), 'application/json')} className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
          Save
        </button>
        <button type="button" onClick={() => fileRef.current?.click()} className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
          Load
        </button>
        <button type="button" onClick={exportCsv} className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
          Download list
        </button>
        <FeatureGate flag="pdfAndCutListExport">
          <button type="button" onClick={() => window.print()} className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
            Print
          </button>
        </FeatureGate>
        <a href="#shopping-list" className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
          Jump to shopping list
        </a>
        <input
          ref={fileRef}
          type="file"
          accept="application/json"
          className="hidden"
          onChange={async (event) => {
            const file = event.target.files?.[0]
            event.target.value = ''
            if (!file) return
            const raw = await file.text()
            try {
              JSON.parse(raw)
            } catch {
              setNotice('The file could not be read as JSON.')
              return
            }
            setPendingLoad(raw)
          }}
        />
      </div>

      <p className="rounded-xl border border-zinc-800 px-3 py-2 text-sm text-zinc-300">
        Shopping list: {afterTreatments.reduce((sum, item) => sum + item.quantity, 0)} pieces across {groupedItems.length}{' '}
        {groupedItems.length === 1 ? 'kind' : 'kinds'}. Jump to the shopping list for sizes.
      </p>

      {pendingLoad && (
        <div className="no-print rounded-xl border border-zinc-700 p-3">
          <p className="text-sm">Load this file and replace the current room?</p>
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              className="rounded-lg bg-zinc-100 px-3 py-2 text-sm font-medium text-zinc-950"
              onClick={() => {
                const result = importJson(pendingLoad)
                setNotice(result.ok ? 'Project loaded.' : result.error)
                setPendingLoad(null)
              }}
            >
              Replace room
            </button>
            <button type="button" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm" onClick={() => setPendingLoad(null)}>
              Cancel
            </button>
          </div>
        </div>
      )}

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
          After
        </button>
        <button type="button" onClick={apply} className="rounded-full border border-zinc-700 px-3 py-2 text-sm">
          {simplified ? 'Place the recommended treatment' : 'Apply recommended plan'}
        </button>
      </div>

      <div className="print-sheet space-y-4">
        <div className="grid grid-cols-2 gap-2">
          <Summary
            label="Volume"
            value={
              simplified
                ? `${formatVolume(shown.geometry.volume, project.units).replace(' m³', ' cubic metres').replace(' ft³', ' cubic feet')}`
                : formatVolume(shown.geometry.volume, project.units)
            }
          />
          <Summary label="Preset" value={preset.name} />
          <Summary
            label={simplified ? 'How long midrange hangs' : '500 Hz Sabine'}
            value={formatSeconds(shown.rt60.bands.find((band) => band.band === 500)?.sabine ?? NaN)}
          />
          <Summary
            label={simplified ? 'Echo result' : 'Echo status'}
            value={severityWords(echoSeverity, simplified)}
            valueClass={simplified ? severityClass(echoSeverity) : `capitalize ${severityClass(echoSeverity)}`}
          />
          <Summary
            label={simplified ? 'Bass blends into room echo' : 'Schroeder'}
            value={
              shown.modes.schroederHz
                ? simplified
                  ? 'Higher notes, not the deep bass'
                  : formatHz(shown.modes.schroederHz)
                : '—'
            }
          />
          <Summary
            label={simplified ? 'Bass from room size' : 'Mode status'}
            value={severityWords(shown.modes.severity, simplified)}
            valueClass={simplified ? severityClass(shown.modes.severity) : `capitalize ${severityClass(shown.modes.severity)}`}
          />
        </div>
        <p className="text-sm text-zinc-400">
          {simplified
            ? 'Treatment can shorten the echo. Bass notes mostly stay where the room size puts them.'
            : 'Treatment changes RT60. Modal frequencies are set by the room dimensions, so mode status can stay unchanged after treatment.'}
        </p>

        <Suspense fallback={<p className="text-sm text-zinc-400">Loading charts…</p>}>
          <ReportCharts before={before} after={after} simplified={simplified} presetName={preset.name} />
        </Suspense>

        <section className="print-block rounded-xl border border-zinc-800 p-3">
          <p className={`text-sm ${severityClass(before.modes.severity)}`}>{bassSummary(before, simplified)}</p>
          {simplified
            ? before.modes.clusters.some((cluster) => cluster.centerHz <= 200) && (
                <p className="text-sm text-amber-300">Several bass notes bunch up together.</p>
              )
            : before.modes.clusters
                .filter((cluster) => cluster.centerHz <= 200)
                .slice(0, 4)
                .map((cluster) => (
                  <p key={`${cluster.centerHz}-${cluster.frequencies.join('-')}`} className={`text-sm ${severityClass(cluster.severity)}`}>
                    Cluster near {formatHz(cluster.centerHz)} ({cluster.frequencies.length} modes, spread {cluster.spreadHz.toFixed(1)} Hz).
                  </p>
                ))}
        </section>

        <FeatureGate flag="sbirAndRayTracing">
          <section className="print-block rounded-xl border border-zinc-800 p-3">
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
                        ? `${item.speaker === 'left' ? 'Left' : 'Right'} speaker bounces off the ${item.surface} a moment later.`
                        : `${item.speaker} speaker, ${item.surface}: ${formatLength(item.point.x, project.units)} across, ${formatLength(item.point.y, project.units)} deep, delay ${item.delayMs.toFixed(1)} ms.`}
                    </li>
                  ))}
              </ul>
            )}
            <ul className="mt-2 space-y-2 text-sm">
              {speakerNotes.map((notch) => (
                <li key={`${notch.speaker}-${notch.boundary}`} className={severityClass(notch.severity)}>
                  {simplified
                    ? `${notch.speaker} speaker is ${formatLength(notch.distanceM, project.units)} from the ${notch.boundary}. Move it a little farther from that wall if the sound gets thin.`
                    : `${notch.speaker} to ${notch.boundary}: ${formatLength(notch.distanceM, project.units)}, cancellation near ${formatHz(notch.notchHz)}. Move the speaker farther from the ${notch.boundary} if this notch sits in the bass range.`}
                </li>
              ))}
            </ul>
            {speakerNotes.length > 0 && (
              <button type="button" className="no-print mt-2 rounded-lg border border-zinc-700 px-3 py-2 text-sm" onClick={() => setStep(1)}>
                Adjust speakers on the plan
              </button>
            )}
          </section>
        </FeatureGate>

        <section id="shopping-list" className="print-block rounded-xl border border-zinc-800 p-3">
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
                  className={`rounded-full px-3 py-1 text-sm ${catalogMode === 'generic' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
                >
                  Generic / DIY
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setCatalogMode('branded')
                    if (project.treatments.length > 0) apply()
                  }}
                  className={`rounded-full px-3 py-1 text-sm ${catalogMode === 'branded' ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
                >
                  Branded reference
                </button>
              </div>
            </FeatureGate>
          </div>
          {placed.length === 0 && (
            <p className="mt-2 text-sm text-amber-300">
              This list is a preview. The room is still untreated until you place the recommended treatment.
            </p>
          )}
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-zinc-400">
                  <th className="py-1">Item</th>
                  <th>Qty</th>
                  <th>Size</th>
                </tr>
              </thead>
              <tbody>
                {groupedItems.map((item) => (
                  <tr key={item.key} className="border-t border-zinc-800">
                    <td className="py-2 pr-2">{item.name}</td>
                    <td>{item.quantity}</td>
                    <td>
                      {formatLength(item.width, project.units)} × {formatLength(item.height, project.units)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-sm text-zinc-400">
            {afterTreatments.reduce((sum, item) => sum + item.quantity, 0)} pieces in total. No prices are included.
          </p>
          <div className="mt-3 space-y-2">
            {afterTreatments.map((item) => (
              <details key={item.id} className="rounded-lg bg-zinc-900 p-3">
                <summary className="cursor-pointer text-sm font-medium">{item.name}</summary>
                <p className="mt-2 text-sm text-zinc-300">{simplified ? plainPlacement(item.placement) : item.placement}</p>
                <p className="mt-2 text-sm leading-relaxed text-zinc-200">{simplified ? plainWhy(item, before) : item.why}</p>
              </details>
            ))}
          </div>
          {catalogMode === 'branded' && (
            <p className="mt-3 text-sm text-zinc-400">
              Branded rows are reference specs, not a store. Sources: {BRANDED_PRODUCTS.map((product) => product.sku).join(', ')}.
            </p>
          )}
        </section>

        <section className="print-block rounded-xl border border-zinc-800 p-3 text-sm text-zinc-300">
          <h3 className="font-medium text-zinc-100">{simplified ? 'How long sound hangs, band by band' : 'Sabine / Eyring summary'}</h3>
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="text-zinc-400">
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
                    <td className="py-1">{simplified ? plainBandLabel(band.band) : octaveLabel(band.band)}</td>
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
            <p key={warning} className="mt-2 text-sm text-zinc-400">
              {warning}
            </p>
          ))}
        </section>
      </div>
    </section>
  )
}

function Summary({ label, value, valueClass = '' }: { label: string; value: string; valueClass?: string }) {
  return (
    <div className="rounded-xl border border-zinc-800 px-3 py-2">
      <div className="text-sm text-zinc-400">{label}</div>
      <div className={`text-sm font-medium ${valueClass}`}>{value}</div>
    </div>
  )
}
