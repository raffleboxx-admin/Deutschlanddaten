// Gemeinsamer Kopf der Tests: nachgebauter Asset-Speicher (liest public/) und Anfragekontext wie bei Cloudflare Pages.
import { readFile } from 'node:fs/promises';
export const ASSETS = { fetch: async (u) => { try { return new Response(await readFile(new URL('../public' + new URL(u).pathname, import.meta.url))); } catch { return new Response('', { status: 404 }); } } };
export const ctx = (path, params = {}) => ({ request: new Request('https://example.test' + path), env: { ASSETS }, params });
