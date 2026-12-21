export declare class HttpError extends Error { status: number; code: string }
export declare function resetJwksCache(): void
export declare function verifyAccess(req: Request, env: Record<string, string | undefined>): Promise<{ email: string }>
export declare function handle(req: Request, env: Record<string, string | undefined>, ctx?: { waitUntil?(p: Promise<unknown>): void }): Promise<Response>
declare const worker: { fetch(req: Request, env: Record<string, string | undefined>, ctx?: unknown): Promise<Response> }
export default worker
