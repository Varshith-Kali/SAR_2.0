import React from 'react';
import { ArrowRight, Edit3, Layers, MapPin, Network, Users } from 'lucide-react';
import { PATTERN_FRAMES, patternSelectionRows } from '../shared/securityPatterns';
import type { DefinitionVersion, SARRecord } from '../shared/types';

const icons = { WHO: Users, HOW: Network, WHERE: MapPin, WHAT: Layers };
export function SecurityPatternSummary({ sar, definition, onEdit }: { sar: SARRecord; definition: DefinitionVersion; onEdit?: (stage: number) => void }) {
  const rows = patternSelectionRows(sar, definition);
  return <div className="pattern-summary" aria-label="Selected security pattern">{PATTERN_FRAMES.map((frame, index) => {
    const Icon = icons[frame.dimension];
    return <section key={frame.dimension}>
      <div className="pattern-summary-header"><Icon size={15} /><h3>{frame.dimension}</h3><span>{frame.title}</span>{onEdit && <button type="button" aria-label={`Edit ${frame.dimension} pattern`} onClick={() => onEdit(frame.stage)}><Edit3 size={14} /></button>}</div>
      {index < PATTERN_FRAMES.length - 1 && <span className="pattern-summary-connector" aria-hidden="true"><ArrowRight size={12} /></span>}
      <div className="pattern-summary-content">{rows.filter(r => r.dimension === frame.dimension && r.values.length).map(row => <div className="pattern-summary-node" key={row.id}><h4>{row.axis}</h4><div className="pattern-summary-values">{row.values.map(value => <span key={value}>{value}</span>)}</div></div>)}{!rows.some(r => r.dimension === frame.dimension && r.values.length) && <p>No selections captured.</p>}</div>
    </section>;
  })}</div>;
}
