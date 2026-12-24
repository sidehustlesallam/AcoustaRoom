import type { UnitSystem } from '../types/room'

export const METERS_PER_FOOT = 0.3048

export function metersToFeet(meters: number): number {
  return meters / METERS_PER_FOOT
}

export function feetToMeters(feet: number): number {
  return feet * METERS_PER_FOOT
}

export function formatLength(meters: number, units: UnitSystem, digits = 2): string {
  if (!Number.isFinite(meters)) return '—'
  if (units === 'metric') {
    if (Math.abs(meters) < 1) return `${Math.round(meters * 100)} cm`
    return `${meters.toFixed(digits)} m`
  }
  const totalInches = metersToFeet(meters) * 12
  const feet = Math.floor(totalInches / 12)
  const inches = Math.round(totalInches - feet * 12)
  if (inches === 12) return `${feet + 1} ft 0 in`
  return `${feet} ft ${inches} in`
}

export function formatArea(squareMeters: number, units: UnitSystem): string {
  if (units === 'metric') return `${squareMeters.toFixed(2)} m²`
  return `${(squareMeters / (METERS_PER_FOOT * METERS_PER_FOOT)).toFixed(1)} ft²`
}

export function formatVolume(cubicMeters: number, units: UnitSystem): string {
  if (units === 'metric') return `${cubicMeters.toFixed(2)} m³`
  const feet = METERS_PER_FOOT
  return `${(cubicMeters / (feet * feet * feet)).toFixed(0)} ft³`
}

/** Parse a metric or imperial field. Metric values are metres; imperial values are decimal feet. */
export function parseLengthInput(raw: string, units: UnitSystem): number | null {
  const value = Number(raw)
  if (!Number.isFinite(value) || value <= 0) return null
  return units === 'metric' ? value : feetToMeters(value)
}

export function lengthInputValue(meters: number, units: UnitSystem): string {
  if (units === 'metric') return meters.toFixed(2)
  return metersToFeet(meters).toFixed(2)
}
