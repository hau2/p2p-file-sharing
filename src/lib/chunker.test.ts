import { describe, it, expect } from 'vitest';
import { getChunkCount, fileChunkGenerator, CHUNK_SIZE } from './chunker';

describe('getChunkCount', () => {
  it('returns 0 for a 0-byte file', () => {
    expect(getChunkCount(0)).toBe(0);
  });

  it('returns 1 for a 1-byte file', () => {
    expect(getChunkCount(1)).toBe(1);
  });

  it('returns 1 for exactly one chunk (64KB)', () => {
    expect(getChunkCount(64 * 1024)).toBe(1);
  });

  it('returns 2 for 64KB + 1 byte', () => {
    expect(getChunkCount(64 * 1024 + 1)).toBe(2);
  });

  it('returns 3200 for a 200MB file', () => {
    expect(getChunkCount(200 * 1024 * 1024)).toBe(3200);
  });
});

describe('fileChunkGenerator', () => {
  it('yields the correct number of chunks for a file', async () => {
    const size = 3 * CHUNK_SIZE; // 3 full chunks
    const file = new File([new ArrayBuffer(size)], 'test.bin');
    const chunks: ArrayBuffer[] = [];
    for await (const chunk of fileChunkGenerator(file)) {
      chunks.push(chunk);
    }
    expect(chunks.length).toBe(3);
  });

  it('yields correct number of chunks for non-even file size', async () => {
    const size = 2 * CHUNK_SIZE + 1000; // 2 full + 1 partial
    const file = new File([new ArrayBuffer(size)], 'test.bin');
    const chunks: ArrayBuffer[] = [];
    for await (const chunk of fileChunkGenerator(file)) {
      chunks.push(chunk);
    }
    expect(chunks.length).toBe(3);
  });

  it('last chunk has correct byte length for non-even file sizes', async () => {
    const remainder = 1000;
    const size = 2 * CHUNK_SIZE + remainder;
    const file = new File([new ArrayBuffer(size)], 'test.bin');
    const chunks: ArrayBuffer[] = [];
    for await (const chunk of fileChunkGenerator(file)) {
      chunks.push(chunk);
    }
    expect(chunks[chunks.length - 1].byteLength).toBe(remainder);
  });

  it('each chunk is an ArrayBuffer', async () => {
    const size = CHUNK_SIZE + 500;
    const file = new File([new ArrayBuffer(size)], 'test.bin');
    for await (const chunk of fileChunkGenerator(file)) {
      expect(chunk).toBeInstanceOf(ArrayBuffer);
    }
  });

  it('yields 0 chunks for an empty file', async () => {
    const file = new File([new ArrayBuffer(0)], 'empty.bin');
    const chunks: ArrayBuffer[] = [];
    for await (const chunk of fileChunkGenerator(file)) {
      chunks.push(chunk);
    }
    expect(chunks.length).toBe(0);
  });
});
