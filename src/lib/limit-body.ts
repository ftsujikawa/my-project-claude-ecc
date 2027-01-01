/**
 * Returns null if the body is larger than maxBytes, without reading the rest.
 * Otherwise the whole body would be held in memory before it is validated.
 */
export async function limitBody(
  request: Request,
  maxBytes: number,
): Promise<Request | null> {
  if (!request.body) return request;
  if (Number(request.headers.get("content-length")) > maxBytes) return null;

  // Node.js can iterate over it, but TypeScript describes the browser's type.
  const body = request.body as unknown as AsyncIterable<Uint8Array>;
  // The announced size can be missing, so the bytes are counted as well.
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of body) {
    size += chunk.byteLength;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  const { url, method, headers } = request;
  return new Request(url, { method, headers, body: Buffer.concat(chunks) });
}
