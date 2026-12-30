import { readdirSync } from 'node:fs';
import path from 'node:path';

type PageModule = { default: (props: { searchParams: Promise<object> }) => unknown };

const designDir = path.join(__dirname, '..');
const pages = readdirSync(designDir, { recursive: true, encoding: 'utf8' }).filter((file) => /(^|\/)page\.tsx$/.test(file));

describe('sample screens', () => {
  afterEach(() => jest.restoreAllMocks());

  it('finds the pages to check', () => {
    expect(pages.length).toBeGreaterThanOrEqual(8);
  });

  // The page itself must refuse. A guard in the layout still sends the page's content.
  it.each(pages)('%s refuses to render on a real site', async (file) => {
    jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production', DESIGN_PREVIEW: undefined });
    const { default: Page } = (await import(path.join(designDir, file))) as PageModule;
    await expect(async () => Page({ searchParams: Promise.resolve({}) })).rejects.toMatchObject({
      digest: 'NEXT_HTTP_ERROR_FALLBACK;404',
    });
  });
});
