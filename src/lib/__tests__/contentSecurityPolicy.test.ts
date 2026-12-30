import { buildContentSecurityPolicy } from '../contentSecurityPolicy';

function directive(policy: string, name: string): string {
  const found = policy.split('; ').find((part) => part.startsWith(`${name} `));
  if (!found) throw new Error(`Missing directive: ${name}`);
  return found;
}

describe('buildContentSecurityPolicy', () => {
  const policy = buildContentSecurityPolicy({ nonce: 'abc123', isDevelopment: false });

  it('allows only scripts and styles that carry the nonce', () => {
    expect(directive(policy, 'script-src')).toBe("script-src 'self' 'nonce-abc123' 'strict-dynamic'");
    expect(directive(policy, 'style-src')).toBe("style-src 'self' 'nonce-abc123'");
  });

  it('never allows unsafe code in production', () => {
    expect(policy).not.toContain('unsafe-');
  });

  it('blocks framing, plugins and off-site form posts', () => {
    expect(directive(policy, 'frame-ancestors')).toBe("frame-ancestors 'none'");
    expect(directive(policy, 'object-src')).toBe("object-src 'none'");
    expect(directive(policy, 'base-uri')).toBe("base-uri 'none'");
    expect(directive(policy, 'form-action')).toBe("form-action 'self'");
    expect(directive(policy, 'default-src')).toBe("default-src 'self'");
  });

  it('allows eval and inline styles only in development', () => {
    const dev = buildContentSecurityPolicy({ nonce: 'abc123', isDevelopment: true });
    expect(directive(dev, 'script-src')).toContain("'unsafe-eval'");
    expect(directive(dev, 'style-src')).toBe("style-src 'self' 'unsafe-inline'");
  });
});
