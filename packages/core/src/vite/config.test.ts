import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import fg from 'fast-glob';
import { isFileServingAllowed, resolveConfig } from 'vite';
import { describe, expect, it } from 'vitest';
import { createViteConfig } from './config.ts';

const coreNodeModules = fileURLToPath(new URL('../../node_modules', import.meta.url));

describe('createViteConfig server.fs.allow', () => {
  it('serves URL-fetched dependency files to a project outside any workspace', async () => {
    const project = await fs.realpath(await fs.mkdtemp(path.join(os.tmpdir(), 'open-pdf-hosted-')));
    try {
      const { server } = await createViteConfig({ userCwd: project, config: {} });
      const resolved = await resolveConfig(
        { root: project, configFile: false, logLevel: 'silent', server: { fs: server?.fs } },
        'serve',
      );
      for (const relative of [
        'takumi-pdf/pkg/takumi_pdf_wasm_bg.wasm',
        'pdfjs-dist/build/pdf.worker.min.mjs',
        '@fontsource-variable/geist/files/geist-latin-wght-normal.woff2',
      ]) {
        const file = await fs.realpath(path.join(coreNodeModules, relative));
        expect(isFileServingAllowed(resolved, `/@fs${file}`), relative).toBe(true);
      }
    } finally {
      await fs.rm(project, { recursive: true, force: true });
    }
  });
});

describe('createViteConfig optimizeDeps.entries', () => {
  it('scans every doc for dependencies at dev start', async () => {
    const project = await fs.realpath(
      await fs.mkdtemp(path.join(os.tmpdir(), 'open-pdf-entries-')),
    );
    try {
      for (const file of ['invoice/index.tsx', 'invoice/parts.tsx', 'notes.tsx']) {
        await fs.mkdir(path.dirname(path.join(project, 'docs', file)), { recursive: true });
        await fs.writeFile(path.join(project, 'docs', file), 'export default [];\n');
      }
      const config = await createViteConfig({ userCwd: project, config: {} });
      const entries = (
        await fg(config.optimizeDeps?.entries as string[], { cwd: config.root, absolute: true })
      ).map((file) => path.normalize(file));
      expect(entries).toContain(path.join(config.root as string, 'main.tsx'));
      expect(entries).toContain(path.join(project, 'docs', 'invoice', 'index.tsx'));
      expect(entries).not.toContain(path.join(project, 'docs', 'invoice', 'parts.tsx'));
      expect(entries).not.toContain(path.join(project, 'docs', 'notes.tsx'));
    } finally {
      await fs.rm(project, { recursive: true, force: true });
    }
  });
});
