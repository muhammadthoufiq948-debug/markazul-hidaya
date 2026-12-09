const { getCollection } = require('./_lib/mongo');
const { verify } = require('./_lib/auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const user = verify(req);
  if (!user) return res.status(401).json({ error: 'Your session has expired. Please sign in again.' });
  try {
    const collection = await getCollection();
    if (req.method === 'GET') {
      const record = await collection.findOne({ _id: 'main' });
      if (!record || !record.data) return res.status(404).json({ error: 'School data not found.' });
      return res.status(200).json({ data: record.data, updatedAt: record.updatedAt || null });
    }
    if (req.method === 'PUT') {
      const data = req.body && req.body.data;
      if (!data || typeof data !== 'object' || !Array.isArray(data.students) || !Array.isArray(data.teachers)) {
        return res.status(400).json({ error: 'Invalid school data payload.' });
      }
      const result = await collection.updateOne(
        { _id: 'main' },
        { $set: { data, updatedAt: new Date(), updatedBy: { id: user.id, role: user.role } } },
        { upsert: false }
      );
      if (!result.matchedCount) return res.status(404).json({ error: 'School database is not initialized.' });
      return res.status(200).json({ ok: true, updatedAt: new Date().toISOString() });
    }
    return res.status(405).json({ error: 'Method not allowed' });
  } catch (err) {
    console.error('MongoDB data API error:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'MongoDB request failed.' });
  }
};
