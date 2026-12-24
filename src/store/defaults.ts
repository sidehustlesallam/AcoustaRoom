import type { Anchor, Opening, ProjectState } from '../types/room'

export function createDefaultProject(): ProjectState {
  const openings: Opening[] = [
    {
      id: 'door-1',
      type: 'door',
      wall: 'back',
      offset: 0.7,
      width: 0.9,
      height: 2.05,
      sill: 0,
    },
    {
      id: 'window-1',
      type: 'window',
      wall: 'right',
      offset: 2.4,
      width: 1.4,
      height: 1.2,
      sill: 0.9,
    },
  ]

  const anchors: Anchor[] = [
    { id: 'listen-1', type: 'listening', position: { x: 2.0, y: 2.85, z: 1.2 }, width: 0.42, depth: 0.42, height: 1.2, rotationDeg: 0 },
    { id: 'spk-l', type: 'speaker_left', position: { x: 1.05, y: 0.7, z: 1.05 }, width: 0.28, depth: 0.32, height: 0.45, rotationDeg: 0 },
    { id: 'spk-r', type: 'speaker_right', position: { x: 2.95, y: 0.7, z: 1.05 }, width: 0.28, depth: 0.32, height: 0.45, rotationDeg: 0 },
    { id: 'sub-1', type: 'subwoofer', position: { x: 0.45, y: 0.5, z: 0.25 }, width: 0.4, depth: 0.4, height: 0.45, rotationDeg: 0 },
    { id: 'sofa-1', type: 'sofa', position: { x: 2.0, y: 3.75, z: 0.45 }, width: 1.8, depth: 0.9, height: 0.85, rotationDeg: 0 },
  ]

  return {
    version: 1,
    name: 'Untitled room',
    units: 'metric',
    shape: 'rectangular',
    dimensions: { length: 5, width: 4, height: 2.6 },
    shapeParams: {
      cutLength: 1.6,
      cutWidth: 1.4,
      alcoveWidth: 1.6,
      alcoveDepth: 0.8,
      rearHeight: 3.2,
    },
    materials: {
      front: 'drywall_studs',
      back: 'drywall_studs',
      left: 'drywall_studs',
      right: 'drywall_studs',
      floor: 'hardwood',
      ceiling: 'drywall_studs',
    },
    openings,
    anchors,
    treatments: [],
    useCase: 'hifi',
    catalogMode: 'generic',
    comparison: 'before',
  }
}
