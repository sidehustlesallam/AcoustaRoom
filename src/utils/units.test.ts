import { describe, expect, it } from 'vitest'
import { feetToMeters, parseLengthInput } from './units'

describe('length parsing', () => {
  it('reads metric metres', () => {
    expect(parseLengthInput('4.2', 'metric')).toBeCloseTo(4.2)
  })

  it('reads imperial feet and inches', () => {
    expect(parseLengthInput('18 ft 6 in', 'imperial')).toBeCloseTo(feetToMeters(18.5))
    expect(parseLengthInput('18.5', 'imperial')).toBeCloseTo(feetToMeters(18.5))
  })

  it('rejects empty or non-positive values', () => {
    expect(parseLengthInput('', 'metric')).toBeNull()
    expect(parseLengthInput('0', 'imperial')).toBeNull()
  })
})
