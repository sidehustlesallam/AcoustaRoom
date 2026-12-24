import { createContext, createElement, useContext, type ReactNode } from 'react'

export const featureFlags = {
  /** L-shapes, alcoves and sloped ceilings. */
  complexRoomShapes: true,
  /** Verified commercial SKU mappings alongside generic specs. */
  brandedCatalog: true,
  /** Speaker-boundary interference and early-reflection solvers. */
  sbirAndRayTracing: true,
  /** Printable report and DIY cut-list export. */
  pdfAndCutListExport: true,
  /** Curtains, bookshelves, rugs and sofas as acoustic solutions. */
  furnitureAsTreatment: true,
} as const

export type FeatureFlag = keyof typeof featureFlags

const FeatureFlagContext = createContext(featureFlags)

export function FeatureFlagProvider({ children }: { children: ReactNode }) {
  return createElement(FeatureFlagContext.Provider, { value: featureFlags }, children)
}

export function useFeature(flag: FeatureFlag): boolean {
  return useContext(FeatureFlagContext)[flag]
}

export function FeatureGate({
  flag,
  children,
  fallback = null,
}: {
  flag: FeatureFlag
  children: ReactNode
  fallback?: ReactNode
}) {
  return useFeature(flag) ? children : fallback
}
