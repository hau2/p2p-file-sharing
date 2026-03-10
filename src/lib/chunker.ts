import { CHUNK_SIZE } from '../types/transfer';

export { CHUNK_SIZE };

/**
 * Returns the number of chunks a file of given size will produce.
 */
export function getChunkCount(fileSize: number): number {
  if (fileSize === 0) return 0;
  return Math.ceil(fileSize / CHUNK_SIZE);
}

/**
 * Async generator that yields ArrayBuffer chunks of CHUNK_SIZE bytes from the file.
 */
export async function* fileChunkGenerator(file: File): AsyncGenerator<ArrayBuffer> {
  let offset = 0;
  while (offset < file.size) {
    const slice = file.slice(offset, offset + CHUNK_SIZE);
    const buffer = await slice.arrayBuffer();
    yield buffer;
    offset += CHUNK_SIZE;
  }
}
