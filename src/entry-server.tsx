import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { StaticRouter } from 'react-router';
import App from './App.tsx';
import { PAGES, headTags, metaFor } from './seo';

export { PAGES };

export const render = (url: string) => ({
  html: renderToString(
    <StrictMode>
      <StaticRouter location={url}>
        <App />
      </StaticRouter>
    </StrictMode>,
  ),
  head: headTags(metaFor(url)),
});
