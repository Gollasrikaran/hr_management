const { query } = require('../lib/postgres.js');

async function addAudioQuestionType() {
  try {
    console.log('Adding audio question type to database...');
    
    // First, create a new enum type with the additional value
    await query(`
      CREATE TYPE question_type_new AS ENUM (
        'short_text', 
        'long_text', 
        'multiple_choice', 
        'checkbox', 
        'dropdown', 
        'linear_scale', 
        'date', 
        'time',
        'star_rating',
        'audio'
      )
    `);
    
    console.log('Created new enum type');
    
    // Update existing columns to use the new enum type
    await query(`
      ALTER TABLE form_questions 
        ALTER COLUMN question_type TYPE question_type_new 
        USING question_type::text::question_type_new
    `);
    
    console.log('Updated form_questions table');
    
    // Drop the old enum type
    await query('DROP TYPE question_type');
    
    console.log('Dropped old enum type');
    
    // Rename the new enum type to the original name
    await query('ALTER TYPE question_type_new RENAME TO question_type');
    
    console.log('Renamed new enum type');
    
    // Add comment
    await query(`
      COMMENT ON TYPE question_type IS 'Supported question types for form questions including audio responses'
    `);
    
    console.log('Added comment');
    console.log('Successfully added audio question type to database!');
    
  } catch (error) {
    console.error('Error adding audio question type:', error);
    
    // If the enum already exists, that's okay
    if (error.message && error.message.includes('already exists')) {
      console.log('Audio question type already exists in database');
      return;
    }
    
    throw error;
  }
}

// Run the migration
addAudioQuestionType()
  .then(() => {
    console.log('Migration completed successfully');
    process.exit(0);
  })
  .catch((error) => {
    console.error('Migration failed:', error);
    process.exit(1);
  });

