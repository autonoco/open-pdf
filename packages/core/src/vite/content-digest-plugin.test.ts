import { createHash } from 'node:crypto';
import fs from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { createServer, type ViteDevServer } from 'vite';
import { afterEach, expect, it } from 'vitest';
import { contentDigestPlugin } from './content-digest-plugin.ts';
import { designPlugin } from './design-plugin.ts';

const cleanup: Array<() => Promise<unknown>> = [];
afterEach(async () => {
  await Promise.all(cleanup.splice(0).map((run) => run()));
});

async function serve(): Promise<{ server: ViteDevServer; url: string }> {
  const root = await fs.mkdtemp(path.join(os.tmpdir(), 'content-digest-'));
  cleanup.push(() => fs.rm(root, { recursive: true, force: true }));
  await fs.writeFile(
    path.join(root, 'index.html'),
    '<script type="module" src="/main.ts"></script>',
  );
  await fs.writeFile(
    path.join(root, 'main.ts'),
    Array.from({ length: 500 }, (_, i) => `export const word${i}: string = 'é';\n`).join(''),
  );
  await fs.mkdir(path.join(root, 'public'));
  await fs.writeFile(path.join(root, 'public', 'logo.txt'), 'static');
  const server = await createServer({
    root,
    configFile: false,
    logLevel: 'silent',
    server: { port: 0, host: '127.0.0.1' },
    optimizeDeps: { noDiscovery: true, include: [] },
    plugins: [contentDigestPlugin(), designPlugin({ userCwd: root })],
  });
  await server.listen();
  cleanup.push(() => server.close());
  const address = server.httpServer?.address() as AddressInfo;
  return { server, url: `http://127.0.0.1:${address.port}` };
}

const sha256 = (bytes: ArrayBuffer) =>
  `sha-256=:${createHash('sha256').update(Buffer.from(bytes)).digest('base64')}:`;

it('stamps the digest of the exact bytes sent for transformed modules and HTML', async () => {
  const { url } = await serve();
  for (const pathname of ['/main.ts', '/', '/@vite/client']) {
    const response = await fetch(url + pathname);
    expect(response.status).toBe(200);
    const body = await response.arrayBuffer();
    expect(body.byteLength).toBeGreaterThan(0);
    expect(response.headers.get('content-digest')).toBe(sha256(body));
  }
});

it('sends no digest with an empty 304 or a HEAD request', async () => {
  const { url } = await serve();
  const first = await fetch(`${url}/main.ts`);
  await first.arrayBuffer();
  const etag = first.headers.get('etag') ?? '';
  const revalidated = await fetch(`${url}/main.ts`, { headers: { 'if-none-match': etag } });
  expect(revalidated.status).toBe(304);
  expect(revalidated.headers.get('content-digest')).toBeNull();
  const head = await fetch(`${url}/main.ts`, { method: 'HEAD' });
  expect(head.headers.get('content-digest')).toBeNull();
});

it('leaves a streamed static file without a digest rather than a wrong one', async () => {
  const { url } = await serve();
  const response = await fetch(`${url}/logo.txt`);
  expect(await response.text()).toBe('static');
  const digest = response.headers.get('content-digest');
  if (digest !== null) expect(digest).toBe(sha256(new TextEncoder().encode('static').buffer));
});

it('sends no digest with a HEAD answered by a middleware that writes a body anyway', async () => {
  const { url } = await serve();
  const get = await fetch(`${url}/__design`);
  expect(get.status).toBe(400);
  expect(get.headers.get('content-digest')).toBe(sha256(await get.arrayBuffer()));
  const head = await fetch(`${url}/__design`, { method: 'HEAD' });
  expect(head.status).toBe(400);
  expect(head.headers.get('content-digest')).toBeNull();
});
