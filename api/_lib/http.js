export function send(res, body, status = 200) {
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 's-maxage=60, stale-while-revalidate=300');
  res.status(status).send(JSON.stringify(body));
}
export const handle = (fn) => async (req, res) => {
  try {
    const out = await fn(req.query || {}, req);
    if (out === null) return send(res, { error: 'not found' }, 404);
    send(res, out);
  } catch (e) {
    send(res, { error: String(e.message || e) }, 500);
  }
};
