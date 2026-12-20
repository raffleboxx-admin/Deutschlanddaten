// Zählt jede Anfrage an eine Function ohne Personenbezug (lib/nutzung.js); ohne Bindung NUTZUNG nur Durchreichen
import { zaehlen } from '../lib/nutzung.js';

export async function onRequest(ctx) {
  const r = await ctx.next();
  zaehlen(ctx.env, ctx.request, r.status);
  return r;
}
