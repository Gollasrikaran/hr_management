require('dotenv').config({ path: '.env.local' });
const fs = require('fs');
const path = require('path');
const { query, testConnection } = require('./postgres.js');

async function setupDatabase() {
  try {
    console.log('Testing database connection...');
    const isConnected = await testConnection();
    
    if (!isConnected) {
      console.error('Failed to connect to database. Please check your connection settings.');
      return false;
    }

    console.log('Reading schema file...');
    const schemaPath = path.join(__dirname, '..', 'setup-database.sql');
    const schema = fs.readFileSync(schemaPath, 'utf8');

    console.log('Setting up database schema...');
    await query(schema);

    console.log('Database setup completed successfully!');
    return true;
  } catch (error) {
    console.error('Error setting up database:', error);
    return false;
  }
}

// Run setup if this file is executed directly
if (require.main === module) {
  setupDatabase()
    .then((success) => {
      process.exit(success ? 0 : 1);
    })
    .catch((error) => {
      console.error('Setup failed:', error);
      process.exit(1);
    });
}

module.exports = { setupDatabase }; 