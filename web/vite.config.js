import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

// Serves the serverless functions in api/ (currently just /api/pick) from the
// Vite dev and preview servers, so real mode works locally with plain
// `npm run dev` — no Vercel CLI or Vercel account needed.
// The handlers keep their Vercel-style (req, res) signature; this adapter
// supplies req.body, res.status() and res.json().
function localApi() {
  const routes = { '/api/pick': () => import('./api/pick.js') };

  const middleware = async (req, res, next) => {
    const path = (req.url || '').split('?')[0];
    const load = routes[path];
    if (!load) return next();

    let raw = '';
    for await (const chunk of req) raw += chunk;
    try {
      req.body = raw ? JSON.parse(raw) : {};
    } catch {
      req.body = {};
    }
    res.status = (code) => { res.statusCode = code; return res; };
    res.json = (data) => {
      res.setHeader('Content-Type', 'application/json');
      res.end(JSON.stringify(data));
      return res;
    };

    try {
      const { default: handler } = await load();
      await handler(req, res);
    } catch (e) {
      res.status(500).json({ error: 'Local API error', detail: String(e.message || e) });
    }
  };

  return {
    name: 'local-api',
    // Block bodies on purpose: returning a function from these hooks makes
    // Vite treat it as a post-middleware hook.
    configureServer(server) { server.middlewares.use(middleware); },
    configurePreviewServer(server) { server.middlewares.use(middleware); },
  };
}

export default defineConfig(({ mode }) => {
  // Make server-only keys from web/.env (e.g. GOOGLE_PLACES_API_KEY) visible to
  // the local API handlers. They are NOT exposed to client code: only VITE_*
  // variables reach the browser bundle.
  const env = loadEnv(mode, process.cwd(), '');
  for (const [k, v] of Object.entries(env)) {
    if (!k.startsWith('VITE_') && process.env[k] === undefined) process.env[k] = v;
  }

  // Let free tunnel URLs reach the local server so friends off your Wi-Fi can
  // test (see LAUNCH_RUNBOOK.md, "Test with friends anywhere").
  const allowedHosts = ['.trycloudflare.com', '.ngrok-free.app'];

  return {
    plugins: [react(), localApi()],
    server: { allowedHosts },
    preview: { allowedHosts },
  };
});
