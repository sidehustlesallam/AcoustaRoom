import { USE_CASE_LIST, USE_CASE_PRESETS } from '../data/presets'
import { computeAcousticReport, formatSeconds, octaveLabel } from '../engine/acoustics'
import { useProject, useProjectStore } from '../store/projectStore'
import { OCTAVE_BANDS } from '../types/room'

export function PurposeTargets() {
  const useCase = useProjectStore((state) => state.useCase)
  const setUseCase = useProjectStore((state) => state.setUseCase)
  const setStep = useProjectStore((state) => state.setStep)
  const project = useProject()
  const preset = USE_CASE_PRESETS[useCase]
  const report = computeAcousticReport(project, [])

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">Purpose and targets</h2>
        <p className="mt-1 text-sm text-zinc-400">
          The preset sets the RT60 target, how tightly modes may cluster, and whether the rear wall is diffused or absorbed.
        </p>
      </header>

      <div className="grid gap-2">
        {USE_CASE_LIST.map((item) => {
          const selected = item.id === useCase
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setUseCase(item.id)}
              className={`rounded-xl border px-3 py-3 text-left ${
                selected ? 'border-zinc-100 bg-zinc-100 text-zinc-950' : 'border-zinc-800 bg-zinc-950 text-zinc-100'
              }`}
            >
              <div className="font-medium">{item.name}</div>
              <div className={`mt-1 text-sm ${selected ? 'text-zinc-700' : 'text-zinc-400'}`}>{item.summary}</div>
            </button>
          )
        })}
      </div>

      <div className="rounded-xl border border-zinc-800 p-3">
        <h3 className="text-sm font-medium">Target RT60 for {preset.name}</h3>
        <p className="mt-1 text-xs text-zinc-400">
          Modal variance allowed: {preset.modalVariancePercent}%. Rear wall: {preset.rearStrategy}.
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {OCTAVE_BANDS.map((band) => {
            const measured = report.rt60.bands.find((entry) => entry.band === band)
            return (
              <div key={band} className="rounded-lg bg-zinc-900 px-2 py-2">
                <div className="text-xs text-zinc-400">{octaveLabel(band)}</div>
                <div className="text-sm font-medium">{preset.targetRt60[band].toFixed(2)} s</div>
                <div className="text-xs text-zinc-500">Now {measured ? formatSeconds(measured.sabine) : '—'}</div>
              </div>
            )
          })}
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-300">
          {preset.priority.map((line) => (
            <li key={line}>{line}</li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => setStep(3)}
        className="w-full rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950"
      >
        Continue to acoustic view
      </button>
    </section>
  )
}
