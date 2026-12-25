export function exportBasename(projectName: string, kind: string, extension: string): string {
  const slug =
    projectName
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'room'
  const day = new Date().toISOString().slice(0, 10)
  return `${slug}-${kind}-${day}.${extension}`
}
