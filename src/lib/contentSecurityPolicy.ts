interface PolicyOptions {
  nonce: string;
  /** React and the dev server need eval and inline styles, but production never does. */
  isDevelopment: boolean;
}

export function buildContentSecurityPolicy({ nonce, isDevelopment }: PolicyOptions): string {
  const scriptSources = ["'self'", `'nonce-${nonce}'`, "'strict-dynamic'"];
  if (isDevelopment) scriptSources.push("'unsafe-eval'");

  // Browsers ignore 'unsafe-inline' when a nonce is present, so use one or the other.
  const styleSources = ["'self'", isDevelopment ? "'unsafe-inline'" : `'nonce-${nonce}'`];

  return [
    "default-src 'self'",
    `script-src ${scriptSources.join(' ')}`,
    `style-src ${styleSources.join(' ')}`,
    "img-src 'self' data: blob:",
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ');
}
