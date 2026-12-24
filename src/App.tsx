import { FeatureFlagProvider } from './config/featureFlags'
import { FloorPlan2D } from './components/FloorPlan2D'
import { Pass2Placeholder } from './components/Pass2Placeholder'
import { PurposeTargets } from './components/PurposeTargets'
import { ReportsAndBOM } from './components/ReportsAndBOM'
import { useProjectStore } from './store/projectStore'

const STEPS = [
  { id: 1, label: 'Room' },
  { id: 2, label: 'Purpose' },
  { id: 3, label: 'Treat' },
  { id: 4, label: 'Report' },
] as const

export default function App() {
  const step = useProjectStore((state) => state.step)
  const setStep = useProjectStore((state) => state.setStep)
  const units = useProjectStore((state) => state.units)
  const setUnits = useProjectStore((state) => state.setUnits)
  const name = useProjectStore((state) => state.name)
  const setName = useProjectStore((state) => state.setName)
  const resetProject = useProjectStore((state) => state.resetProject)

  return (
    <FeatureFlagProvider>
      <div className="mx-auto min-h-screen w-full max-w-6xl px-3 pb-8 pt-4">
        <header className="no-print mb-4 flex items-start justify-between gap-3">
          <div>
            <p className="text-xs uppercase tracking-[0.2em] text-zinc-500">AcoustaRoom</p>
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 w-full bg-transparent text-xl font-semibold tracking-tight outline-none"
              aria-label="Project name"
            />
          </div>
          <div className="flex shrink-0 gap-2">
            <button
              type="button"
              onClick={() => setUnits(units === 'metric' ? 'imperial' : 'metric')}
              className="rounded-full border border-zinc-700 px-3 py-2 text-xs"
            >
              {units === 'metric' ? 'm / cm' : 'ft / in'}
            </button>
            <button type="button" onClick={resetProject} className="rounded-full border border-zinc-700 px-3 py-2 text-xs">
              Reset
            </button>
          </div>
        </header>

        <nav className="no-print mb-4 grid grid-cols-4 gap-1 rounded-xl border border-zinc-800 p-1">
          {STEPS.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(item.id)}
              className={`rounded-lg px-1 py-2 text-xs font-medium ${step === item.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400'}`}
            >
              {item.id}. {item.label}
            </button>
          ))}
        </nav>

        {step === 1 && <FloorPlan2D />}
        {step === 2 && <PurposeTargets />}
        {step === 3 && <Pass2Placeholder />}
        {step === 4 && <ReportsAndBOM />}
      </div>
    </FeatureFlagProvider>
  )
}
