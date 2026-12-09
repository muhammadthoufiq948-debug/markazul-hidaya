const { getCollection } = require('./_lib/mongo');
const { findUser, sign } = require('./_lib/auth');

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  try {
    const body = req.body || {};
    const collection = await getCollection();
    const record = await collection.findOne({ _id: 'main' });
    if (!record || !record.data) return res.status(404).json({ code: 'DATABASE_EMPTY', error: 'MongoDB has not been initialized. Sign in as the existing Admin to migrate this browser data once.' });
    const user = findUser(record.data, body.id, body.password);
    if (!user) return res.status(401).json({ error: 'Email, phone number or password is incorrect.' });
    return res.status(200).json({ token: sign(user), user, data: record.data });
  } catch (err) {
    console.error('MongoDB authentication error:', err);
    return res.status(err.statusCode || 500).json({ error: err.message || 'Authentication failed.' });
  }
};
