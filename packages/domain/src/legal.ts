/**
 * Current versions of the legal documents users must accept (PRD §20).
 * The texts are DRAFTS for development and testing only; they must pass legal review
 * before any public release. Changing a version forces users to accept again.
 */
export const LEGAL_DOCUMENTS = {
  terms: { version: '2026-11-30-draft' },
  privacy: { version: '2026-11-30-draft' },
} as const;

export type LegalDocumentId = keyof typeof LEGAL_DOCUMENTS;
export const LEGAL_DOCUMENT_IDS = Object.keys(LEGAL_DOCUMENTS) as LegalDocumentId[];
