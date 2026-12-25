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
import { plainBandLabel } from '../copy/plain'
import { octaveLabel } from '../engine/acoustics'
import type { AcousticReport } from '../types/room'

export function ReportCharts({
  before,
  after,
  simplified,
  presetName,
}: {
  before: AcousticReport
  after: AcousticReport
  simplified: boolean
  presetName: string
}) {
  const rtData = before.rt60.bands.map((band, index) => ({
    name: simplified ? plainBandLabel(band.band) : octaveLabel(band.band),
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

  return (
    <>
      <section className="print-block rounded-xl border border-zinc-800 p-3">
        <h3 className="text-sm font-medium">{simplified ? 'How long sound hangs, before and after' : 'RT60 before and after'}</h3>
        <p className="mt-1 text-sm text-zinc-400">
          {simplified
            ? `Shorter is drier. The grey lines are the comfortable range for ${presetName}.`
            : `Sabine decay with the ${presetName} target. The band is the acceptable window.`}
        </p>
        <div className="mt-2 h-64 w-full">
          <ResponsiveContainer>
            <LineChart data={rtData}>
              <CartesianGrid stroke="#27272a" />
              <XAxis dataKey="name" stroke="#a1a1aa" tick={{ fontSize: 12 }} />
              <YAxis stroke="#a1a1aa" tick={{ fontSize: 12 }} unit="s" label={{ value: 'Seconds', angle: -90, position: 'insideLeft', fill: '#a1a1aa' }} />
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
      </section>

      <section className="print-block rounded-xl border border-zinc-800 p-3">
        <h3 className="text-sm font-medium">{simplified ? 'Bass notes this room boosts' : 'Room mode spectrum'}</h3>
        <p className="mt-1 text-sm text-zinc-400">
          {simplified
            ? 'Each dot is a bass note the room can boost. Higher dots are stronger. Red dots are notes that pile up on top of each other.'
            : 'Frequency is on a real axis up to 300 Hz. Height is modal energy: axial 1, tangential 0.5, oblique 0.25. Red points are stacked axial modes within 2 Hz.'}
        </p>
        <div className="mt-2 h-56 w-full">
          <ResponsiveContainer>
            <ScatterChart>
              <CartesianGrid stroke="#27272a" />
              <XAxis
                type="number"
                dataKey="frequency"
                domain={[0, 300]}
                stroke="#a1a1aa"
                tick={{ fontSize: 12 }}
                unit={simplified ? undefined : ' Hz'}
                label={{ value: simplified ? 'Bass note' : 'Frequency (Hz)', position: 'insideBottom', offset: -2, fill: '#a1a1aa' }}
              />
              <YAxis type="number" dataKey="energy" domain={[0, 1.1]} ticks={[0.25, 0.5, 1]} stroke="#a1a1aa" tick={{ fontSize: 12 }} width={42} />
              <Tooltip
                contentStyle={{ background: '#09090b', border: '1px solid #3f3f46' }}
                formatter={(value, key) => [
                  String(value),
                  key === 'energy' ? (simplified ? 'Strength' : 'Energy') : simplified ? 'Bass note' : 'Frequency',
                ]}
              />
              <Scatter data={modeData} name="Modes">
                {modeData.map((mode) => (
                  <Cell key={mode.name} fill={mode.fill} />
                ))}
              </Scatter>
            </ScatterChart>
          </ResponsiveContainer>
        </div>
      </section>
    </>
  )
}
