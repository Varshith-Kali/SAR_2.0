import React from 'react';
import { detectLiveSecretInText } from '../shared/rulesEngine';
import type { RequestBasicsData } from '../shared/types';

export function RequestContextFields({ basics, readOnly, onChange }: {
  basics: RequestBasicsData;
  readOnly: boolean;
  onChange: (patch: Partial<RequestBasicsData>) => void;
}) {
  const issue = detectLiveSecretInText(basics.projectName) || detectLiveSecretInText(basics.businessRequirement);
  return <section className="request-context" aria-label="Request context">
    <label htmlFor="project-name"><span>Project / request name <b>*</b></span><input id="project-name" maxLength={200} required disabled={readOnly} value={basics.projectName} placeholder="e.g. Merchant settlement gateway" onChange={e => onChange({ projectName: e.target.value })} /></label>
    <label htmlFor="business-purpose"><span>Business requirement & purpose <b>*</b></span><textarea id="business-purpose" maxLength={1500} required rows={3} disabled={readOnly} value={basics.businessRequirement} placeholder="Describe the business objective, proposed change and expected outcome. Include systems or integrations where helpful." onChange={e => onChange({ businessRequirement: e.target.value })} /></label>
    {issue && <p role="alert" className="request-context-error">Remove secrets or unsafe content before continuing.</p>}
  </section>;
}
