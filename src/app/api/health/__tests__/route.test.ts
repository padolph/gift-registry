import { checkDatabase } from '@/lib/registry';
import { GET } from '../route';

jest.mock('@/lib/registry', () => ({ checkDatabase: jest.fn() }));

describe('GET /api/health', () => {
  it('reports that the app is up without revealing anything else', async () => {
    const response = await GET();
    expect(response.status).toBe(200);
    expect(response.headers.get('Cache-Control')).toBe('no-store');
    expect(await response.json()).toEqual({ status: 'ok' });
  });

  it('reports a problem, without details, when the database does not answer', async () => {
    jest.mocked(checkDatabase).mockRejectedValueOnce(new Error('disk I/O error at /app/data'));
    const response = await GET();
    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ status: 'unavailable' });
  });
});
