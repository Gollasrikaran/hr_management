import pool from '../../lib/db';
import fs from 'fs';
import path from 'path';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  let client;
  try {
    // Read the schema file
    const schemaPath = path.join(process.cwd(), 'lib', 'schema.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    // Connect to the database
    client = await pool.connect();

    // Execute the schema
    await client.query(schema);

    console.log('Database schema initialized successfully');
    res.status(200).json({ message: 'Database schema initialized successfully' });
  } catch (error) {
    console.error('Database Initialization Error:', {
      message: error.message,
      stack: error.stack,
      code: error.code
    });
    res.status(500).json({ 
      message: 'Failed to initialize database schema',
      error: error.message 
    });
  } finally {
    if (client) {
      client.release();
    }
  }
} 