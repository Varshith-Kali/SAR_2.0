import type { SARRecord } from './types';

/** One display identity for intake, restored drafts, AI context and exports. */
export function requestNumber(value?: string): string {
  const token = String(value || '').trim().toUpperCase().replace(/^SAR-/, '');
  // Migrate the retired CardVault demo identifier to the requested RITM example.
  if (token === 'CHG0081940') return 'RITM7884499';
  const match = /^(?:RITM|CHG|INC)?(\d{7})$/.exec(token);
  if (match) return `RITM${match[1]}`;
  // Stable migration for older locally generated SAR-YYYY-NNNN drafts.
  const legacy = /^2026-(\d{4})$/.exec(token);
  if (legacy) return `RITM202${legacy[1]}`;
  const bytes = new Uint32Array(1);
  globalThis.crypto.getRandomValues(bytes);
  return `RITM${1000000 + bytes[0] % 9000000}`;
}

export function normalizeRequestIdentity(sar: SARRecord): SARRecord {
  const displayId = requestNumber(sar.basics.ticketNo || sar.displayId);
  return { ...sar, displayId, basics: { ...sar.basics, ticketNo: displayId } };
}
