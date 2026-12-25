import { formatHz, formatSeconds } from '../engine/acoustics'
import type { AcousticReport, Severity, TreatmentItem } from '../types/room'

export function severityWords(severity: Severity, simplified: boolean): string {
  if (!simplified) return severity
  if (severity === 'optimal') return 'looks fine'
  if (severity === 'moderate') return 'worth fixing'
  return 'needs attention'
}

export function plainWhy(item: TreatmentItem, report: AcousticReport): string {
  const mid = report.rt60.bands.find((band) => band.band === 500)
  const low = report.rt60.bands.find((band) => band.band === 125)
  const linger = mid ? formatSeconds(mid.sabine) : 'a while'
  if (item.kind === 'bass_trap') {
    const bass = low ? formatSeconds(low.sabine) : linger
    const boom = report.modes.modes[0] ? formatHz(report.modes.modes[0].frequency) : 'the lowest bass notes'
    return `Bass builds up in the corners of this room. Right now low notes hang around for about ${bass}. These corner traps soak up that boom, including the room's lowest strong note near ${boom}.`
  }
  if (item.kind === 'curtain') {
    return `The window throws sound straight back into the room. A heavy curtain over it softens that slap. Midrange sound currently lingers for about ${linger}.`
  }
  if (item.kind === 'rug') {
    return `The floor is hard, so speech and music bounce up off it and sound sharp. A thick rug under the listening spot cuts that bounce. Midrange sound currently lingers for about ${linger}.`
  }
  if (item.kind === 'diffuser') {
    return `The wall behind you sends a late echo back to the seat. A diffuser scatters that echo so the room stays lively without a hard slap. Midrange sound currently lingers for about ${linger}.`
  }
  if (item.kind === 'ceiling_cloud') {
    return `Sound from the speakers hits the ceiling and arrives at your ears a split second later, which blurs the picture. This ceiling panel absorbs that bounce. Midrange sound currently lingers for about ${linger}.`
  }
  return `This panel sits where the speakers first bounce off the wall or ceiling. Absorbing that bounce makes voices and stereo clearer. Midrange sound currently lingers for about ${linger}.`
}

export function plainLinger(seconds: number): string {
  if (!Number.isFinite(seconds)) return 'could not be calculated'
  if (seconds < 0.3) return `about ${seconds.toFixed(2)} seconds, which is quite dry`
  if (seconds < 0.5) return `about ${seconds.toFixed(2)} seconds, a comfortable everyday amount`
  return `about ${seconds.toFixed(2)} seconds, long enough to sound echoey`
}

export function plainPlacement(placement: string): string {
  return placement
    .replace(/First reflection from the (left|right) speaker, [\d.]+ ms path\./, 'Where the $1 speaker first bounces.')
    .replace('Cover the window with fullness, not a flat pane of fabric.', 'Hang it with some fullness over the window.')
    .replace('Lay it between the speakers and the listening seat.', 'Put it between the speakers and the seat.')
    .replace('Rear wall, centred near seated ear height, to scatter the late reflection.', 'On the back wall, about ear height, to scatter the echo.')
    .replace('Rear wall, to absorb the reflection coming back to the listening seat.', 'On the back wall, to soak up sound coming back to the seat.')
}

export function untreatedSummary(report: AcousticReport): string {
  const mid = report.rt60.bands.find((band) => band.band === 500)?.sabine ?? NaN
  return `In this room, ordinary midrange sound hangs around for ${plainLinger(mid)}.`
}

export function plainBandLabel(band: number): string {
  if (band <= 63) return 'Low bass'
  if (band <= 125) return 'Bass'
  if (band <= 250) return 'Low mids'
  if (band <= 500) return 'Mids'
  if (band <= 1000) return 'Upper mids'
  if (band <= 2000) return 'Highs'
  return 'Top highs'
}

export function bassSummary(report: AcousticReport, simplified: boolean): string {
  const clusters = report.modes.clusters.filter((cluster) => cluster.centerHz <= 200)
  if (simplified) {
    if (clusters.length > 0 || report.modes.severity !== 'optimal') {
      return 'Bass in this room is uneven. Treatment can calm the boom, but the notes themselves come from the room size.'
    }
    return 'Bass notes are reasonably spread out, and the room proportions are in a comfortable range.'
  }
  if (clusters.length > 0 || report.modes.severity !== 'optimal') {
    return `Mode status is ${report.modes.severity}. Bonello: ${report.modes.bonello.passed ? 'pass' : 'needs attention'}. ${report.modes.bolt.notes} Treatment changes decay; modal frequencies stay tied to the dimensions.`
  }
  return `Bonello: pass. ${report.modes.bolt.notes}`
}
