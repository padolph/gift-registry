import { isDesignPreviewEnabled } from '../designPreview';

describe('isDesignPreviewEnabled', () => {
  it('is off in production unless it is switched on explicitly', () => {
    expect(isDesignPreviewEnabled({ NODE_ENV: 'production' })).toBe(false);
    expect(isDesignPreviewEnabled({ NODE_ENV: 'production', DESIGN_PREVIEW: '0' })).toBe(false);
    expect(isDesignPreviewEnabled({ NODE_ENV: 'production', DESIGN_PREVIEW: '1' })).toBe(true);
  });

  it('is on during development', () => {
    expect(isDesignPreviewEnabled({ NODE_ENV: 'development' })).toBe(true);
  });
});
