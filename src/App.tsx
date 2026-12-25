import { lazy, Suspense, useEffect, useState } from 'react'
import { FeatureFlagProvider } from './config/featureFlags'
import { FloorPlan2D } from './components/FloorPlan2D'
import { PurposeTargets } from './components/PurposeTargets'
import { ReportsAndBOM } from './components/ReportsAndBOM'
import { useProjectStore } from './store/projectStore'
import { exportBasename } from './utils/exportName'

const RoomViewer3D = lazy(() => import('./components/RoomViewer3D').then((module) => ({ default: module.RoomViewer3D })))

function downloadProject(name: string, json: string) {
  const blob = new Blob([json], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = exportBasename(name, 'project', 'json')
  link.click()
  URL.revokeObjectURL(url)
}

export default function App() {
  const step = useProjectStore((state) => state.step)
  const setStep = useProjectStore((state) => state.setStep)
  const units = useProjectStore((state) => state.units)
  const setUnits = useProjectStore((state) => state.setUnits)
  const name = useProjectStore((state) => state.name)
  const setName = useProjectStore((state) => state.setName)
  const resetProject = useProjectStore((state) => state.resetProject)
  const exportJson = useProjectStore((state) => state.exportJson)
  const simplified = useProjectStore((state) => state.simplified)
  const setSimplified = useProjectStore((state) => state.setSimplified)
  const notice = useProjectStore((state) => state.notice)
  const setNotice = useProjectStore((state) => state.setNotice)
  const [confirmReset, setConfirmReset] = useState(false)

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(null), 6000)
    return () => window.clearTimeout(timer)
  }, [notice, setNotice])

  const steps = [
    { id: 1 as const, label: 'Room' },
    { id: 2 as const, label: simplified ? 'Use' : 'Purpose' },
    { id: 3 as const, label: simplified ? 'See it' : 'Treat' },
    { id: 4 as const, label: simplified ? 'Buy' : 'Report' },
  ]

  return (
    <FeatureFlagProvider>
      <div className="mx-auto min-h-screen w-full max-w-6xl px-3 pb-8 pt-4">
        <header className="no-print mb-3 space-y-3">
          <div>
            <p className="text-sm uppercase tracking-[0.2em] text-zinc-400">AcoustaRoom</p>
            <label className="mt-1 block text-sm text-zinc-400">
              Project name
              <input
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-lg font-semibold tracking-tight text-zinc-100 outline-none"
                aria-label="Project name"
              />
            </label>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={simplified}
              onClick={() => setSimplified(!simplified)}
              className={`rounded-full px-3 py-2 text-sm ${simplified ? 'bg-zinc-100 text-zinc-950' : 'border border-zinc-700'}`}
            >
              {simplified ? 'Simple view: On' : 'Simple view: Off'}
            </button>
            <div className="flex rounded-full border border-zinc-700 p-1" role="group" aria-label="Units">
              <button
                type="button"
                aria-pressed={units === 'metric'}
                onClick={() => setUnits('metric')}
                className={`rounded-full px-3 py-1 text-sm ${units === 'metric' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-300'}`}
              >
                m
              </button>
              <button
                type="button"
                aria-pressed={units === 'imperial'}
                onClick={() => setUnits('imperial')}
                className={`rounded-full px-3 py-1 text-sm ${units === 'imperial' ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-300'}`}
              >
                ft
              </button>
            </div>
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="rounded-full border border-red-900 px-3 py-2 text-sm text-red-300"
            >
              Reset
            </button>
          </div>
        </header>

        <p className="no-print mb-3 text-sm text-zinc-400">
          {simplified
            ? 'Describe the room, pick what it is for, see the treatment, then get a shopping list.'
            : 'Four steps: room layout, purpose targets, 3D treatment, then the shopping list and charts.'}
        </p>

        {confirmReset && (
          <div className="no-print mb-3 rounded-xl border border-red-900 p-3">
            <p className="text-sm text-zinc-200">Reset this room to the starting layout? Save a project file first if you want to keep it.</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                type="button"
                className="rounded-lg border border-zinc-700 px-3 py-2 text-sm"
                onClick={() => downloadProject(name, exportJson())}
              >
                Save project first
              </button>
              <button
                type="button"
                className="rounded-lg bg-red-200 px-3 py-2 text-sm font-medium text-zinc-950"
                onClick={() => {
                  resetProject()
                  setConfirmReset(false)
                }}
              >
                Reset room
              </button>
              <button type="button" className="rounded-lg border border-zinc-700 px-3 py-2 text-sm" onClick={() => setConfirmReset(false)}>
                Cancel
              </button>
            </div>
          </div>
        )}

        {notice && (
          <div className="no-print mb-3 flex items-start justify-between gap-3 rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm text-zinc-100" role="status">
            <p>{notice}</p>
            <button type="button" className="text-zinc-400" onClick={() => setNotice(null)}>
              Dismiss
            </button>
          </div>
        )}

        <nav className="no-print mb-4 grid grid-cols-4 gap-1 rounded-xl border border-zinc-800 p-1">
          {steps.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setStep(item.id)}
              className={`rounded-lg px-1 py-2 text-sm font-medium ${step === item.id ? 'bg-zinc-100 text-zinc-950' : 'text-zinc-400'}`}
            >
              {item.id}. {item.label}
            </button>
          ))}
        </nav>

        {step === 1 && <FloorPlan2D />}
        {step === 2 && <PurposeTargets />}
        {step === 3 && (
          <Suspense fallback={<p className="text-sm text-zinc-400">Loading the 3D room…</p>}>
            <RoomViewer3D />
          </Suspense>
        )}
        {step === 4 && <ReportsAndBOM />}
      </div>
    </FeatureFlagProvider>
  )
}
