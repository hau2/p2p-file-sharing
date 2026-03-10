import { buildShareUrl } from './peer';

describe('buildShareUrl', () => {
  it('constructs correct URL from peerId using window.location.origin', () => {
    // jsdom sets window.location.origin to the test server origin
    const result = buildShareUrl('abc123');
    expect(result).toBe(`${window.location.origin}/#/receive/abc123`);
  });

  it('includes the peerId in the path', () => {
    const result = buildShareUrl('xyz-789');
    expect(result).toContain('xyz-789');
  });

  it('uses hash routing pattern /#/receive/', () => {
    const result = buildShareUrl('test-id');
    expect(result).toMatch(/#\/receive\/test-id$/);
  });
});
