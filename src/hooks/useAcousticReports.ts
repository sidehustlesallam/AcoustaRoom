import { useMemo } from 'react'
import { featureFlags } from '../config/featureFlags'
import { computeAcousticReport } from '../engine/acoustics'
import { optimizeTreatments } from '../engine/optimizer'
import { useProject } from '../store/projectStore'

/** One before/after report pair for the current room, reused by Treat and Report. */
export function useAcousticReports() {
  const project = useProject()
  const recommended = useMemo(
    () =>
      optimizeTreatments(project, {
        catalogMode: project.catalogMode,
        furnitureAsTreatment: featureFlags.furnitureAsTreatment,
      }),
    [project],
  )
  const placed = project.treatments
  const afterTreatments = placed.length > 0 ? placed : recommended
  const before = useMemo(() => computeAcousticReport(project, []), [project])
  const after = useMemo(() => computeAcousticReport(project, afterTreatments), [project, afterTreatments])
  return { project, recommended, placed, afterTreatments, before, after }
}
