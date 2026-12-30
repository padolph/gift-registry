/** The sample screens under /design are for reviewing the look. Real sites never show them. */
export function isDesignPreviewEnabled(env: Partial<Record<string, string>>): boolean {
  return env.NODE_ENV !== 'production' || env.DESIGN_PREVIEW === '1';
}
