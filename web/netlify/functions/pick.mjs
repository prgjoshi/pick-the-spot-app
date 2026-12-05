// Netlify Function: POST /api/pick
// Thin adapter around the Vercel handler in api/pick.js, so both hosts share
// one implementation. GOOGLE_PLACES_API_KEY is set in Netlify's env settings
// and never reaches client code.
import handler from '../../api/pick.js';

export default async (request) => {
  let body = null;
  if (request.method === 'POST') {
    try {
      body = await request.json();
    } catch {
      body = null;
    }
  }

  let status = 200;
  let payload = null;
  const res = {
    status(code) {
      status = code;
      return res;
    },
    json(data) {
      payload = data;
      return res;
    },
  };

  await handler({ method: request.method, body }, res);
  return Response.json(payload, { status });
};

export const config = { path: '/api/pick' };
