import { USE_CASE_LIST, USE_CASE_PRESETS } from '../data/presets'
import { formatSeconds, octaveLabel } from '../engine/acoustics'
import { plainBandLabel } from '../copy/plain'
import { useAcousticReports } from '../hooks/useAcousticReports'
import { useProjectStore } from '../store/projectStore'
import { OCTAVE_BANDS } from '../types/room'

function plainSummary(id: string): string {
  const map: Record<string, string> = {
    cinema: 'Keep bass tight, surrounds quiet, and the back of the room open rather than dead.',
    hifi: 'Keep the sound even, the stereo picture steady, and the back wall from slapping sound straight back.',
    studio: 'Make the room quiet and short-sounding so you hear the mix, not the room.',
    podcast: 'Make speech dry, with little ring and little echo into the microphone.',
    living: 'Take the harsh slap out of a hard room and keep it comfortable to sit in.',
  }
  return map[id] ?? ''
}

function plainPriority(line: string): string {
  const map: Record<string, string> = {
    'Bass control at the corners': 'Calm the bass in the corners',
    'Side-wall and ceiling reflections': 'Soften the first bounces off the side walls and ceiling',
    'Rear-wall diffusion': 'Scatter the echo from the wall behind you',
    'Length-mode bass control': 'Stop bass booming along the length of the room',
    'First reflections at the side walls': 'Soften the first bounce off the side walls',
    'Rear diffusion': 'Scatter the sound coming back from behind you',
    'Modal control below 150 Hz': 'Keep low bass from booming',
    'Broadband absorption at reflection points': 'Absorb the first bounces with thick panels',
    'Absorptive rear wall': 'Soak up the sound that hits the back wall',
    'Kill flutter echo': 'Stop the ringing slap between bare walls',
    'Absorb the wall behind the microphone': 'Soften the wall behind the microphone',
    'Soften the ceiling bounce': 'Soften the bounce off the ceiling',
    'Rugs and curtains first': 'Start with a rug and curtains',
    'Soften parallel walls': 'Soften the facing walls',
    'Corner bass if the room booms': 'Add corner bass traps if the room booms',
  }
  return map[line] ?? line
}

export function PurposeTargets() {
  const useCase = useProjectStore((state) => state.useCase)
  const setUseCase = useProjectStore((state) => state.setUseCase)
  const setStep = useProjectStore((state) => state.setStep)
  const simplified = useProjectStore((state) => state.simplified)
  const preset = USE_CASE_PRESETS[useCase]
  const { before: report } = useAcousticReports()

  return (
    <section className="space-y-4">
      <header>
        <h2 className="text-lg font-semibold tracking-tight">{simplified ? 'What is the room for?' : 'Purpose and targets'}</h2>
        <p className="mt-1 text-sm text-zinc-400">
          {simplified
            ? 'Pick the closest use. That choice sets how quiet and how dry the room should feel.'
            : 'The preset sets the RT60 target, how tightly modes may cluster, and whether the rear wall is diffused or absorbed.'}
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
              <div className={`mt-1 text-sm ${selected ? 'text-zinc-700' : 'text-zinc-400'}`}>{simplified ? plainSummary(item.id) : item.summary}</div>
            </button>
          )
        })}
      </div>

      <div className="rounded-xl border border-zinc-800 p-3">
        <h3 className="text-sm font-medium">{simplified ? `How long sound should linger for ${preset.name}` : `Target RT60 for ${preset.name}`}</h3>
        <p className="mt-1 text-xs text-zinc-400">
          {simplified
            ? `Bass notes should not pile up too tightly. The back wall should ${preset.rearStrategy === 'diffusion' ? 'scatter sound' : 'soak sound up'}.`
            : `Modal variance allowed: ${preset.modalVariancePercent}%. Rear wall: ${preset.rearStrategy}.`}
        </p>
        <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {OCTAVE_BANDS.map((band) => {
            const measured = report.rt60.bands.find((entry) => entry.band === band)
            return (
              <div key={band} className="rounded-lg bg-zinc-900 px-2 py-2">
                <div className="text-xs text-zinc-400">{simplified ? plainBandLabel(band) : octaveLabel(band)}</div>
                <div className="text-sm font-medium">{preset.targetRt60[band].toFixed(2)} s</div>
                <div className="text-xs text-zinc-500">Now {measured ? formatSeconds(measured.sabine) : '—'}</div>
              </div>
            )
          })}
        </div>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-zinc-300">
          {preset.priority.map((line) => (
            <li key={line}>{simplified ? plainPriority(line) : line}</li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={() => setStep(3)}
        className="w-full rounded-xl bg-zinc-100 px-4 py-3 text-sm font-semibold text-zinc-950"
      >
        {simplified ? 'See the room' : 'Continue to acoustic view'}
      </button>
    </section>
  )
}
