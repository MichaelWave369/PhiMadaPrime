import { reviewConstructHandoff } from './construct-handoff.mjs';

// Independently pinned bytes from PhiKeyhole369's R2 candidate. Not a trust root.
export const CONSTRUCT_CATALOG_SHA256 = '71d8bea91e82b21473b6216dbaff3cf286fdec6547adb32bf31271692c7c6c89';
const refused = () => ({accepted:false, authority:'none', execution:'blocked', receipt:null});

export async function reviewRegisteredHandoff(proposalText, catalogText, {exportReceipt = false} = {}) {
  if (typeof catalogText !== 'string' || catalogText.length > 4096) return refused();
  let catalog;
  try {
    const bytes = new TextEncoder().encode(catalogText);
    if (bytes.length > 4096) return refused();
    const digest = await globalThis.crypto.subtle.digest('SHA-256', bytes);
    const actual = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2,'0')).join('');
    if (actual !== CONSTRUCT_CATALOG_SHA256) return refused();
    catalog = JSON.parse(catalogText);
  } catch { return refused(); }
  const reviewed = reviewConstructHandoff(proposalText);
  if (!reviewed.accepted || !catalog.entries.some(e => e.producer === reviewed.proposal.producer &&
      e.capability === reviewed.proposal.capability && e.handoff === reviewed.proposal.format &&
      e.mode === 'review-only' && e.authority === 'none' && e.evidence === 'synthetic-only')) return refused();
  // No proposal identifier, numerical parameters, raw input, timestamp or personal data.
  const receipt = exportReceipt === true ? {
    format:'phi.construct.review-receipt/1', capability:reviewed.proposal.capability,
    producer:reviewed.proposal.producer, catalogSha256:CONSTRUCT_CATALOG_SHA256,
    evidence:'synthetic-unverified', result:'schema-reviewed', authority:'none',
    execution:'blocked', persistence:'not-authorized'
  } : null;
  return {accepted:true, authority:'none', execution:'blocked', receipt};
}
