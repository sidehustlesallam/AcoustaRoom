import type { OctaveValues, UseCaseId, UseCasePreset } from '../types/room'

const rt = (
  hz63: number,
  hz125: number,
  hz250: number,
  hz500: number,
  hz1000: number,
  hz2000: number,
  hz4000: number,
): OctaveValues => ({
  63: hz63,
  125: hz125,
  250: hz250,
  500: hz500,
  1000: hz1000,
  2000: hz2000,
  4000: hz4000,
})

export const USE_CASE_PRESETS: Record<UseCaseId, UseCasePreset> = {
  cinema: {
    id: 'cinema',
    name: 'Home Cinema / Dolby Atmos',
    summary: 'Controlled bass, quiet surrounds, and a rear wall that stays spacious rather than dead.',
    targetRt60: rt(0.45, 0.4, 0.35, 0.32, 0.3, 0.3, 0.28),
    targetTolerance: rt(0.12, 0.1, 0.08, 0.06, 0.06, 0.06, 0.06),
    modalVariancePercent: 8,
    rearStrategy: 'diffusion',
    priority: ['Bass control at the corners', 'Side-wall and ceiling reflections', 'Rear-wall diffusion'],
  },
  hifi: {
    id: 'hifi',
    name: 'Hi-Fi Stereo Listening',
    summary: 'Even decay, stable imaging, and enough rear-wall scatter to keep the soundstage open.',
    targetRt60: rt(0.5, 0.45, 0.4, 0.38, 0.36, 0.35, 0.34),
    targetTolerance: rt(0.12, 0.1, 0.08, 0.07, 0.07, 0.07, 0.07),
    modalVariancePercent: 8,
    rearStrategy: 'diffusion',
    priority: ['Length-mode bass control', 'First reflections at the side walls', 'Rear diffusion'],
  },
  studio: {
    id: 'studio',
    name: 'Mixing / Mastering Studio',
    summary: 'A short, even decay so the mix decision is not rewritten by the room.',
    targetRt60: rt(0.35, 0.3, 0.26, 0.24, 0.22, 0.22, 0.2),
    targetTolerance: rt(0.08, 0.06, 0.05, 0.04, 0.04, 0.04, 0.04),
    modalVariancePercent: 5,
    rearStrategy: 'absorption',
    priority: ['Modal control below 150 Hz', 'Broadband absorption at reflection points', 'Absorptive rear wall'],
  },
  podcast: {
    id: 'podcast',
    name: 'Podcast / Vocal / Video Call Room',
    summary: 'A dry voice with little flutter echo and almost no late reflection into the microphone.',
    targetRt60: rt(0.32, 0.28, 0.24, 0.22, 0.2, 0.2, 0.18),
    targetTolerance: rt(0.08, 0.06, 0.05, 0.04, 0.04, 0.04, 0.04),
    modalVariancePercent: 10,
    rearStrategy: 'absorption',
    priority: ['Kill flutter echo', 'Absorb the wall behind the microphone', 'Soften the ceiling bounce'],
  },
  living: {
    id: 'living',
    name: 'Living Room / Echo Reduction',
    summary: 'Take the harsh slap out of a hard room while leaving it comfortable to sit in.',
    targetRt60: rt(0.6, 0.55, 0.5, 0.48, 0.45, 0.45, 0.42),
    targetTolerance: rt(0.15, 0.12, 0.1, 0.1, 0.1, 0.1, 0.1),
    modalVariancePercent: 12,
    rearStrategy: 'absorption',
    priority: ['Rugs and curtains first', 'Soften parallel walls', 'Corner bass if the room booms'],
  },
}

export const USE_CASE_LIST = Object.values(USE_CASE_PRESETS)
