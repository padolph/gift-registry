import { GET } from '../route';

describe('GET /api/health', () => {
  it('reports that the app is up without revealing anything else', async () => {
    const response = GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
