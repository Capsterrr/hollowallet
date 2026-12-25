export default function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  return res.status(503).json({
    success: false,
    error:
      'Tor privacy proxy is not available on this static Vercel deployment. Use the full Render/Docker server deployment for privacy routing.',
  });
}
