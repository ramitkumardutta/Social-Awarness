const { connect, client } = require('./db');

require('dotenv').config();

async function setupCollections() {
  try {
    const db = await connect();

    // Create collections
    const collections = ['users', 'issues', 'issue_images', 'issue_supports', 'issue_verifications', 'contractors', 'work_orders', 'notifications', 'ai_analysis', 'departments'];

    for (const collName of collections) {
      try {
        await db.createCollection(collName);
        console.log(`✅ Created collection: ${collName}`);
      } catch (err) {
        if (err.codeName !== 'NamespaceExists') {
          console.error(`Failed to create collection ${collName}:`, err.message);
        }
      }
    }

    // Create indexes
    await db.collection('users').createIndex({ email: 1 }, { unique: true, sparse: true });
    await db.collection('users').createIndex({ phone: 1 }, { unique: true, sparse: true });

    await db.collection('issues').createIndex({ location: '2dsphere' });
    await db.collection('issues').createIndex({ category: 1 });
    await db.collection('issues').createIndex({ status: 1 });
    await db.collection('issues').createIndex({ ward: 1 });
    await db.collection('issues').createIndex({ reporter_id: 1 });

    await db.collection('issue_supports').createIndex({ issue_id: 1, user_id: 1 }, { unique: true });
    await db.collection('issue_verifications').createIndex({ issue_id: 1, user_id: 1 }, { unique: true });
    await db.collection('contractors').createIndex({ user_id: 1 }, { unique: true });
    await db.collection('work_orders').createIndex({ issue_id: 1 });
    await db.collection('work_orders').createIndex({ contractor_id: 1 });
    await db.collection('notifications').createIndex({ user_id: 1 });

    console.log('✅ Database schema initialized successfully');
    process.exit(0);
  } catch (error) {
    console.error('❌ Failed to setup database:', error.message || error);
    process.exit(1);
  } finally {
    if (client) await client.close();
  }
}

setupCollections();
