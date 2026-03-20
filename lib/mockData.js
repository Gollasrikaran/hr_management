// Mock data for HR Management Application
// This file contains all the mock data used throughout the application

// Mock Departments
export const mockDepartments = [
  {
    id: 'dept-1',
    name: 'Engineering',
    teamLeadId: 'emp-1', // Kept for backward compatibility
    created_at: '2023-01-15T08:00:00Z',
    updated_at: '2023-01-15T08:00:00Z'
  },
  {
    id: 'dept-2',
    name: 'Marketing',
    teamLeadId: 'emp-4', // Kept for backward compatibility
    created_at: '2023-01-15T09:00:00Z',
    updated_at: '2023-01-15T09:00:00Z'
  },
  {
    id: 'dept-3',
    name: 'Human Resources',
    teamLeadId: 'emp-7', // Kept for backward compatibility
    created_at: '2023-01-15T10:00:00Z',
    updated_at: '2023-01-15T10:00:00Z'
  },
  {
    id: 'dept-4',
    name: 'Finance',
    teamLeadId: null,
    created_at: '2023-01-15T11:00:00Z',
    updated_at: '2023-01-15T11:00:00Z'
  }
];

// Mock Department Team Leads (new junction table)
export const mockDepartmentTeamLeads = [
  {
    id: 'dtl-1',
    department_id: 'dept-1',
    employee_id: 'emp-1',
    created_at: '2023-01-15T08:00:00Z',
    updated_at: '2023-01-15T08:00:00Z'
  },
  {
    id: 'dtl-2',
    department_id: 'dept-2',
    employee_id: 'emp-4',
    created_at: '2023-01-15T09:00:00Z',
    updated_at: '2023-01-15T09:00:00Z'
  },
  {
    id: 'dtl-3',
    department_id: 'dept-3',
    employee_id: 'emp-7',
    created_at: '2023-01-15T10:00:00Z',
    updated_at: '2023-01-15T10:00:00Z'
  },
  // Adding some additional team leads to demonstrate multiple leads
  {
    id: 'dtl-4',
    department_id: 'dept-1',
    employee_id: 'emp-2',
    created_at: '2023-01-16T08:00:00Z',
    updated_at: '2023-01-16T08:00:00Z'
  }
];

// Mock Employees
export const mockEmployees = [
  {
    id: 'emp-1',
    name: 'John Doe',
    email: 'john.doe@example.com',
    phoneNumber: '555-123-4567',
    designation: 'Senior Software Engineer',
    departmentId: 'dept-1',
    jobRole: 'team_lead',
    created_at: '2023-01-10T08:00:00Z',
    updated_at: '2023-01-10T08:00:00Z'
  },
  {
    id: 'emp-2',
    name: 'Jane Smith',
    email: 'jane.smith@example.com',
    phoneNumber: '555-234-5678',
    designation: 'Software Engineer',
    departmentId: 'dept-1',
    jobRole: 'employee',
    created_at: '2023-01-11T08:00:00Z',
    updated_at: '2023-01-11T08:00:00Z'
  },
  {
    id: 'emp-3',
    name: 'Bob Johnson',
    email: 'bob.johnson@example.com',
    phoneNumber: '555-345-6789',
    designation: 'Frontend Developer',
    departmentId: 'dept-1',
    jobRole: 'employee',
    created_at: '2023-01-12T08:00:00Z',
    updated_at: '2023-01-12T08:00:00Z'
  },
  {
    id: 'emp-4',
    name: 'Emily Davis',
    email: 'emily.davis@example.com',
    phoneNumber: '555-456-7890',
    designation: 'Marketing Manager',
    departmentId: 'dept-2',
    jobRole: 'team_lead',
    created_at: '2023-01-13T08:00:00Z',
    updated_at: '2023-01-13T08:00:00Z'
  },
  {
    id: 'emp-5',
    name: 'Michael Wilson',
    email: 'michael.wilson@example.com',
    phoneNumber: '555-567-8901',
    designation: 'Marketing Specialist',
    departmentId: 'dept-2',
    jobRole: 'employee',
    created_at: '2023-01-14T08:00:00Z',
    updated_at: '2023-01-14T08:00:00Z'
  },
  {
    id: 'emp-6',
    name: 'Sarah Thompson',
    email: 'sarah.thompson@example.com',
    phoneNumber: '555-678-9012',
    designation: 'Content Writer',
    departmentId: 'dept-2',
    jobRole: 'employee',
    created_at: '2023-01-15T08:00:00Z',
    updated_at: '2023-01-15T08:00:00Z'
  },
  {
    id: 'emp-7',
    name: 'David Brown',
    email: 'david.brown@example.com',
    phoneNumber: '555-789-0123',
    designation: 'HR Manager',
    departmentId: 'dept-3',
    jobRole: 'team_lead',
    created_at: '2023-01-16T08:00:00Z',
    updated_at: '2023-01-16T08:00:00Z'
  },
  {
    id: 'emp-8',
    name: 'Lisa Taylor',
    email: 'lisa.taylor@example.com',
    phoneNumber: '555-890-1234',
    designation: 'HR Specialist',
    departmentId: 'dept-3',
    jobRole: 'employee',
    created_at: '2023-01-17T08:00:00Z',
    updated_at: '2023-01-17T08:00:00Z'
  },
  {
    id: 'emp-9',
    name: 'Richard Martinez',
    email: 'richard.martinez@example.com',
    phoneNumber: '555-901-2345',
    designation: 'Project Manager',
    departmentId: null,
    jobRole: 'project_manager',
    created_at: '2023-01-18T08:00:00Z',
    updated_at: '2023-01-18T08:00:00Z'
  },
  {
    id: 'emp-10',
    name: 'Jennifer Anderson',
    email: 'jennifer.anderson@example.com',
    phoneNumber: '555-012-3456',
    designation: 'Co-Founder',
    departmentId: null,
    jobRole: 'co_founder',
    created_at: '2023-01-19T08:00:00Z',
    updated_at: '2023-01-19T08:00:00Z'
  }
];

