const { query } = require('../../../lib/postgres');

export default async function handler(req, res) {
  if (req.method !== 'GET') {
    res.setHeader('Allow', ['GET']);
    return res.status(405).json({ message: 'Method Not Allowed' });
  }

  try {
    const { id } = req.query;
    if (!id) return res.status(400).json({ message: 'Missing audio id' });

    const result = await query('SELECT mime_type, bytes FROM submission_audio WHERE id = $1 LIMIT 1', [id]);
    if (result.rows.length === 0) return res.status(404).end();

    const row = result.rows[0];
    res.setHeader('Content-Type', row.mime_type || 'audio/webm');
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.status(200).send(Buffer.from(row.bytes));
  } catch (error) {
    console.error('Error streaming audio:', error);
    res.status(500).json({ message: 'Failed to stream audio' });
  }
}
