-- Migration to add audio question type
-- Add audio to the question_type enum

-- First, create a new enum type with the additional value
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
);

-- Update existing columns to use the new enum type
ALTER TABLE form_questions 
  ALTER COLUMN question_type TYPE question_type_new 
  USING question_type::text::question_type_new;

-- Drop the old enum type
DROP TYPE question_type;

-- Rename the new enum type to the original name
ALTER TYPE question_type_new RENAME TO question_type;

-- Add comment
COMMENT ON TYPE question_type IS 'Supported question types for form questions including audio responses';

