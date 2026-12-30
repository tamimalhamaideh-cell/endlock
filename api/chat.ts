import type { IncomingMessage, ServerResponse } from 'node:http';
import { handleNexusChatRequest } from '../server/nexusChatHandler.ts';

async function readNodeBody(req: IncomingMessage): Promise<string> {
  return await new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (c) => chunks.push(Buffer.isBuffer(c) ? c : Buffer.from(c)));
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

export default async function handler(req: IncomingMessage, res: ServerResponse): Promise<void> {
  const method = (req.method || 'GET').toUpperCase();
  const host = req.headers.host || 'localhost:3000';
  const proto = req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
  const url = `${proto}://${host}${req.url || '/api/chat'}`;
  const headers = new Headers();
  for (const [k, v] of Object.entries(req.headers)) {
    if (k.toLowerCase() === 'content-length') continue;
    if (typeof v === 'string') headers.set(k, v);
    else if (Array.isArray(v)) headers.set(k, v.join(', '));
  }
  const hasBody = method !== 'GET' && method !== 'HEAD' && method !== 'OPTIONS';
  const body = hasBody ? await readNodeBody(req) : undefined;
  const workerRes = await handleNexusChatRequest(
    new Request(url, { method, headers, body }),
    { DATABASE_URL: process.env.DATABASE_URL }
  );
  res.statusCode = workerRes.status;
  workerRes.headers.forEach((val, key) => res.setHeader(key, val));
  if (!workerRes.body) {
    res.end(await workerRes.text());
    return;
  }
  const reader = workerRes.body.getReader();
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (value) res.write(Buffer.from(value));
  }
  res.end();
}
