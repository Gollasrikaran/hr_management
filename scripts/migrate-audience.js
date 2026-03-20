const fs = require('fs');
const path = require('path');
const { query } = require('../lib/postgres');

async function runAudienceMigration() {
  try {
    console.log('Starting audience type migration...');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', '004_add_tl_to_members_audience.sql');
    const migrationSql = fs.readFileSync(migrationPath, 'utf8');
    
    // Split into individual statements
    const statements = migrationSql
      .split(';')
      .map(stmt => stmt.trim())
      .filter(stmt => stmt.length > 0);
    
    console.log(`Found ${statements.length} SQL statements to execute...`);
    
    // Execute each statement
    for (let i = 0; i < statements.length; i++) {
      const statement = statements[i];
      if (statement.trim()) {
        try {
          console.log(`Executing statement ${i + 1}/${statements.length}...`);
          await query(statement);
          console.log(`  ✅ Statement ${i + 1} executed successfully`);
        } catch (error) {
          // Check if it's a "value already exists" error
          if (error.message.includes('already exists') || 
              error.message.includes('value already exists')) {
            console.log(`  ⚠️  Skipped (already exists): ${statement.substring(0, 50)}...`);
          } else {
            console.error(`  ❌ Error in statement ${i + 1}:`, error.message);
            console.error(`  - Statement: ${statement.substring(0, 100)}...`);
            throw error; // Stop execution on error
          }
        }
      }
    }
    
    console.log('✅ Audience type migration completed successfully!');
    
    // Verify the migration by checking if the new values are in the enum
    try {
      const result = await query(`
        SELECT unnest(enum_range(NULL::audience_type)) as audience_value
        ORDER BY audience_value
      `);
      
      console.log('📊 Current audience_type enum values:');
      result.rows.forEach(row => {
        console.log(`  - ${row.audience_value}`);
      });
      
    } catch (error) {
      console.log('Could not verify enum values:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Migration failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the migration
runAudienceMigration();



