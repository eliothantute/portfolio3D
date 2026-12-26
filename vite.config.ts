import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

const SOUNDCLOUD_TRACK_URL = 'https://soundcloud.com/zedenmusic/four-walls-zeden-remix';
const SOUNDCLOUD_CLIENT_ID = 'lmRjTI0FqeXygHMXc3hRzS7hth20PNk5';

const resolveSoundCloudStreamUrl = async () => {
  const resolveEndpoint = `https://api-v2.soundcloud.com/resolve?url=${encodeURIComponent(
    SOUNDCLOUD_TRACK_URL,
  )}&client_id=${SOUNDCLOUD_CLIENT_ID}`;

  const resolveResponse = await fetch(resolveEndpoint);
  if (!resolveResponse.ok) {
    throw new Error('SOUNDCLOUD_RESOLVE_FAILED');
  }

  const track = (await resolveResponse.json()) as {
    media?: {
      transcodings?: Array<{format?: {protocol?: string}; url?: string}>;
    };
  };

  const transcodings = track.media?.transcodings;
  if (!transcodings?.length) {
    throw new Error('NO_TRANSCODINGS');
  }

  const preferred =
    transcodings.find((item) => item?.format?.protocol === 'progressive') || transcodings[0];

  if (!preferred?.url) {
    throw new Error('NO_TRANSCODING_URL');
  }

  const streamResponse = await fetch(`${preferred.url}?client_id=${SOUNDCLOUD_CLIENT_ID}`);
  if (!streamResponse.ok) {
    throw new Error('STREAM_LOOKUP_FAILED');
  }

  const streamData = (await streamResponse.json()) as {url?: string};
  if (!streamData.url) {
    throw new Error('SIGNED_URL_MISSING');
  }

  return streamData.url;
};

const soundCloudProxyPlugin = () => {
  const handler = async (_req: unknown, res: any) => {
    try {
      const url = await resolveSoundCloudStreamUrl();
      res.statusCode = 200;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({url}));
    } catch {
      res.statusCode = 502;
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.end(JSON.stringify({error: 'SOUNDCLOUD_STREAM_UNAVAILABLE'}));
    }
  };

  return {
    name: 'soundcloud-stream-proxy',
    configureServer(server: any) {
      server.middlewares.use('/api/soundcloud/stream-url', handler);
    },
    configurePreviewServer(server: any) {
      server.middlewares.use('/api/soundcloud/stream-url', handler);
    },
  };
};


/**
 * Précharge les morceaux de code de l'intro 3D dès le départ. Sans cela, le navigateur les découvre en cascade :
 * d'abord main.js, puis le composant Diorama, puis la scène, puis three.js : sur mobile, la scène arrivait après
 * ~10 s. Ici, la liste des morceaux (le composant Diorama, la scène et leurs dépendances) est écrite dans index.html au
 * build ; le petit script d'index.html la lit seulement quand l'intro doit se jouer (les visiteurs de retour ne
 * téléchargent rien en plus).
 */
const introChunksPlugin = () => {
  let base = '/';
  return {
    name: 'intro-chunks-preload',
    configResolved(config: any) {
      base = config.base;
    },
    transformIndexHtml: {
      order: 'post' as const,
      handler(html: string, ctx: any) {
        const bundle = ctx.bundle as Record<string, any> | undefined;
        if (!bundle) return html;
        const chunks = Object.values(bundle).filter((c: any) => c.type === 'chunk');
        const byFile = new Map(chunks.map((c: any) => [c.fileName, c]));
        const roots = chunks.filter((c: any) => /diorama\/components\/(Diorama|DioramaScene)\.tsx$/.test(c.facadeModuleId ?? ''));
        const entries = new Set(chunks.filter((c: any) => c.isEntry).map((c: any) => c.fileName));
        const out = new Set<string>();
        const visit = (c: any) => {
          if (!c || out.has(c.fileName) || entries.has(c.fileName)) return;
          out.add(c.fileName);
          [...c.imports, ...(c.dynamicImports ?? []).filter((d: string) => /DioramaScene/.test(d))].forEach((f: string) => visit(byFile.get(f)));
        };
        roots.forEach(visit);
        const list = [...out].map((f) => base + f);
        // post-traitement : seulement hors mobile (voir DioramaScene.tsx)
        const effects = chunks.find((c: any) => /diorama\/components\/Effects\.tsx$/.test(c.facadeModuleId ?? ''));
        const desktop: string[] = [];
        const visitDesktop = (c: any) => {
          if (!c || out.has(c.fileName) || desktop.includes(base + c.fileName) || entries.has(c.fileName)) return;
          desktop.push(base + c.fileName);
          c.imports.forEach((f: string) => visitDesktop(byFile.get(f)));
        };
        visitDesktop(effects);
        return html.replace('/*INTRO_CHUNKS*/[]', JSON.stringify(list)).replace('/*INTRO_CHUNKS_DESKTOP*/[]', JSON.stringify(desktop));
      },
    },
  };
};

export default defineConfig(() => {
  const base = process.env.VITE_BASE || '/';

  return {
    base,
    plugins: [react(), tailwindcss(), soundCloudProxyPlugin(), introChunksPlugin()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
        },
      },
    },
  };
});
