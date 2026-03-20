
-- Migration: Role-based access controls
-- Description: Create roles and permissions tables and add RLS policies
-- Author: HR Admin
-- Created: 2023-12-30

-- create user roles type
create type user_role as enum ('admin', 'employee', 'team_lead', 'project_manager');

-- create user_profiles table to link auth users to employees
create table if not exists user_profiles (
  id uuid primary key default uuid_generate_v4(),
  auth_user_id uuid references auth.users(id) on delete cascade,
  employee_id text references employees(id) on delete cascade,
  role user_role not null default 'employee',
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- add update trigger for user_profiles
create trigger update_user_profiles_updated_at
before update on user_profiles
for each row execute function update_modified_column();

-- create indexes for faster queries
create index if not exists idx_user_profiles_auth_user_id on user_profiles(auth_user_id);
create index if not exists idx_user_profiles_employee_id on user_profiles(employee_id);

-- rls function: check if user is an admin
create or replace function is_admin() 
returns boolean as $$
begin
  return exists (
    select 1 
    from user_profiles
    where auth_user_id = auth.uid() 
    and role = 'admin'
  );
end;
$$ language plpgsql security definer;

-- rls function: check if user is a team lead of a department
create or replace function is_team_lead_of_department(department_id text) 
returns boolean as $$
begin
  return exists (
    select 1 
    from department_team_leads dtl
    join user_profiles up on up.employee_id = dtl.employee_id
    where up.auth_user_id = auth.uid() 
    and dtl.department_id = department_id
  );
end;
$$ language plpgsql security definer;

-- rls function: check if user is a project manager of a project
create or replace function is_project_manager_of_project(project_id text) 
returns boolean as $$
begin
  return exists (
    select 1 
    from projects p
    join user_profiles up on up.employee_id = p.projectManagerId
    where up.auth_user_id = auth.uid() 
    and p.id = project_id
  );
end;
$$ language plpgsql security definer;

-- rls function: check if user can view employee
create or replace function can_view_employee(employee_id text) 
returns boolean as $$
declare
  viewer_employee_id text;
  viewer_role user_role;
begin
  -- Get the current user's employee ID and role
  select up.employee_id, up.role into viewer_employee_id, viewer_role
  from user_profiles up
  where up.auth_user_id = auth.uid();
  
  -- Admin can view all employees
  if viewer_role = 'admin' then
    return true;
  end if;
  
  -- Users can always view themselves
  if viewer_employee_id = employee_id then
    return true;
  end if;
  
  -- Team leads can view employees in their departments
  if viewer_role = 'team_lead' then
    return exists (
      select 1 
      from department_team_leads dtl
      join employees e on e.departmentId = dtl.department_id
      where dtl.employee_id = viewer_employee_id
      and e.id = employee_id
    );
  end if;
  
  -- Project managers can view employees in their projects
  if viewer_role = 'project_manager' then
    return exists (
      select 1 
      from projects p
      join project_members pm on pm.project_id = p.id
      where p.projectManagerId = viewer_employee_id
      and pm.employee_id = employee_id
    );
  end if;
  
  return false;
end;
$$ language plpgsql security definer;

-- rls function: check if user can view report
create or replace function can_view_report(report_employee_id text) 
returns boolean as $$
declare
  viewer_employee_id text;
  viewer_role user_role;
begin
  -- Get the current user's employee ID and role
  select up.employee_id, up.role into viewer_employee_id, viewer_role
  from user_profiles up
  where up.auth_user_id = auth.uid();
  
  -- Admin can view all reports
  if viewer_role = 'admin' then
    return true;
  end if;
  
  -- Users can always view their own reports
  if viewer_employee_id = report_employee_id then
    return true;
  end if;
  
  -- Use the can_view_employee function to determine if user can view reports
  -- This leverages the same permission logic
  return can_view_employee(report_employee_id);
end;
$$ language plpgsql security definer;

-- enable row level security on tables
alter table departments enable row level security;
alter table employees enable row level security;
alter table projects enable row level security;
alter table form_submissions enable row level security;
alter table user_profiles enable row level security;

-- rls policy: departments
create policy admin_all_departments on departments
  for all using (is_admin());

create policy team_lead_view_departments on departments
  for select using (is_team_lead_of_department(id));

create policy employee_own_department on departments
  for select using (
    exists (
      select 1 
      from employees e 
      join user_profiles up on e.id = up.employee_id
      where e.departmentId = departments.id
      and up.auth_user_id = auth.uid()
    )
  );

-- rls policy: employees
create policy admin_all_employees on employees
  for all using (is_admin());

create policy view_own_profile on employees
  for select using (
    exists (
      select 1 
      from user_profiles up
      where up.employee_id = employees.id
      and up.auth_user_id = auth.uid()
    )
  );

create policy team_lead_department_employees on employees
  for select using (
    exists (
      select 1 
      from department_team_leads dtl
      join user_profiles up on dtl.employee_id = up.employee_id
      where up.auth_user_id = auth.uid()
      and employees.departmentId = dtl.department_id
    )
  );

create policy pm_project_employees on employees
  for select using (
    exists (
      select 1 
      from projects p
      join project_members pm on pm.project_id = p.id
      join user_profiles up on p.projectManagerId = up.employee_id
      where up.auth_user_id = auth.uid()
      and pm.employee_id = employees.id
    )
  );

-- rls policy: projects
create policy admin_all_projects on projects
  for all using (is_admin());

create policy pm_own_projects on projects
  for all using (
    exists (
      select 1 
      from user_profiles up
      where up.employee_id = projects.projectManagerId
      and up.auth_user_id = auth.uid()
    )
  );

create policy member_view_projects on projects
  for select using (
    exists (
      select 1 
      from project_members pm
      join user_profiles up on pm.employee_id = up.employee_id
      where pm.project_id = projects.id
      and up.auth_user_id = auth.uid()
    )
  );

-- rls policy: form submissions (reports)
create policy admin_all_submissions on form_submissions
  for all using (is_admin());

create policy own_submissions on form_submissions
  for select using (
    exists (
      select 1 
      from user_profiles up
      where up.employee_id = form_submissions.employee_id
      and up.auth_user_id = auth.uid()
    )
  );

create policy team_lead_view_submissions on form_submissions
  for select using (
    exists (
      select 1 
      from employees e
      join department_team_leads dtl on e.departmentId = dtl.department_id
      join user_profiles up on dtl.employee_id = up.employee_id
      where up.auth_user_id = auth.uid()
      and e.id = form_submissions.employee_id
    )
  );

create policy pm_view_submissions on form_submissions
  for select using (
    exists (
      select 1 
      from projects p
      join project_members pm on pm.project_id = p.id
      join user_profiles up on p.projectManagerId = up.employee_id
      where up.auth_user_id = auth.uid()
      and pm.employee_id = form_submissions.employee_id
    )
  );

-- rls policy: user profiles
create policy admin_all_profiles on user_profiles
  for all using (is_admin());

create policy own_profile on user_profiles
  for select using (auth_user_id = auth.uid());

-- seed initial admin user
insert into user_profiles (auth_user_id, employee_id, role)
select 
  id as auth_user_id,
  'admin-1' as employee_id,
  'admin' as role
from auth.users
where email = 'admin@tericsoft.com'
on conflict do nothing;

-- function to sync user profiles with employees
create or replace function sync_employee_user_profiles()
returns trigger as $$
begin
  -- for new employees, check if there's a matching auth user and create profile
  if TG_OP = 'INSERT' or TG_OP = 'UPDATE' then
    insert into user_profiles (auth_user_id, employee_id, role)
    select 
      u.id as auth_user_id,
      new.id as employee_id,
      case 
        when new.jobRole = 'team_lead' then 'team_lead'::user_role
        when new.jobRole = 'project_manager' then 'project_manager'::user_role
        else 'employee'::user_role
      end as role
    from auth.users u
    where u.email = new.email
    and not exists (
      select 1 from user_profiles up where up.employee_id = new.id
    )
    on conflict do nothing;
    
    -- if employee role changed, update user profile
    if TG_OP = 'UPDATE' and old.jobRole != new.jobRole then
      update user_profiles
      set role = case 
        when new.jobRole = 'team_lead' then 'team_lead'::user_role
        when new.jobRole = 'project_manager' then 'project_manager'::user_role
        else 'employee'::user_role
      end
      where employee_id = new.id;
    end if;
  end if;
  
  -- if employee is deleted, update user profile
  if TG_OP = 'DELETE' then
    update user_profiles
    set employee_id = null
    where employee_id = old.id;
  end if;
  
  return coalesce(new, old);
end;
$$ language plpgsql security definer;

-- trigger to sync employees with user profiles
create trigger sync_employee_profiles
after insert or update or delete on employees
for each row execute function sync_employee_user_profiles();

-- comment on objects for documentation
comment on table user_profiles is 'Links auth users to employee records with role information';
comment on column user_profiles.role is 'User role for permission management';
comment on function is_admin() is 'RLS helper: Check if current user is an admin';
comment on function is_team_lead_of_department(text) is 'RLS helper: Check if current user is team lead of department';
comment on function is_project_manager_of_project(text) is 'RLS helper: Check if current user is project manager of project';
comment on function can_view_employee(text) is 'RLS helper: Check if current user can view employee';
comment on function can_view_report(text) is 'RLS helper: Check if current user can view report';
