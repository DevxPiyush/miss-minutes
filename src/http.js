const MAX_BODY_BYTES = 128 * 1024;
export function sendJSON(res, status, value) {
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
  });
  res.end(JSON.stringify(value));
}
export class RequestError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
export async function getJSON(req) {
  if (
    !String(req.headers['content-type'] || '')
      .toLowerCase()
      .startsWith('application/json')
  ) {
    throw new RequestError(415, 'Expected a JSON request.');
  }
  const declared = Number(req.headers['content-length'] || 0);
  if (declared > MAX_BODY_BYTES)
    throw new RequestError(413, 'Request is too large.');
  let size = 0;
  const chunks = [];
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES)
      throw new RequestError(413, 'Request is too large.');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new RequestError(400, 'Invalid JSON request.');
  }
}
