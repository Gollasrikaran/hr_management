const { Pool } = require('pg');

const pool = new Pool({
  host: '15.207.229.182',
  port: 1803,
  database: 'tericsoft-scorecard',
  user: 'superengineerai',
  password: 'Superengineer$.ai',
  ssl: false
});

async function checkTable() {
  let client;
  try {
    client = await pool.connect();
    const result = await client.query(`
      SELECT EXISTS (
        SELECT FROM information_schema.tables 
        WHERE table_name = 'otps'
      );
    `);
    console.log('OTPs table exists:', result.rows[0].exists);
    
    if (result.rows[0].exists) {
      const tableInfo = await client.query(`
        SELECT column_name, data_type 
        FROM information_schema.columns 
        WHERE table_name = 'otps';
      `);
      console.log('\nTable structure:');
      tableInfo.rows.forEach(row => {
        console.log(`${row.column_name}: ${row.data_type}`);
      });
    }
  } catch (error) {
    console.error('Error:', error);
  } finally {
    if (client) {
      client.release();
    }
    pool.end();
  }
}

checkTable(); 