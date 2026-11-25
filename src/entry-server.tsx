import { StrictMode } from 'react';
import { prerenderToNodeStream } from 'react-dom/static';
import { StaticRouter } from 'react-router';
import App from './App.tsx';
import { PAGES, headTags, metaFor } from './seo';

export { PAGES };

// prerender (unlike renderToString) waits for lazy route chunks, so every page ships its full text.
export const render = async (url: string) => {
  const { prelude } = await prerenderToNodeStream(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  );
  let html = '';
  for await (const chunk of prelude) html += chunk;
  return { html, head: headTags(metaFor(url)) };
};
