import { NextRequest } from 'next/server';
import { proxy } from '../proxy';

function policyFor(url = 'https://gifts.example.com/'): string {
  const policy = proxy(new NextRequest(url)).headers.get('Content-Security-Policy');
  if (!policy) throw new Error('No Content-Security-Policy header');
  return policy;
}

function nonceIn(policy: string): string {
  const nonce = /'nonce-([^']+)'/.exec(policy)?.[1];
  if (!nonce) throw new Error('No nonce in policy');
  return nonce;
}

describe('proxy', () => {
  it('sends a content security policy with a long random nonce', () => {
    expect(nonceIn(policyFor()).length).toBeGreaterThanOrEqual(22);
  });

  it('uses a different nonce for every request', () => {
    expect(nonceIn(policyFor())).not.toBe(nonceIn(policyFor()));
  });

  it('passes the same policy to the page so Next.js can apply the nonce', () => {
    const response = proxy(new NextRequest('https://gifts.example.com/'));
    expect(response.headers.get('x-middleware-request-content-security-policy')).toBe(
      response.headers.get('Content-Security-Policy'),
    );
  });
});
