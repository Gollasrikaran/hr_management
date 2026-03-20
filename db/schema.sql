-- Create otps table for OTP verification
CREATE TABLE IF NOT EXISTS otps (
  id SERIAL PRIMARY KEY,
  email VARCHAR(255) NOT NULL,
  otp VARCHAR(6) NOT NULL,
  attempts INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  -- Add expiration for automatic cleanup
  CONSTRAINT otps_email_key UNIQUE (email)
);
-- Create index on created_at for performance
CREATE INDEX IF NOT EXISTS idx_otps_created_at ON otps(created_at);
-- Create index on email for faster lookups
CREATE INDEX IF NOT EXISTS idx_otps_email ON otps(email);
-- Create employees table if it doesn't exist
CREATE TABLE IF NOT EXISTS employees (
id SERIAL PRIMARY KEY,
name VARCHAR(255) NOT NULL,
email VARCHAR(255) NOT NULL UNIQUE,
phone_number VARCHAR(20),
phoneNumber VARCHAR(20),
designation VARCHAR(100),
department_id INTEGER,
departmentId INTEGER,
job_role VARCHAR(100),
jobRole VARCHAR(100),
created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
-- Create departments table if it doesn't exist
CREATE TABLE IF NOT EXISTS departments (
id SERIAL PRIMARY KEY,
name VARCHAR(255) NOT NULL,
created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);
-- Create department_team_leads table for many-to-many relationship
CREATE TABLE IF NOT EXISTS department_team_leads (
id SERIAL PRIMARY KEY,
department_id INTEGER NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
employee_id INTEGER NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
UNIQUE(department_id, employee_id)
);
-- Create projects table if it doesn't exist
CREATE TABLE IF NOT EXISTS projects (
id SERIAL PRIMARY KEY,
name VARCHAR(255) NOT NULL,
start_month VARCHAR(2),
start_year VARCHAR(4),
status VARCHAR(20) DEFAULT 'active',
project_manager_id INTEGER REFERENCES employees(id) ON DELETE SET NULL,
created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Table for AI-generated insights for form submissions
CREATE TABLE IF NOT EXISTS submission_insights (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    submission_id UUID REFERENCES form_submissions(id) ON DELETE CASCADE,
    insight_text TEXT NOT NULL,
    created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);