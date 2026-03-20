const { Pool } = require('pg');

const pool = new Pool({
  host: '15.207.229.182',
  port: 1803,
  database: 'tericsoft-scorecard',
  user: 'superengineerai',
  password: 'Superengineer$.ai',
  ssl: false
});

async function checkOTP() {
  let client;
  try {
    client = await pool.connect();
    const result = await client.query(`
      SELECT * FROM otps 
      WHERE email = 'test@example.com' 
      ORDER BY created_at DESC 
      LIMIT 1;
    `);
    
    if (result.rows.length > 0) {
      console.log('Stored OTP:', result.rows[0]);
    } else {
      console.log('No OTP found for test@example.com');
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

checkOTP(); 