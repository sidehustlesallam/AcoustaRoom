import { computeAcousticReport, formatHz, formatSeconds } from '../engine/acoustics'
import { optimizeTreatments } from '../engine/optimizer'
import { featureFlags } from '../config/featureFlags'
import { useProject, useProjectStore } from '../store/projectStore'

export function Pass2Placeholder() {
  const project = useProject()
  const apply = useProjectStore((state) => state.applyRecommendedTreatment)
  const setStep = useProjectStore((state) => state.setStep)
  const treatments = useProjectStore((state) => state.treatments)
  const report = computeAcousticReport(project, treatments)
  const preview = optimizeTreatments(project, {
    catalogMode: project.catalogMode,
    furnitureAsTreatment: featureFlags.furnitureAsTreatment,
  })
  const mid = report.rt60.bands.find((band) => band.band === 500)

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">3D View — Coming in Pass 2</h2>
        <p className="mt-1 text-sm text-zinc-400">
          The orbit viewer, wall heatmaps and snap-to-surface placement land in the next pass. The treatment math already runs from this room.
        </p>
      </header>

      <div className="rounded-xl border border-dashed border-zinc-700 bg-zinc-950 p-4">
        <p className="text-sm text-zinc-300">
          Untreated 500 Hz Sabine RT60 is {mid ? formatSeconds(mid.sabine) : '—'}
          {report.modes.modes[0] ? `. Lowest mode is ${formatHz(report.modes.modes[0].frequency)}.` : '.'}
        </p>
        <p className="mt-2 text-sm text-zinc-400">
          The solver currently recommends {preview.length} treatment {preview.length === 1 ? 'item' : 'items'} for this layout and preset.
        </p>
        <button
          type="button"
          onClick={() => {
            apply()
            setStep(4)
          }}
          className="mt-4 w-full rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950"
        >
          Auto-Optimize Treatment
        </button>
      </div>

      <button
        type="button"
        onClick={() => setStep(4)}
        className="w-full rounded-xl border border-zinc-700 px-4 py-3 text-sm font-medium"
      >
        Open the shopping list and charts
      </button>
    </section>
  )
}
