const fs = require('fs');
const path = require('path');
const { query } = require('../lib/postgres');

async function runStarRatingMigration() {
  try {
    console.log('Starting star rating migration...');
    
    // Read the migration file
    const migrationPath = path.join(__dirname, '..', 'migrations', '002_add_star_rating.sql');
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
          // Check if it's a "type already exists" error
          if (error.message.includes('already exists') || 
              error.message.includes('type "question_type" already exists')) {
            console.log(`  ⚠️  Skipped (already exists): ${statement.substring(0, 50)}...`);
          } else {
            console.error(`  ❌ Error in statement ${i + 1}:`, error.message);
            console.error(`  - Statement: ${statement.substring(0, 100)}...`);
            throw error; // Stop execution on error
          }
        }
      }
    }
    
    console.log('✅ Star rating migration completed successfully!');
    
    // Verify the migration by checking if star_rating is in the enum
    try {
      const result = await query(`
        SELECT enum_value 
        FROM unnest(enum_range(NULL::question_type)) as enum_value 
        WHERE enum_value = 'star_rating'
      `);
      
      if (result.rows.length > 0) {
        console.log('✅ Verified: star_rating is now available in question_type enum');
      } else {
        console.log('⚠️  Warning: star_rating not found in enum, but migration completed');
      }
    } catch (error) {
      console.log('⚠️  Could not verify enum values:', error.message);
    }
    
  } catch (error) {
    console.error('❌ Star rating migration failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the migration
runStarRatingMigration(); 