export default function handler(_req, res) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    status: 'inactive',
    message: 'Privacy proxy is not available on this static Vercel deployment',
  });
}