// Mock Projects
export const mockProjects = [
  {
    id: 'proj-1',
    name: 'Website Redesign',
    startMonth: '01',
    startYear: '2023',
    status: 'active',
    projectManagerId: 'emp-9',
    created_at: '2023-01-01T08:00:00Z',
    updated_at: '2023-01-01T08:00:00Z'
  },
  {
    id: 'proj-2',
    name: 'Mobile App Development',
    startMonth: '02',
    startYear: '2023',
    status: 'active',
    projectManagerId: 'emp-1',
    created_at: '2023-02-01T08:00:00Z',
    updated_at: '2023-02-01T08:00:00Z'
  },
  {
    id: 'proj-3',
    name: 'Marketing Campaign',
    startMonth: '03',
    startYear: '2023',
    status: 'active',
    projectManagerId: 'emp-4',
    created_at: '2023-03-01T08:00:00Z',
    updated_at: '2023-03-01T08:00:00Z'
  }
];

// Mock Project Members (junction table)
export const mockProjectMembers = [
  {
    id: 'pm-1',
    project_id: 'proj-1',
    employee_id: 'emp-1',
    created_at: '2023-01-05T08:00:00Z',
    updated_at: '2023-01-05T08:00:00Z'
  },
  {
    id: 'pm-2',
    project_id: 'proj-1',
    employee_id: 'emp-2',
    created_at: '2023-01-05T08:00:00Z',
    updated_at: '2023-01-05T08:00:00Z'
  },
  {
    id: 'pm-3',
    project_id: 'proj-1',
    employee_id: 'emp-3',
    created_at: '2023-01-05T08:00:00Z',
    updated_at: '2023-01-05T08:00:00Z'
  },
  {
    id: 'pm-4',
    project_id: 'proj-2',
    employee_id: 'emp-2',
    created_at: '2023-02-05T08:00:00Z',
    updated_at: '2023-02-05T08:00:00Z'
  },
  {
    id: 'pm-5',
    project_id: 'proj-2',
    employee_id: 'emp-3',
    created_at: '2023-02-05T08:00:00Z',
    updated_at: '2023-02-05T08:00:00Z'
  },
  {
    id: 'pm-6',
    project_id: 'proj-3',
    employee_id: 'emp-4',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'pm-7',
    project_id: 'proj-3',
    employee_id: 'emp-5',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'pm-8',
    project_id: 'proj-3',
    employee_id: 'emp-6',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  }
];

// Mock Project Allocations
export const mockProjectAllocations = [
  {
    id: 'alloc-1',
    projectId: 'proj-1',
    month: '01',
    year: '2023',
    projectManagerId: 'emp-9',
    created_at: '2023-01-01T08:00:00Z',
    updated_at: '2023-01-01T08:00:00Z'
  },
  {
    id: 'alloc-2',
    projectId: 'proj-1',
    month: '02',
    year: '2023',
    projectManagerId: 'emp-9',
    created_at: '2023-02-01T08:00:00Z',
    updated_at: '2023-02-01T08:00:00Z'
  },
  {
    id: 'alloc-3',
    projectId: 'proj-2',
    month: '02',
    year: '2023',
    projectManagerId: 'emp-1',
    created_at: '2023-02-01T08:00:00Z',
    updated_at: '2023-02-01T08:00:00Z'
  },
  {
    id: 'alloc-4',
    projectId: 'proj-2',
    month: '03',
    year: '2023',
    projectManagerId: 'emp-1',
    created_at: '2023-03-01T08:00:00Z',
    updated_at: '2023-03-01T08:00:00Z'
  },
  {
    id: 'alloc-5',
    projectId: 'proj-3',
    month: '03',
    year: '2023',
    projectManagerId: 'emp-4',
    created_at: '2023-03-01T08:00:00Z',
    updated_at: '2023-03-01T08:00:00Z'
  },
  {
    id: 'alloc-6',
    projectId: 'proj-3',
    month: '04',
    year: '2023',
    projectManagerId: 'emp-4',
    created_at: '2023-04-01T08:00:00Z',
    updated_at: '2023-04-01T08:00:00Z'
  }
];

