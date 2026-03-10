/**
 * Assembles an array of ArrayBuffer chunks into a Blob and triggers a browser download.
 * The object URL is revoked after 10 seconds to free memory.
 */
export function assembleAndDownload(
  chunks: ArrayBuffer[],
  fileName: string,
  mimeType: string
): void {
  const blob = new Blob(chunks, { type: mimeType });
  const url = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = fileName;
  anchor.style.display = 'none';

  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);

  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 10_000);
}
