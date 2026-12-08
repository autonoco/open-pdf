import { createHash } from 'node:crypto';
import type { ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

/**
 * Stamps an RFC 9530 `Content-Digest` on every response the dev server sends in one
 * piece (Vite's transformed modules, pre-bundled deps, HTML). A host that relays the
 * server, such as Buttons' app host behind Cloudflare Containers, checks it to catch a
 * body whose bytes arrived out of order and fetch it again. Streamed responses, such as
 * static files, carry no digest: their body is not known before the headers go out.
 */
export function contentDigestPlugin(): Plugin {
  return {
    name: 'open-pdf:content-digest',
    apply: 'serve',
    configureServer(server) {
      // Added directly, so it runs before Vite's own middlewares send anything.
      server.middlewares.use((req, res, next) => {
        stampContentDigest(req.method, res);
        next();
      });
    },
  };
}

export function stampContentDigest(method: string | undefined, res: ServerResponse) {
  // Node sends no body with a HEAD, so a digest of what a handler passed to end() would be wrong.
  if (method === 'HEAD') return;
  const end = res.end;
  res.end = function (this: ServerResponse, ...args: unknown[]) {
    const [chunk, encoding] = args;
    if (!this.headersSent && (typeof chunk === 'string' || chunk instanceof Uint8Array)) {
      const body =
        typeof chunk === 'string'
          ? Buffer.from(chunk, typeof encoding === 'string' ? (encoding as BufferEncoding) : 'utf8')
          : chunk;
      this.setHeader(
        'Content-Digest',
        `sha-256=:${createHash('sha256').update(body).digest('base64')}:`,
      );
    }
    return (end as (...a: unknown[]) => ServerResponse).apply(this, args);
  } as ServerResponse['end'];
}
