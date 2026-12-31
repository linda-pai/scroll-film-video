/**
 * Downloads one encode in full and reports true progress.
 *
 * Why not point <video> at the URL and let it buffer? `preload` is only a hint:
 * iOS largely ignores it, and Chrome stops buffering a paused video when it
 * likes. A seek into a part not yet buffered then waits on the network, which
 * is the stutter this technique exists to avoid. With the file in memory, every
 * seek is only a decode.
 */
export async function fetchFilm(
  url: string,
  { onProgress, signal }: { onProgress?: (share: number) => void; signal?: AbortSignal } = {},
): Promise<Blob> {
  const response = await fetch(url, { signal: signal ?? null });
  if (!response.ok || !response.body) throw new Error(`${url} answered ${response.status}`);

  const type = response.headers.get('Content-Type') ?? '';
  // Many hosts answer a missing file with index.html and status 200.
  if (type.includes('text/html')) throw new Error(`${url} is missing: the server sent a web page instead`);

  const total = Number(response.headers.get('Content-Length'));
  const chunks: BlobPart[] = [];
  let received = 0;
  const reader = response.body.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    received += value.length;
    if (total > 0) onProgress?.(Math.min(1, received / total));
  }

  // The type matters: Safari will not play a blob without one.
  return new Blob(chunks, { type: 'video/mp4' });
}
