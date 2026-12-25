export default function handler(_req, res) {
  res.status(503).json({
    error:
      'Privacy proxy is not available on this static Vercel deployment. Use the full Render/Docker server deployment for privacy routing.',
  });
}
