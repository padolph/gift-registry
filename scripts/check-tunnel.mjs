// Run by CI inside the tunnel's network, in place of cloudflared. It checks that
// rate limits follow the address Cloudflare reports, whatever else a visitor sends.
import assert from 'node:assert/strict';
import { lookup } from 'node:dns/promises';
import http from 'node:http';

function visit(headers, path = '/api/auth/passkey/generate-authenticate-options') {
  return new Promise((resolve, reject) => {
    http
      .get({ host: 'caddy', path, headers: { Host: 'localhost', ...headers } }, (response) => {
        response.resume();
        resolve(response);
      })
      .on('error', reject);
  });
}

const page = await visit({ 'CF-Connecting-IP': '203.0.113.1' }, '/api/health');
assert.equal(page.statusCode, 200);
assert.match(page.headers['strict-transport-security'], /max-age/);

// One visitor who pretends to be someone new every time still gets stopped.
const statuses = [];
for (let i = 0; i < 80; i += 1) {
  const { statusCode } = await visit({ 'CF-Connecting-IP': '203.0.113.7', 'X-Forwarded-For': `198.51.100.${i}` });
  statuses.push(statusCode);
}
assert.equal(statuses[0], 200);
assert.equal(statuses.at(-1), 429);

// Someone else is not affected.
assert.equal((await visit({ 'CF-Connecting-IP': '203.0.113.8' })).statusCode, 200);

// cloudflared's network can't reach the app directly.
await assert.rejects(lookup('app'));
console.log('The tunnel setup works');
