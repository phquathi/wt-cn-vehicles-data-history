import fs from 'node:fs';
import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { defineConfig, type Plugin } from 'vite';

const COPY_FILE = path.resolve(process.cwd(), 'content', 'site-copy.json');
const MAX_BODY_BYTES = 32_000;
const MAX_VALUE_LENGTH = 20_000;

function isLoopback(request: IncomingMessage): boolean {
  const address = request.socket.remoteAddress ?? '';
  return address === '127.0.0.1' || address === '::1' || address === '::ffff:127.0.0.1';
}

function sendJson(response: ServerResponse, status: number, body: unknown): void {
  if (response.writableEnded) return;
  response.statusCode = status;
  response.setHeader('Content-Type', 'application/json; charset=utf-8');
  response.setHeader('Cache-Control', 'no-store');
  response.end(JSON.stringify(body));
}

/**
 * Development-only endpoint used by the in-page copy editor.
 * It writes content/site-copy.json on the local machine. It is not registered
 * for `vite build` or `vite preview`, so production output has no write API.
 */
function copyEditorPlugin(): Plugin {
  return {
    name: 'wt-copy-editor',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__copy/save', (request, response) => {
        if (request.method !== 'POST') {
          sendJson(response, 405, { error: 'Method not allowed' });
          return;
        }
        if (!isLoopback(request)) {
          sendJson(response, 403, { error: 'Local development only' });
          return;
        }

        let size = 0;
        let aborted = false;
        const chunks: Buffer[] = [];

        request.on('data', (chunk: Buffer) => {
          if (aborted) return;
          size += chunk.length;
          if (size > MAX_BODY_BYTES) {
            aborted = true;
            sendJson(response, 413, { error: 'Payload too large' });
            request.destroy();
            return;
          }
          chunks.push(chunk);
        });

        request.on('error', () => {
          if (!aborted) sendJson(response, 400, { error: 'Bad request' });
        });

        request.on('end', () => {
          if (aborted) return;
          let payload: unknown;
          try {
            payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          } catch {
            sendJson(response, 400, { error: 'Invalid JSON' });
            return;
          }
          if (!payload || typeof payload !== 'object') {
            sendJson(response, 400, { error: 'Invalid payload' });
            return;
          }
          const { key, value } = payload as { key?: unknown; value?: unknown };
          if (typeof key !== 'string' || !/^[a-z][a-z0-9._-]{0,79}$/.test(key)) {
            sendJson(response, 400, { error: 'Invalid copy key' });
            return;
          }
          if (typeof value !== 'string' || value.length > MAX_VALUE_LENGTH) {
            sendJson(response, 400, { error: 'Invalid copy value' });
            return;
          }

          let content: Record<string, string>;
          try {
            content = JSON.parse(fs.readFileSync(COPY_FILE, 'utf8')) as Record<string, string>;
          } catch {
            sendJson(response, 500, { error: 'Cannot read content/site-copy.json' });
            return;
          }
          if (!Object.prototype.hasOwnProperty.call(content, key)) {
            sendJson(response, 400, { error: `Unknown copy key: ${key}` });
            return;
          }

          content[key] = value;
          const temporary = `${COPY_FILE}.tmp`;
          try {
            fs.writeFileSync(temporary, `${JSON.stringify(content, null, 2)}\n`, 'utf8');
            fs.renameSync(temporary, COPY_FILE);
          } catch (error) {
            try {
              fs.unlinkSync(temporary);
            } catch {
              /* ignore cleanup failure */
            }
            sendJson(response, 500, {
              error: error instanceof Error ? error.message : 'Cannot write content file',
            });
            return;
          }

          sendJson(response, 200, {
            ok: true,
            key,
            file: 'content/site-copy.json',
            bytes: Buffer.byteLength(value, 'utf8'),
          });
        });
      });
    },
  };
}

/** Preload the local hero image discovered from data/media.json. */
function heroPreloadPlugin(): Plugin {
  return {
    name: 'wt-hero-preload',
    transformIndexHtml() {
      try {
        const media = JSON.parse(
          fs.readFileSync(path.resolve(process.cwd(), 'data', 'media.json'), 'utf8'),
        ) as { hero?: { src?: string } };
        if (!media.hero?.src) return [];
        return [
          {
            tag: 'link',
            attrs: {
              rel: 'preload',
              as: 'image',
              href: media.hero.src,
              fetchpriority: 'high',
            },
            injectTo: 'head' as const,
          },
        ];
      } catch {
        return [];
      }
    },
  };
}

/** Serve both dossier routes through the SPA entry during development. */
function dossierRoutePlugin(): Plugin {
  return {
    name: 'wt-dossier-route',
    configureServer(server) {
      server.middlewares.use((request, _response, next) => {
        if (request.url && /^\/(?:vehicle|missile)\/[a-z\d._-]+\/?(?:\?.*)?$/i.test(request.url)) {
          request.url = '/index.html';
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [copyEditorPlugin(), heroPreloadPlugin(), dossierRoutePlugin()],
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    assetsInlineLimit: 0,
    reportCompressedSize: false,
  },
  server: {
    port: 5173,
    host: '127.0.0.1',
    watch: {
      ignored: ['**/*.tmpdir/**', '**/.*.tmpdir/**', '**/*.tmp'],
    },
  },
  preview: {
    port: 4173,
    host: '127.0.0.1',
  },
});
