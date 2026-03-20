
-- Migration: Add support for multiple team leads per department
-- Description: Modify department schema to support multiple team leads
-- Author: HR Admin
-- Created: 2023-12-20

-- create a new junction table to support multiple team leads per department
-- this replaces the single teamLeadId field in the departments table
create table if not exists department_team_leads (
  id uuid primary key default uuid_generate_v4(),
  department_id text not null references departments(id) on delete cascade,
  employee_id text not null references employees(id) on delete cascade,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now(),
  -- ensure an employee can only be a team lead once per department
  unique(department_id, employee_id)
);

comment on table department_team_leads is 'Junction table connecting departments to their team leads';

-- add updated_at trigger for the new table
create trigger update_department_team_leads_modified
before update on department_team_leads
for each row execute function update_modified_column();

-- create indexes for performance
create index idx_department_team_leads_department_id on department_team_leads(department_id);
create index idx_department_team_leads_employee_id on department_team_leads(employee_id);

-- disable row level security for the new table
alter table department_team_leads disable row level security;

-- migrate existing data: copy existing team lead relationships to the new junction table
insert into department_team_leads (department_id, employee_id)
select id, "teamLeadId" from departments
where "teamLeadId" is not null;

-- Note: We're keeping the teamLeadId column for backward compatibility
-- but will mark it as deprecated in code comments
