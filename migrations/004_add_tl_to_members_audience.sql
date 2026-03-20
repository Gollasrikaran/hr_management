-- Migration: Add tl_to_members to audience_type enum
-- Date: 2025-01-27
-- Description: Add support for Team Lead to Members audience type

-- Add new enum values to audience_type
ALTER TYPE audience_type ADD VALUE IF NOT EXISTS 'employee_to_pm';
ALTER TYPE audience_type ADD VALUE IF NOT EXISTS 'pm_to_employee';
ALTER TYPE audience_type ADD VALUE IF NOT EXISTS 'tl_to_members';
ALTER TYPE audience_type ADD VALUE IF NOT EXISTS 'co_founders';

-- Update any existing forms that might have been created with invalid audience values
-- This is a safety measure in case forms were created before the enum was updated
UPDATE score_forms 
SET audience = 'all' 
WHERE audience NOT IN (
  'employee', 'team_lead', 'project_manager', 'all', 
  'employee_to_pm', 'pm_to_employee', 'tl_to_members', 'co_founders'
);

