-- Add from_to audience type and person fields
ALTER TYPE audience_type ADD VALUE 'from_to';

-- Add person fields to forms table
ALTER TABLE forms ADD COLUMN from_person_id INTEGER;
ALTER TABLE forms ADD COLUMN from_person_name VARCHAR(255);
ALTER TABLE forms ADD COLUMN from_person_email VARCHAR(255);
ALTER TABLE forms ADD COLUMN to_person_id INTEGER;
ALTER TABLE forms ADD COLUMN to_person_name VARCHAR(255);
ALTER TABLE forms ADD COLUMN to_person_email VARCHAR(255);

-- Add foreign key constraints
ALTER TABLE forms ADD CONSTRAINT fk_forms_from_person 
  FOREIGN KEY (from_person_id) REFERENCES employees(id) ON DELETE SET NULL;

ALTER TABLE forms ADD CONSTRAINT fk_forms_to_person 
  FOREIGN KEY (to_person_id) REFERENCES employees(id) ON DELETE SET NULL;
