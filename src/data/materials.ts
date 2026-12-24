import type { BrandedProduct, Material, MaterialId, OctaveValues } from '../types/room'

const bands = (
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

/**
 * Typical random-incidence octave-band coefficients from architectural tables
 * (Cox & D'Antonio, Master Handbook of Acoustics, and widely published ISO-style data).
 * Coefficients at 63 Hz are stated explicitly: resonant panels (drywall, glass, doors)
 * absorb more at low frequency than at 250–500 Hz, while porous finishes absorb less.
 */
export const MATERIALS: Record<MaterialId, Material> = {
  drywall_studs: {
    id: 'drywall_studs',
    name: 'Plasterboard / drywall on studs',
    category: 'surface',
    alpha: bands(0.2, 0.29, 0.1, 0.05, 0.04, 0.07, 0.09),
    notes: '13 mm gypsum board on timber or steel studs. Panel resonance raises 63–125 Hz absorption.',
  },
  brick_concrete: {
    id: 'brick_concrete',
    name: 'Brick / concrete',
    category: 'surface',
    alpha: bands(0.02, 0.02, 0.03, 0.03, 0.04, 0.05, 0.07),
    notes: 'Unpainted or painted masonry. Very little absorption; rooms stay bright and bass-heavy.',
  },
  plaster: {
    id: 'plaster',
    name: 'Plaster on masonry',
    category: 'surface',
    alpha: bands(0.02, 0.02, 0.03, 0.04, 0.05, 0.04, 0.03),
    notes: 'Smooth plaster on brick or block. Hard and reflective except for a slight low-frequency loss.',
  },
  hardwood: {
    id: 'hardwood',
    name: 'Hardwood floor',
    category: 'surface',
    alpha: bands(0.15, 0.15, 0.11, 0.1, 0.07, 0.06, 0.07),
    notes: 'Wood boards on joists. Some low-frequency panel absorption; hard at mid and high frequencies.',
  },
  carpet: {
    id: 'carpet',
    name: 'Carpet',
    category: 'surface',
    alpha: bands(0.02, 0.03, 0.06, 0.14, 0.37, 0.6, 0.65),
    notes: 'Heavy carpet on a solid floor. Strong high-frequency absorption, weak below 250 Hz.',
  },
  tile: {
    id: 'tile',
    name: 'Tile',
    category: 'surface',
    alpha: bands(0.01, 0.01, 0.01, 0.01, 0.02, 0.02, 0.02),
    notes: 'Ceramic or stone tile. Almost perfectly reflective.',
  },
  glass_window: {
    id: 'glass_window',
    name: 'Glass window',
    category: 'opening',
    alpha: bands(0.3, 0.35, 0.25, 0.18, 0.12, 0.07, 0.04),
    notes: 'Ordinary window glass. Low-frequency pane resonance; reflective above about 500 Hz.',
  },
  wood_door: {
    id: 'wood_door',
    name: 'Wood door',
    category: 'opening',
    alpha: bands(0.15, 0.14, 0.1, 0.06, 0.08, 0.1, 0.1),
    notes: 'Hollow or solid timber door. Modest broadband absorption.',
  },
  heavy_curtains: {
    id: 'heavy_curtains',
    name: 'Heavy pleated curtains, 300+ gsm',
    category: 'furnishing',
    alpha: bands(0.08, 0.14, 0.35, 0.55, 0.72, 0.7, 0.65),
    notes: 'Medium-weight velour draped to about half area. Effective from roughly 250 Hz upward.',
  },
  sofa: {
    id: 'sofa',
    name: 'Upholstered sofa',
    category: 'furnishing',
    alpha: bands(0.2, 0.35, 0.5, 0.65, 0.7, 0.7, 0.65),
    notes: 'Applied to the plan area of the sofa. Fabric and cushions absorb mids and highs.',
  },
  bookshelf: {
    id: 'bookshelf',
    name: 'Filled bookshelf',
    category: 'furnishing',
    alpha: bands(0.15, 0.25, 0.4, 0.5, 0.55, 0.55, 0.5),
    notes: 'Applied to the face area. Irregular book spines scatter and absorb midrange energy.',
  },
  wardrobe: {
    id: 'wardrobe',
    name: 'Wardrobe',
    category: 'furnishing',
    alpha: bands(0.1, 0.12, 0.1, 0.08, 0.08, 0.08, 0.08),
    notes: 'Closed timber wardrobe. Mostly reflective, with a little panel absorption.',
  },
  thick_rug: {
    id: 'thick_rug',
    name: 'Thick rug with underlay',
    category: 'furnishing',
    alpha: bands(0.05, 0.08, 0.22, 0.45, 0.65, 0.72, 0.75),
    notes: 'Replaces the floor finish under its footprint. Controls floor bounce above about 500 Hz.',
  },
  mineral_wool_100: {
    id: 'mineral_wool_100',
    name: '100 mm mineral wool broadband panel',
    category: 'treatment',
    alpha: bands(0.25, 0.55, 0.9, 1.0, 1.0, 1.0, 1.0),
    notes: 'Porous absorber, typically 45–60 kg/m³ mineral wool, fabric faced. Strong from 250 Hz; useful at 125 Hz.',
  },
  corner_bass_trap: {
    id: 'corner_bass_trap',
    name: 'Floor-to-ceiling porous corner bass trap',
    category: 'treatment',
    alpha: bands(0.55, 0.85, 1.0, 1.0, 1.0, 1.0, 1.0),
    notes: 'Deep porous trap straddling a wall-wall corner. Face coefficients describe the exposed faces used in placement.',
  },
  membrane_trap: {
    id: 'membrane_trap',
    name: 'Membrane / panel bass trap',
    category: 'treatment',
    alpha: bands(0.7, 0.55, 0.3, 0.18, 0.12, 0.1, 0.08),
    notes: 'Tuned panel absorber. Peak absorption near its resonance, little effect above 250 Hz.',
  },
  qrd_diffuser: {
    id: 'qrd_diffuser',
    name: 'QRD diffuser',
    category: 'treatment',
    alpha: bands(0.1, 0.15, 0.2, 0.25, 0.3, 0.25, 0.2),
    notes: 'Quadratic-residue diffuser. Primary job is scattering; absorption stays modest.',
  },
  ceiling_cloud: {
    id: 'ceiling_cloud',
    name: '100 mm ceiling cloud',
    category: 'treatment',
    alpha: bands(0.3, 0.65, 0.95, 1.0, 1.0, 1.0, 1.0),
    notes: 'Horizontal porous absorber with an air gap. The gap improves absorption versus a flush panel.',
  },
}

export const SURFACE_MATERIAL_IDS: MaterialId[] = [
  'drywall_studs',
  'brick_concrete',
  'plaster',
  'hardwood',
  'carpet',
  'tile',
]

export const WALL_MATERIAL_IDS: MaterialId[] = ['drywall_studs', 'brick_concrete', 'plaster']

export const FLOOR_MATERIAL_IDS: MaterialId[] = ['hardwood', 'carpet', 'tile', 'brick_concrete']

const FT2_TO_M2 = 0.09290304

function sabinsToMetric(values: OctaveValues): OctaveValues {
  return {
    63: values[63] * FT2_TO_M2,
    125: values[125] * FT2_TO_M2,
    250: values[250] * FT2_TO_M2,
    500: values[500] * FT2_TO_M2,
    1000: values[1000] * FT2_TO_M2,
    2000: values[2000] * FT2_TO_M2,
    4000: values[4000] * FT2_TO_M2,
  }
}

/**
 * Branded products are reference mappings, not a live catalog.
 * Tri-Trap absorption areas come from Riverbank RAL-A06-118 per-unit sabins
 * at the octave centres, converted to square metres.
 * 244 coefficients use the manufacturer-published 125 / 500 / 2000 Hz values
 * (1.02 / 1.16 / 1.02) multiplied by the 0.61 × 1.22 m face; those coefficients
 * can exceed 1 because the lab test was J-mounted.
 * 242 / FlexRange values follow GIK's published statement that the panel matches
 * a 244 from 250 Hz upward and is comparable to about 3 inch rigid fiberglass,
 * with NRC 1.05. Monster values are a conservative face-area model; GIK also
 * publishes a manufacturer rating of 3.00 at 80 Hz, which is noted on the SKU.
 */
export const BRANDED_PRODUCTS: BrandedProduct[] = [
  {
    id: 'gik-tritrap',
    brand: 'GIK Acoustics',
    sku: 'Tri-Trap',
    name: 'GIK Acoustics Tri-Trap corner bass trap',
    kind: 'bass_trap',
    width: 0.61,
    height: 1.22,
    depth: 0.3,
    absorptionArea: sabinsToMetric(bands(8.93, 12.87, 12.78, 10.69, 8.89, 8.05, 7.43)),
    source:
      'Reference spec: Riverbank RAL-A06-118, J-mount, absorption in sabins per unit at 63–4000 Hz octave centres, converted to m². Not a purchase offer.',
    referenceOnly: true,
  },
  {
    id: 'gik-244',
    brand: 'GIK Acoustics',
    sku: '244',
    name: 'GIK Acoustics 244 Bass Trap, 600×1200×100 mm',
    kind: 'broadband_panel',
    width: 0.6,
    height: 1.2,
    depth: 0.1,
    absorptionArea: bands(0.45, 0.734, 0.8, 0.835, 0.78, 0.734, 0.74),
    source:
      'Reference spec: manufacturer-published coefficients 1.02 at 125 Hz, 1.16 at 500 Hz and 1.02 at 2 kHz on a 0.60×1.20 m face, with neighbouring bands interpolated from the same published curve shape. J-mount coefficients may exceed 1.0. Not a purchase offer.',
    referenceOnly: true,
  },
  {
    id: 'gik-242',
    brand: 'GIK Acoustics',
    sku: '242 / FlexRange',
    name: 'GIK Acoustics 242 / FlexRange panel, 600×1200 mm',
    kind: 'broadband_panel',
    width: 0.6,
    height: 1.2,
    depth: 0.089,
    absorptionArea: bands(0.28, 0.4, 0.82, 0.86, 0.78, 0.74, 0.75),
    source:
      'Reference spec: GIK states NRC 1.05 and that the 242 matches the 244 from 250 Hz to 4 kHz. 125 Hz uses the commonly cited ~3 inch rigid-fiberglass equivalent (about 0.55) times face area. Not a purchase offer.',
    referenceOnly: true,
  },
  {
    id: 'gik-monster',
    brand: 'GIK Acoustics',
    sku: 'Monster Bass Trap',
    name: 'GIK Acoustics Monster Bass Trap',
    kind: 'bass_trap',
    width: 0.6,
    height: 1.2,
    depth: 0.3,
    absorptionArea: bands(0.9, 1.15, 1.05, 0.9, 0.8, 0.75, 0.72),
    source:
      'Reference spec: conservative face-area model for planning. GIK separately publishes a manufacturer rating of 3.00 absorption coefficient at 80 Hz from Riverbank testing. Confirm current lab data before purchase. Not a purchase offer.',
    referenceOnly: true,
  },
  {
    id: 'gik-242-cloud',
    brand: 'GIK Acoustics',
    sku: '242 Cloud',
    name: 'GIK Acoustics 242 / FlexRange ceiling cloud, 600×1200 mm',
    kind: 'ceiling_cloud',
    width: 0.6,
    height: 1.2,
    depth: 0.089,
    absorptionArea: bands(0.32, 0.48, 0.84, 0.86, 0.78, 0.74, 0.75),
    source:
      'Reference spec: same 242 / FlexRange family as the wall panel, with a modest low-frequency gain for a hung cloud. Not a purchase offer.',
    referenceOnly: true,
  },
]

export function materialById(id: MaterialId): Material {
  return MATERIALS[id]
}

export function brandedById(id: string): BrandedProduct | undefined {
  return BRANDED_PRODUCTS.find((product) => product.id === id)
}

/** Multiply a coefficient table by an area to get absorption area in m². */
export function absorptionAreaFromAlpha(alpha: OctaveValues, area: number): OctaveValues {
  return {
    63: alpha[63] * area,
    125: alpha[125] * area,
    250: alpha[250] * area,
    500: alpha[500] * area,
    1000: alpha[1000] * area,
    2000: alpha[2000] * area,
    4000: alpha[4000] * area,
  }
}
