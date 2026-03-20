-- Migration to add star_rating question type
-- Add star_rating to the question_type enum

-- First, create a new enum with the additional value
CREATE TYPE question_type_new AS ENUM (
  'short_text', 
  'long_text', 
  'multiple_choice', 
  'checkbox', 
  'dropdown', 
  'linear_scale', 
  'date', 
  'time',
  'star_rating'
);

-- Remove the default constraint first
ALTER TABLE form_questions ALTER COLUMN question_type DROP DEFAULT;

-- Update the form_questions table to use the new enum
ALTER TABLE form_questions 
  ALTER COLUMN question_type TYPE question_type_new 
  USING question_type::text::question_type_new;

-- Add back the default constraint
ALTER TABLE form_questions ALTER COLUMN question_type SET DEFAULT 'short_text';

-- Drop the old enum
DROP TYPE question_type;

-- Rename the new enum to the original name
ALTER TYPE question_type_new RENAME TO question_type; 