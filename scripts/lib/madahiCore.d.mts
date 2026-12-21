export function cleanTitle(t: string): string
export function buildMadahi(items: unknown, meta: unknown, opts: { allowedHosts: string[]; categoryIds: string[]; artistAliases?: Record<string, string> }): { out: { count?: number; hidden?: number; tagged?: number; items: Record<string, unknown>[] }; errors: string[]; warnings: string[] }
export function resolveArtist(raw: unknown, aliases?: Record<string, string>): string
