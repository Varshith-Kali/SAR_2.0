import React from 'react';
import { APPLICATION_HOSTING_FIELDS, CONNECTED_APP_FLOW_FIELDS, THREAD_DIMENSIONS, resolveActiveUserThreads, resolveApplicationHostingThreads, resolveConnectedAppFlows } from '../shared/checklistChains';
import { CMDB_APPLICATIONS } from '../shared/definitions';
import type { SARRecord } from '../shared/types';

/** The detailed context formerly requested during discovery remains editable here. */
export function ArchitectureContextEditor({ sar, section, onAnswer }: {
  sar: SARRecord;
  section: 'identity' | 'integration' | 'hosting';
  onAnswer: (id: string, value: unknown) => void;
}) {
  const names = sar.basics.connectedAppIds.map(id => CMDB_APPLICATIONS.find(a => a.id === id))
    .filter(a => !!a).map(a => a.code ? `${a.canonicalName} (${a.code})` : a.canonicalName)
    .concat(sar.basics.customConnectedApps);
  const users = resolveActiveUserThreads(sar.answers);
  const flows = resolveConnectedAppFlows(sar.basics.projectName, names, sar.answers);
  const hosts = resolveApplicationHostingThreads(sar.basics.projectName, names, sar.answers);
  const key = section === 'identity' ? 'P8_THREADS' : section === 'integration' ? 'P13_APP_FLOWS' : 'P5_APP_HOSTING';
  const raw = sar.answers[key]?.value;
  const stored = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, Record<string, string>> : {};
  const rows = section === 'identity' ? users.activeUserTypes.map(u => ({ id: u.userTypeId, label: u.label }))
    : section === 'integration' ? flows.map(f => ({ id: f.appId, label: f.appLabel }))
    : hosts.map(h => ({ id: h.unitId, label: h.unitLabel }));
  const fields = section === 'identity' ? THREAD_DIMENSIONS.map(d => ({ key: d.id, label: d.shortTitle, options: d.options }))
    : section === 'integration' ? CONNECTED_APP_FLOW_FIELDS : APPLICATION_HOSTING_FIELDS;
  if (!rows.length) return null;
  return <details className="sar-glass-card border border-zinc-200 rounded-xl p-4 text-xs">
    <summary className="cursor-pointer font-semibold text-[var(--brand-ink)]">{section === 'identity' ? 'Per-user access details' : section === 'integration' ? 'Per-application integration details' : 'Per-application hosting details'}</summary>
    <p className="text-[var(--text-muted)] my-3">Add specific details where applications or user groups differ. Blank fields remain unconfirmed in the architecture preview.</p>
    <div className="space-y-4">{rows.map(row => <fieldset key={row.id} disabled={sar.status === 'submitted'} className="border border-zinc-200 p-3 rounded-lg">
      <legend className="px-2 font-semibold">{row.label}</legend>
      <div className="grid sm:grid-cols-2 gap-3">{fields.map(field => <label key={field.key} className="flex flex-col gap-1.5 text-[var(--text-secondary)]">{field.label}<select className="border border-zinc-300 rounded-lg p-2 bg-[var(--bg-surface)]" value={stored[row.id]?.[field.key] || ''} onChange={e => {
        const nextRow = { ...stored[row.id], [field.key]: e.target.value };
        if (!e.target.value) delete nextRow[field.key];
        onAnswer(key, { ...stored, [row.id]: nextRow });
      }}><option value="">Not confirmed</option>{field.options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select></label>)}</div>
    </fieldset>)}</div>
  </details>;
}
