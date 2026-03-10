import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { assembleAndDownload } from './assembler';

describe('assembleAndDownload', () => {
  let anchorClickSpy: ReturnType<typeof vi.fn>;
  let mockAnchor: HTMLAnchorElement;

  beforeEach(() => {
    anchorClickSpy = vi.fn();
    mockAnchor = {
      click: anchorClickSpy,
      href: '',
      download: '',
      style: { display: '' },
    } as unknown as HTMLAnchorElement;

    vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
      if (tag === 'a') return mockAnchor;
      return document.createElement(tag);
    });
    vi.spyOn(document.body, 'appendChild').mockImplementation(() => mockAnchor);
    vi.spyOn(document.body, 'removeChild').mockImplementation(() => mockAnchor);

    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('creates an object URL from chunks with correct MIME type', () => {
    const chunks = [new ArrayBuffer(8), new ArrayBuffer(8)];
    assembleAndDownload(chunks, 'test.txt', 'text/plain');

    expect(URL.createObjectURL).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'text/plain' })
    );
  });

  it('creates a hidden anchor element with the download attribute set', () => {
    const chunks = [new ArrayBuffer(16)];
    assembleAndDownload(chunks, 'myfile.pdf', 'application/pdf');

    expect(document.createElement).toHaveBeenCalledWith('a');
    expect(mockAnchor.download).toBe('myfile.pdf');
  });

  it('clicks the anchor element to trigger the download', () => {
    const chunks = [new ArrayBuffer(16)];
    assembleAndDownload(chunks, 'data.bin', 'application/octet-stream');

    expect(anchorClickSpy).toHaveBeenCalledOnce();
  });

  it('revokes the object URL after a delay', () => {
    const chunks = [new ArrayBuffer(8)];
    assembleAndDownload(chunks, 'file.bin', 'application/octet-stream');

    expect(URL.revokeObjectURL).not.toHaveBeenCalled();
    vi.advanceTimersByTime(10_000);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
  });

  it('removes the anchor from the DOM after clicking', () => {
    const chunks = [new ArrayBuffer(8)];
    assembleAndDownload(chunks, 'file.bin', 'application/octet-stream');

    expect(document.body.removeChild).toHaveBeenCalledWith(mockAnchor);
  });
});
