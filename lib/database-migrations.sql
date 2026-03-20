
-- Migration: Add analytics and reporting tables
-- Description: Create tables for storing analytics data and reports
-- Author: HR Admin
-- Created: 2023-12-22

-- create reporting period enum type
create type reporting_period as enum ('daily', 'weekly', 'monthly', 'quarterly', 'yearly');

-- create report_types table to categorize different types of reports
create table if not exists report_types (
  id uuid primary key default uuid_generate_v4(),
  name text not null unique,
  description text,
  is_enabled boolean not null default true,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- create saved_reports table for storing report configurations
create table if not exists saved_reports (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  description text,
  report_type_id uuid references report_types(id) on delete cascade,
  filters jsonb, -- stores filter configurations as JSON
  created_by uuid references auth.users(id) on delete set null,
  is_public boolean not null default false,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- create analytics_metrics table for tracking key metrics over time
create table if not exists analytics_metrics (
  id uuid primary key default uuid_generate_v4(),
  metric_name text not null,
  metric_value numeric not null,
  metric_date date not null,
  period reporting_period not null,
  dimension text, -- optional dimension for categorization (e.g., department, project)
  dimension_value text, -- value of the dimension
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- create analytics_dashboards table for custom dashboard configurations
create table if not exists analytics_dashboards (
  id uuid primary key default uuid_generate_v4(),
  name text not null,
  description text,
  layout jsonb, -- stores dashboard layout configuration
  created_by uuid references auth.users(id) on delete set null,
  is_public boolean not null default false,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- create dashboard_widgets table for individual widgets on dashboards
create table if not exists dashboard_widgets (
  id uuid primary key default uuid_generate_v4(),
  dashboard_id uuid references analytics_dashboards(id) on delete cascade,
  widget_type text not null, -- e.g., 'chart', 'metric', 'table'
  title text not null,
  config jsonb, -- stores widget configuration (chart type, data source, etc.)
  position_x integer not null default 0,
  position_y integer not null default 0,
  width integer not null default 1,
  height integer not null default 1,
  created_at timestamp with time zone default now(),
  updated_at timestamp with time zone default now()
);

-- create data_exports table to track data export history
create table if not exists data_exports (
  id uuid primary key default uuid_generate_v4(),
  export_type text not null, -- e.g., 'employees', 'projects', 'allocations'
  filters jsonb, -- stores filter configurations used for the export
  exported_by uuid references auth.users(id) on delete set null,
  file_format text not null, -- e.g., 'csv', 'xlsx', 'pdf'
  row_count integer,
  created_at timestamp with time zone default now()
);

-- create analytics_logs table for tracking feature usage
create table if not exists analytics_logs (
  id uuid primary key default uuid_generate_v4(),
  user_id uuid references auth.users(id) on delete set null,
  action text not null, -- e.g., 'view_report', 'export_data', 'create_dashboard'
  resource_type text, -- e.g., 'report', 'dashboard', 'metric'
  resource_id uuid, -- ID of the resource being acted upon
  details jsonb, -- additional information about the action
  created_at timestamp with time zone default now()
);

-- create triggers for all new tables with updated_at column
create trigger update_report_types_modified
before update on report_types
for each row execute function update_modified_column();

create trigger update_saved_reports_modified
before update on saved_reports
for each row execute function update_modified_column();

create trigger update_analytics_metrics_modified
before update on analytics_metrics
for each row execute function update_modified_column();

create trigger update_analytics_dashboards_modified
before update on analytics_dashboards
for each row execute function update_modified_column();

create trigger update_dashboard_widgets_modified
before update on dashboard_widgets
for each row execute function update_modified_column();

-- disable row level security for all tables
alter table report_types disable row level security;
alter table saved_reports disable row level security;
alter table analytics_metrics disable row level security;
alter table analytics_dashboards disable row level security;
alter table dashboard_widgets disable row level security;
alter table data_exports disable row level security;
alter table analytics_logs disable row level security;

-- Insert default report types
insert into report_types (name, description) values
  ('employee_department', 'Employee distribution across departments'),
  ('project_allocation', 'Resource allocation across projects'),
  ('department_headcount', 'Department headcount and composition'),
  ('monthly_allocation', 'Monthly project allocation trends')
on conflict (name) do nothing;

-- Insert some sample metrics for testing
insert into analytics_metrics (metric_name, metric_value, metric_date, period, dimension, dimension_value)
values
  ('employee_count', 15, '2023-12-01', 'monthly', 'department', 'Engineering'),
  ('employee_count', 8, '2023-12-01', 'monthly', 'department', 'Marketing'),
  ('employee_count', 5, '2023-12-01', 'monthly', 'department', 'Human Resources'),
  ('project_count', 6, '2023-12-01', 'monthly', null, null),
  ('allocation_rate', 85, '2023-12-01', 'monthly', null, null)
on conflict do nothing;

-- Create sample analytics dashboard
insert into analytics_dashboards (name, description, layout, is_public)
values (
  'HR Overview', 
  'Overview of key HR metrics',
  '{"version": 1, "columns": 3}',
  true
)
on conflict do nothing;