// Mock Allocation Members (junction table)
export const mockAllocationMembers = [
  {
    id: 'am-1',
    allocation_id: 'alloc-1',
    employee_id: 'emp-1',
    created_at: '2023-01-05T08:00:00Z',
    updated_at: '2023-01-05T08:00:00Z'
  },
  {
    id: 'am-2',
    allocation_id: 'alloc-1',
    employee_id: 'emp-2',
    created_at: '2023-01-05T08:00:00Z',
    updated_at: '2023-01-05T08:00:00Z'
  },
  {
    id: 'am-3',
    allocation_id: 'alloc-1',
    employee_id: 'emp-3',
    created_at: '2023-01-05T08:00:00Z',
    updated_at: '2023-01-05T08:00:00Z'
  },
  {
    id: 'am-4',
    allocation_id: 'alloc-2',
    employee_id: 'emp-1',
    created_at: '2023-02-05T08:00:00Z',
    updated_at: '2023-02-05T08:00:00Z'
  },
  {
    id: 'am-5',
    allocation_id: 'alloc-2',
    employee_id: 'emp-2',
    created_at: '2023-02-05T08:00:00Z',
    updated_at: '2023-02-05T08:00:00Z'
  },
  {
    id: 'am-6',
    allocation_id: 'alloc-3',
    employee_id: 'emp-2',
    created_at: '2023-02-05T08:00:00Z',
    updated_at: '2023-02-05T08:00:00Z'
  },
  {
    id: 'am-7',
    allocation_id: 'alloc-3',
    employee_id: 'emp-3',
    created_at: '2023-02-05T08:00:00Z',
    updated_at: '2023-02-05T08:00:00Z'
  },
  {
    id: 'am-8',
    allocation_id: 'alloc-4',
    employee_id: 'emp-2',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'am-9',
    allocation_id: 'alloc-4',
    employee_id: 'emp-3',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'am-10',
    allocation_id: 'alloc-5',
    employee_id: 'emp-4',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'am-11',
    allocation_id: 'alloc-5',
    employee_id: 'emp-5',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'am-12',
    allocation_id: 'alloc-5',
    employee_id: 'emp-6',
    created_at: '2023-03-05T08:00:00Z',
    updated_at: '2023-03-05T08:00:00Z'
  },
  {
    id: 'am-13',
    allocation_id: 'alloc-6',
    employee_id: 'emp-4',
    created_at: '2023-04-05T08:00:00Z',
    updated_at: '2023-04-05T08:00:00Z'
  },
  {
    id: 'am-14',
    allocation_id: 'alloc-6',
    employee_id: 'emp-5',
    created_at: '2023-04-05T08:00:00Z',
    updated_at: '2023-04-05T08:00:00Z'
  },
  {
    id: 'am-15',
    allocation_id: 'alloc-6',
    employee_id: 'emp-6',
    created_at: '2023-04-05T08:00:00Z',
    updated_at: '2023-04-05T08:00:00Z'
  }
];

// Mock Forms
export const mockForms = [
  { id: 'form-1', title: 'Performance Review Q1', status: 'published' },
  { id: 'form-2', title: 'Skill Assessment', status: 'published' },
  { id: 'form-3', title: 'Project Feedback', status: 'published' }
];

// Mock Form Assignments (who should fill the form)
export const mockFormAssignments = [
  { id: 'fa-1', form_id: 'form-1', employee_id: 'emp-1' },
  { id: 'fa-2', form_id: 'form-1', employee_id: 'emp-2' },
  { id: 'fa-3', form_id: 'form-1', employee_id: 'emp-3' },
  { id: 'fa-4', form_id: 'form-2', employee_id: 'emp-1' },
  { id: 'fa-5', form_id: 'form-2', employee_id: 'emp-4' },
  { id: 'fa-6', form_id: 'form-3', employee_id: 'emp-5' },
  { id: 'fa-7', form_id: 'form-3', employee_id: 'emp-6' },
  { id: 'fa-8', form_id: 'form-3', employee_id: 'emp-7' }
];

// Mock Form Responses (who actually filled the form)
export const mockFormResponses = [
  { id: 'fr-1', form_id: 'form-1', employee_id: 'emp-1' },
  { id: 'fr-2', form_id: 'form-1', employee_id: 'emp-2' },
  { id: 'fr-3', form_id: 'form-2', employee_id: 'emp-1' },
  { id: 'fr-4', form_id: 'form-2', employee_id: 'emp-4' },
  { id: 'fr-5', form_id: 'form-3', employee_id: 'emp-5' }
];
