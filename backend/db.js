const { MongoClient, ServerApiVersion } = require('mongodb');
require('dotenv').config();

const mongoUrl = process.env.DATABASE_URL || process.env.MONGODB_URL || 'mongodb://localhost:27017/civicos';
let client;
let db;

const connect = async () => {
  try {
    client = new MongoClient(mongoUrl, {
      serverApi: {
        version: ServerApiVersion.v1,
        strict: true,
        deprecationErrors: true,
      },
    });
    await client.connect();
    db = client.db('civicos');
    if (process.env.NODE_ENV !== 'test') console.log('📦 MongoDB connected');
    return db;
  } catch (err) {
    console.error('MongoDB connection error:', err);
    process.exit(-1);
  }
};

const getDb = () => {
  if (!db) throw new Error('Database not connected');
  return db;
};

module.exports = {
  connect,
  getDb,
  client,
};