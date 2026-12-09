const { getCollection } = require('./_lib/mongo');
const { findUser, sign } = require('./_lib/auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const body = req.body || {};
    const data = body.data;
    if (!data || typeof data !== 'object' || !Array.isArray(data.students) || !Array.isArray(data.teachers)) {
      return res.status(400).json({ error: 'The initial school data is invalid.' });
    }
    const user = findUser(data, body.id, body.password);
    if (!user || user.role !== 'admin') {
      return res.status(403).json({ error: 'Only the existing Admin can initialize MongoDB. Sign in with the current Admin login.' });
    }
    const collection = await getCollection();
    const existing = await collection.findOne({ _id: 'main' });
    if (existing && existing.data) return res.status(409).json({ error: 'MongoDB has already been initialized. Please sign in again.' });
    await collection.updateOne(
      { _id: 'main', data: { $exists: false } },
      { $set: { data, createdAt: new Date(), updatedAt: new Date() } },
      { upsert: true }
    );
    const saved = await collection.findOne({ _id: 'main' });
    if (!saved || !saved.data) return res.status(409).json({ error: 'Database initialization was already completed by another request.' });
    return res.status(200).json({ token: sign(user), user, data: saved.data, migrated: true });
  } catch (err) {
    console.error('MongoDB bootstrap error:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Could not initialize MongoDB.' });
  }
};
