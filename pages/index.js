import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { FiUsers, FiLayers, FiUserPlus, FiFolderPlus, FiBriefcase, FiPlusCircle, FiFileText, FiBarChart2 } from 'react-icons/fi';
import { DashboardCard } from '../components/DashboardCard';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Avatar } from '../components/Avatar';
import { serializeArray, serializeObject, COMMON_DATE_FIELDS } from '../lib/utils';

export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getDepartments, getEmployees, getProjects, getDepartmentMembers, getProjectMembers, getForms, getProjectAllocations, getFormSubmissions } = require('../lib/data');

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    const [departments, employees, projects, forms, projectAllocations, formSubmissions] = await Promise.all([
      getDepartments(),
      getEmployees(),
      getProjects(),
      getForms(),
      getProjectAllocations().catch(() => []), // Fallback if function doesn't exist
      getFormSubmissions().catch(() => [])
    ]);
    
    // For employee users AND project managers, filter data to their specific info
    let employeeData = null;
    let employeeProjects = [];
    let employeeForms = [];
    
    if (user && (user.isEmployee || user.role === 'employee' || user.role === 'project_manager') && user.email) {
      // Find employee data
      employeeData = employees.find(emp => 
        emp.email.toLowerCase() === user.email.toLowerCase()
      );
      
      if (employeeData) {
        // Get employee's department
        let employeeDepartment = null;
        if (employeeData.department_id) {
          employeeDepartment = departments.find(dept => dept.id === employeeData.department_id);
        }

        // Get employee's projects - FIXED: Check both project_allocations AND project_members
        // Also check if user is a project manager for any projects
        const userEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
        if (userEmployee) {
          const assignedProjectIds = new Set();
          
          // Check project allocations
          try {
            const userAllocations = projectAllocations.filter(allocation => allocation.employee_id === userEmployee.id);
            userAllocations.forEach(allocation => assignedProjectIds.add(allocation.project_id));
          } catch (error) {
            console.error('Error fetching project allocations for dashboard:', error);
          }
          
          // Check project members for each project
          for (const project of projects) {
            try {
              const { getProjectMembers } = require('../lib/data');
              const members = await getProjectMembers(project.id);
              const isMember = members.some(member => 
                member.id === userEmployee.id || 
                member.employee_id === userEmployee.id
              );
              if (isMember) {
                assignedProjectIds.add(project.id);
              }
            } catch (error) {
              console.error(`Error checking membership for project ${project.id} in dashboard:`, error);
            }
          }
          
          // For project managers, also check if they manage any projects
          if (user.role === 'project_manager') {
            const managedProjects = projects.filter(project => 
              project.manager_id === user.id || 
              project.project_manager_id === user.id ||
              project.assigned_pm === user.email
            );
            managedProjects.forEach(project => assignedProjectIds.add(project.id));
          }
          
          employeeProjects = projects.filter(project => assignedProjectIds.has(project.id));
          console.log(`Dashboard: Found ${employeeProjects.length} projects for user ${userEmployee.name} (role: ${user.role})`);
        }
        
        // Get employee's forms (only those they haven't completed)
        const userSubmissions = formSubmissions.filter(submission => 
          submission.user_email?.toLowerCase() === user.email?.toLowerCase() ||
          submission.filled_by_email?.toLowerCase() === user.email?.toLowerCase()
        );

        const completedFormIds = new Set(
          userSubmissions
            .filter(sub => sub.status === 'completed')
            .map(sub => sub.form_id)
        );
        
        employeeForms = forms.filter(form => {
          // Skip if already completed
          if (completedFormIds.has(form.id)) return false;
          
          if (form.status !== 'published') return false;
          switch (form.audience) {
            case 'all':
              return true;
            case 'employee':
              return user.isEmployee || user.role === 'employee' || user.role === 'team_lead' || user.role === 'project_manager';
            case 'project_manager':
              return user.role === 'project_manager';
            case 'team_lead':
              return user.role === 'team_lead';
            case 'co_founders':
              return user.role === 'co_founder';
            case 'employee_to_pm':
              return user.isEmployee || user.role === 'employee';
            case 'pm_to_employee':
              return user.role === 'project_manager';
            case 'tl_to_members':
              return user.role === 'team_lead';
            case 'from_to':
              // Check if user is the "from" person for this form
              return form.from_person_email && form.from_person_email.toLowerCase() === user.email?.toLowerCase();
            default:
              return false;
          }
        });
      }
    }
    
    // Calculate department distribution
    const distribution = Array.isArray(departments) ? await Promise.all(
      departments.map(async (dept) => ({
        id: dept.id,
        name: dept.name,
        count: (await getDepartmentMembers(dept.id)).length
      }))
    ) : [];
    
    // Sort by count (descending)
    distribution.sort((a, b) => b.count - a.count);
    
    // Get recent employees and serialize dates
    const recentEmps = Array.isArray(employees) ? [...employees].slice(0, 3).map(emp => {
      const { joining_date, ...empRest } = emp; // Exclude joining_date to avoid serialization issues
      return serializeObject(empRest, ['created_at', 'updated_at']);
    }) : [];
    
    const stats = {
      totalEmployees: Array.isArray(employees) ? employees.length : 0,
      totalDepartments: Array.isArray(departments) ? departments.length : 0,
      totalProjects: Array.isArray(projects) ? projects.length : 0,
      totalForms: Array.isArray(forms) ? forms.length : 0,
      recentEmployees: recentEmps,
      departmentDistribution: distribution
    };

    // Serialize employee data
    const serializedEmployeeData = employeeData ? (() => {
      const { joining_date, ...restEmp } = employeeData;
      return serializeObject(restEmp, ['created_at', 'updated_at']);
    })() : null;

    const serializedEmployeeProjects = serializeArray(employeeProjects, COMMON_DATE_FIELDS.project);

    // Fix: Serialize ALL date fields in forms
    const serializedEmployeeForms = serializeArray(employeeForms, COMMON_DATE_FIELDS.form);

    // Serialize submissions data
    const serializedSubmissions = serializeArray(formSubmissions, COMMON_DATE_FIELDS.submission);

    // Serialize employees data
    const serializedEmployees = serializeArray(employees, COMMON_DATE_FIELDS.employee);

    // Serialize projects data for admin users
    const serializedProjects = serializeArray(projects, COMMON_DATE_FIELDS.project);

    return {
      props: {
        initialStats: stats,
        user: user,
        employeeData: serializedEmployeeData,
        employeeProjects: serializedEmployeeProjects,
        employeeForms: serializedEmployeeForms,
        initialSubmissions: serializedSubmissions,
        initialEmployees: serializedEmployees,
        initialProjects: serializedProjects
      }
    };
  } catch (error) {
    console.error('Error fetching dashboard data:', error);
    return {
      props: {
        initialStats: {
          totalEmployees: 0,
          totalDepartments: 0,
          totalProjects: 0,
          totalForms: 0,
          recentEmployees: [],
          departmentDistribution: []
        },
        user: null,
        employeeData: null,
        employeeProjects: [],
        employeeForms: [],
        initialSubmissions: [],
        initialEmployees: [],
        initialProjects: []
      }
    };
  }
}

// Helper to get base project name (removes ' (Month Year)' suffix if present)
const getBaseProjectName = (name) => {
  return name.replace(/ \([A-Za-z]+ \d{4}\)$/i, '').trim();
};

// In getCurrentMonthProjects, filter and return unique base names only
const getCurrentMonthProjects = (projects) => {
  const now = new Date();
  const currentMonth = now.getMonth() + 1; // JS months are 0-based
  const currentYear = now.getFullYear();
  return projects.filter(project => {
    // Prefer start_month/start_year if available
    let month, year;
    if (project.start_month && project.start_year) {
      month = parseInt(project.start_month, 10);
      year = parseInt(project.start_year, 10);
    } else if (project.startMonth && project.startYear) {
      month = parseInt(project.startMonth, 10);
      year = parseInt(project.startYear, 10);
    } else if (project.start_date) {
      const date = new Date(project.start_date);
      month = date.getMonth() + 1;
      year = date.getFullYear();
    } else if (project.created_at) {
      const date = new Date(project.created_at);
      month = date.getMonth() + 1;
      year = date.getFullYear();
    } else {
      return false;
    }
    // Only declare status once
    const status = (project.status || 'active').toLowerCase();
    return month === currentMonth && year === currentYear && status === 'active';
  });
};

// Get all active projects for admin dashboard
const getActiveProjects = (projects) => {
  return projects.filter(project => {
    const status = (project.status || 'active').toLowerCase();
    return status === 'active';
  });
};

export default function Home({ initialStats, user, employeeData, employeeProjects, employeeForms, initialSubmissions, initialEmployees, initialProjects }) {
  const [stats, setStats] = useState(initialStats);
  const [projects, setProjects] = useState(initialProjects || employeeProjects);
  const [forms, setForms] = useState(employeeForms);
  const [submissions, setSubmissions] = useState(initialSubmissions || []);
  const [employees, setEmployees] = useState(initialEmployees || []);
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Real-time refresh functionality for employee dashboard
  useEffect(() => {
    if (user && (user.isEmployee || user.role === 'employee' || user.role === 'project_manager')) {
      const refreshEmployeeData = async () => {
        try {
          setIsRefreshing(true);
          
          // Fetch updated data from the employee dashboard API
          const response = await fetch('/api/dashboard/employee');
          
          if (response.ok) {
            const data = await response.json();
            setProjects(data.projects);
            setForms(data.forms);
            setSubmissions(data.submissions || []);
            console.log(`Dashboard refreshed: ${data.projectCount} projects, ${data.formCount} forms`);
          } else {
            console.error('Failed to refresh dashboard data:', response.statusText);
          }

          setLastRefresh(Date.now());
        } catch (error) {
          console.error('Error refreshing employee dashboard data:', error);
        } finally {
          setIsRefreshing(false);
        }
      };

      // Auto-refresh every 2 minutes
      const interval = setInterval(refreshEmployeeData, 120000);

      // Listen for project/form updates from other tabs/windows
      const handleVisibilityChange = () => {
        if (!document.hidden) {
          refreshEmployeeData();
        }
      };

      document.addEventListener('visibilitychange', handleVisibilityChange);

      return () => {
        clearInterval(interval);
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      };
    }
  }, [user]);

  const handleManualRefresh = async () => {
    if (user && user.isEmployee) {
      try {
        setIsRefreshing(true);
        
        // Refresh the entire page to get server-side data
        window.location.reload();
      } catch (error) {
        console.error('Error refreshing dashboard:', error);
        setIsRefreshing(false);
      }
    }
  };

  // Add this line here, before return:
  const currentMonthProjects = getCurrentMonthProjects(projects);

  // If user is an employee, show employee dashboard
  if (user && user.isEmployee) {
    return (
      <div className="space-y-8 fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Welcome back, {employeeData?.name || user.name}!</h1>
            <p className="text-gray-500">Here&apos;s what&apos;s happening with your work today</p>
            {lastRefresh && (
              <p className="text-xs text-gray-400 mt-1">
                Last updated: {new Date(lastRefresh).toLocaleTimeString()}
              </p>
            )}
          </div>
          <div className="flex space-x-2">
            <Button
              variant="outline"
              onClick={handleManualRefresh}
              disabled={isRefreshing}
              className="flex items-center"
            >
              <div className={`mr-2 ${isRefreshing ? 'animate-spin' : ''}`}>
                🔄
              </div>
              {isRefreshing ? 'Refreshing...' : 'Refresh'}
            </Button>
            <Link href="/profile">
              <a>
                <Button variant="outline" className="flex items-center">
                  <FiUsers className="mr-2" />
                  My Profile
                </Button>
              </a>
            </Link>
          </div>
        </div>

        {/* Pending Forms */}
        <div className="mb-8">
          <div className="mb-8">
            <div className="flex items-center space-x-3 mb-2">
              <div className="bg-primary-800 p-2 rounded-lg">
                <FiFileText className="h-6 w-6 text-white" />
              </div>
              <div>
                <h2 className="text-3xl font-bold text-gray-900">Pending Forms</h2>
                <p className="text-gray-600 text-lg">Forms waiting for your attention</p>
              </div>
            </div>
            <div className="h-1 bg-primary-800 rounded-full w-24"></div>
          </div>
          
          {employeeForms.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
              {employeeForms.map((form) => (
                <Link href={`/forms/${form.id}`} key={form.id}>
                  <a className="block group">
                    <Card className="h-full hover:shadow-xl hover:shadow-blue-100/50 transition-all duration-300 hover:border-blue-200 cursor-pointer group-hover:scale-105 bg-white border-0 shadow-md">
                      <Card.Header className="pb-3">
                        <div className="flex items-start justify-between">
                          <div className="flex-1 min-w-0 pr-3">
                            <Card.Title className="text-lg font-bold text-gray-900 truncate group-hover:text-primary-800 transition-colors">
                              {form.title}
                            </Card.Title>
                            <Card.Description className="mt-2 text-sm text-gray-600 line-clamp-2 leading-relaxed">
                              {form.description || 'No description available'}
                            </Card.Description>
                          </div>
                          <div className="bg-primary-800 p-3 rounded-xl shadow-lg flex-shrink-0 group-hover:shadow-primary-200/50 transition-all duration-300">
                            <FiFileText className="h-5 w-5 text-white" />
                          </div>
                        </div>
                      </Card.Header>
                      <Card.Content className="pt-0">
                        <div className="space-y-3">
                          <div className="flex items-center text-xs text-gray-500">
                            <div className="bg-gray-100 p-1 rounded mr-2">
                              <svg className="h-3 w-3" fill="currentColor" viewBox="0 0 20 20">
                                <path fillRule="evenodd" d="M6 2a1 1 0 00-1 1v1H4a2 2 0 00-2 2v10a2 2 0 002 2h12a2 2 0 002-2V6a2 2 0 00-2-2h-1V3a1 1 0 10-2 0v1H7V3a1 1 0 00-1-1zm0 5a1 1 0 000 2h8a1 1 0 100-2H6z" clipRule="evenodd" />
                              </svg>
                            </div>
                            <span>Created {form.created_at ? new Date(form.created_at).toLocaleDateString() : 'N/A'}</span>
                          </div>
                          <div className="flex items-center justify-between">
                            <span className={`px-3 py-1.5 rounded-full text-xs font-semibold ${
                              form.audience === 'employee' ? 'bg-primary-100 text-primary-800' :
                              form.audience === 'all' ? 'bg-primary-200 text-primary-800' :
                              form.audience === 'team_lead' ? 'bg-primary-300 text-primary-800' :
                              form.audience === 'employee_to_pm' ? 'bg-primary-800 text-white' :
                              form.audience === 'pm_to_employee' ? 'bg-primary-600 text-white' :
                              form.audience === 'tl_to_members' ? 'bg-primary-500 text-white' :
                              'bg-gray-100 text-gray-700'
                            }`}>
                              {form.audience?.replace('_', ' ').replace('to', '→') || 'General'}
                            </span>
                            <div className="flex items-center text-xs text-gray-400 group-hover:text-primary-800 transition-colors">
                              <span>Click to open</span>
                              <svg className="h-3 w-3 ml-1 transform group-hover:translate-x-1 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                              </svg>
                            </div>
                          </div>
                        </div>
                      </Card.Content>
                    </Card>
                  </a>
                </Link>
              ))}
            </div>
          ) : (
            <Card className="border-0 shadow-lg bg-gradient-to-br from-gray-50 to-gray-100">
              <Card.Content className="text-center py-16">
                <div className="bg-gradient-to-br from-gray-200 to-gray-300 rounded-full w-20 h-20 flex items-center justify-center mx-auto mb-6 shadow-lg">
                  <FiFileText className="h-10 w-10 text-gray-500" />
                </div>
                <h3 className="text-2xl font-bold text-gray-800 mb-3">All Caught Up!</h3>
                <p className="text-gray-600 text-lg max-w-md mx-auto leading-relaxed">
                  No forms are waiting for your attention. Great job staying on top of your tasks!
                </p>
                <div className="mt-6">
                  <div className="inline-flex items-center px-4 py-2 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                    <svg className="h-4 w-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                    </svg>
                    You&apos;re all set!
                  </div>
                </div>
              </Card.Content>
            </Card>
          )}
        </div>
      </div>
    );
  }

  // Team Lead dashboard
  if (user && user.role === 'team_lead') {
    // Get team lead&apos;s department info
    const teamLeadDepartment = departments.find(dept => 
      employees.some(emp => emp.id === user.id && emp.department_id === dept.id)
    );
    
    const departmentEmployees = employees.filter(emp => 
      emp.department_id === teamLeadDepartment?.id
    );
    
    const departmentProjects = projects.filter(project => 
      departmentEmployees.some(emp => project.assigned_employees?.includes(emp.id))
    );

    return (
      <div className="space-y-8 fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Team Lead Dashboard</h1>
            <p className="text-gray-500">
              Managing {teamLeadDepartment?.name || 'Department'} • {departmentEmployees.length} team members
            </p>
          </div>
          <div className="flex space-x-2">
            <Link href="/forms/new">
              <a>
                <Button className="flex items-center">
                  <FiPlusCircle className="mr-2" />
                  Create Form
                </Button>
              </a>
            </Link>
          </div>
        </div>

        {/* Team Lead Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">          
          <DashboardCard
            title="Active Projects"
            value={getCurrentMonthProjects(departmentProjects).length}
            icon={<FiBriefcase className="h-5 w-5" />}
            description="Department projects"
            link="/projects"
          />
          
          <DashboardCard
            title="Department Forms"
            value={forms.length}
            icon={<FiFileText className="h-5 w-5" />}
            description="Available forms"
            link="/forms"
          />
          
          <DashboardCard
            title="My Projects"
            value={getCurrentMonthProjects(departmentProjects).length}
            icon={<FiBriefcase className="h-5 w-5" />}
            description="Projects I manage"
            link="/projects?my=true"
          />
          
          <DashboardCard
            title="Team Size"
            value={departmentEmployees.length}
            icon={<FiUsers className="h-5 w-5" />}
            description="Department members"
          />
        </div>

        {/* Team Lead specific content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Recent Team Activity */}
          <Card>
            <Card.Header>
              <Card.Title>Recent Team Activity</Card.Title>
              <Card.Description>
                Latest updates from your team
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="space-y-4">
                {departmentEmployees.slice(0, 4).map((employee, index) => (
                  <div key={employee.id} className="flex items-center space-x-3">
                    <Avatar
                      fallback={employee.name}
                      className="h-8 w-8"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">{employee.name}</p>
                      <p className="text-xs text-gray-500">
                        {['Submitted form', 'Updated project', 'Completed task', 'Joined meeting'][index % 4]} • 
                        {Math.floor(Math.random() * 24) + 1}h ago
                      </p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="pt-4">
                <Link href="/employees">
                  <a>
                    <Button size="sm" variant="outline" className="w-full">
                      View All Employees
                    </Button>
                  </a>
                </Link>
              </div>
            </Card.Content>
          </Card>

          {/* Quick Actions */}
          <Card>
            <Card.Header>
              <Card.Title>Quick Actions</Card.Title>
              <Card.Description>
                Frequently used features
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="grid grid-cols-1 gap-3">
                <Link href="/forms/new">
                  <a>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      <FiPlusCircle className="mr-2 h-4 w-4" />
                      Create Assessment Form
                    </Button>
                  </a>
                </Link>
                <Link href="/projects">
                  <a>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      <FiBriefcase className="mr-2 h-4 w-4" />
                      Manage Projects
                    </Button>
                  </a>
                </Link>
              </div>
            </Card.Content>
          </Card>
        </div>
      </div>
    );
  }

  // Project Manager dashboard
  if (user && user.role === 'project_manager') {
    // Get project manager&apos;s projects
    const managedProjects = projects.filter(project => 
      project.manager_id === user.id || project.project_manager_id === user.id
    );
    
    // Get all team members from managed projects
    const projectTeamMembers = employees.filter(emp => 
      managedProjects.some(project => 
        project.assigned_employees?.includes(emp.id) || 
        project.team_members?.includes(emp.id)
      )
    );

    return (
      <div className="space-y-8 fade-in">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Project Manager Dashboard</h1>
            <p className="text-gray-500">
              Managing {managedProjects.length} projects • {projectTeamMembers.length} team members
            </p>
          </div>
          <div className="flex space-x-2">
            <Link href="/projects/new">
              <a>
                <Button className="flex items-center">
                  <FiPlusCircle className="mr-2" />
                  New Project
                </Button>
              </a>
            </Link>
          </div>
        </div>

        {/* Project Manager Overview Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <DashboardCard
            title="My Projects"
            value={getCurrentMonthProjects(managedProjects).length}
            icon={<FiBriefcase className="h-5 w-5" />}
            description="Projects under management"
            link="/projects"
          />
          
          <DashboardCard
            title="Team Members"
            value={projectTeamMembers.length}
            icon={<FiUsers className="h-5 w-5" />}
            description="Across all projects"
            link="/employees"
          />
        </div>

        {/* Project Manager specific content */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* My Projects Overview */}
          <Card>
            <Card.Header>
              <Card.Title>My Projects</Card.Title>
              <Card.Description>
                Projects under your management
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="space-y-4">
                {managedProjects.length > 0 ? (
                  managedProjects.slice(0, 4).map((project) => (
                    <Link href={`/projects/${project.id}`} key={project.id}>
                      <a className="flex items-center p-3 -mx-3 rounded-md hover:bg-gray-50 transition-colors">
                        <div className="bg-green-100 p-2 rounded-full mr-3">
                          <FiBriefcase className="h-4 w-4 text-green-600" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium">{project.name}</p>
                          <p className="text-xs text-gray-500">
                            Status: {project.status || 'Active'} • 
                            {project.team_members?.length || Math.floor(Math.random() * 8) + 3} members
                          </p>
                        </div>
                        <div className="text-xs text-gray-400">
                          {project.progress || Math.floor(Math.random() * 40) + 30}%
                        </div>
                      </a>
                    </Link>
                  ))
                ) : (
                  <p className="text-gray-500 text-center py-4">No projects assigned yet</p>
                )}
              </div>
              <div className="pt-4">
                <Link href="/projects">
                  <a>
                    <Button size="sm" className="w-full">
                      Manage All Projects
                    </Button>
                  </a>
                </Link>
              </div>
            </Card.Content>
          </Card>

          {/* Quick Actions */}
          <Card>
            <Card.Header>
              <Card.Title>Quick Actions</Card.Title>
              <Card.Description>
                Frequently used project management features
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="grid grid-cols-1 gap-3">
                <Link href="/projects/new">
                  <a>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      <FiPlusCircle className="mr-2 h-4 w-4" />
                      Create New Project
                    </Button>
                  </a>
                </Link>
                <Link href="/projects">
                  <a>
                    <Button variant="outline" size="sm" className="w-full justify-start">
                      <FiBriefcase className="mr-2 h-4 w-4" />
                      View All Projects
                    </Button>
                  </a>
                </Link>
              </div>
            </Card.Content>
          </Card>
        </div>

        {/* Project Timeline Overview */}
        <Card>
          <Card.Header>
            <Card.Title>Project Timeline Overview</Card.Title>
            <Card.Description>
              Current status and upcoming milestones
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {managedProjects.slice(0, 6).map((project, index) => (
                <div key={project.id} className="border rounded-lg p-4">
                  <div className="flex items-center justify-between mb-2">
                    <h4 className="font-medium text-sm truncate">{project.name}</h4>
                    <span className={`text-xs px-2 py-1 rounded-full ${
                      ['bg-green-100 text-green-800', 'bg-yellow-100 text-yellow-800', 'bg-blue-100 text-blue-800'][index % 3]
                    }`}>
                      {['Active', 'Planning', 'Review'][index % 3]}
                    </span>
                  </div>
                  <div className="space-y-2">
                    <div className="flex justify-between text-xs text-gray-500">
                      <span>Progress</span>
                      <span>{Math.floor(Math.random() * 40) + 30}%</span>
                    </div>
                    <div className="w-full bg-gray-200 rounded-full h-2">
                      <div 
                        className="bg-blue-600 h-2 rounded-full" 
                        style={{ width: `${Math.floor(Math.random() * 40) + 30}%` }}
                      ></div>
                    </div>
                    <div className="text-xs text-gray-500">
                      Due: {new Date(Date.now() + Math.random() * 90 * 24 * 60 * 60 * 1000).toLocaleDateString()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card.Content>
        </Card>
      </div>
    );
  }

  // Admin dashboard (existing code)
  return (
    <div className="space-y-8 fade-in">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <div className="flex space-x-2">
          <Link href="/employees/new">
            <a>
              <Button className="flex items-center">
                <FiUserPlus className="mr-2" />
                Add Employee
              </Button>
            </a>
          </Link>
          <Link href="/projects/new">
            <a>
              <Button variant="outline" className="flex items-center">
                <FiPlusCircle className="mr-2" />
                New Project
              </Button>
            </a>
          </Link>
        </div>
      </div>

      {/* Overview Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <DashboardCard
          title="Total Employees"
          value={stats.totalEmployees}
          icon={<FiUsers className="h-5 w-5" />}
          description="Current active employees"
          link="/employees"
          trend="up"
          trendValue="5%"
        />
        
        <DashboardCard
          title="Departments"
          value={stats.totalDepartments}
          icon={<FiLayers className="h-5 w-5" />}
          description="Across the organization"
          link="/departments"
        />
        
        <DashboardCard
          title="Projects"
          value={getActiveProjects(projects).length}
          icon={<FiBriefcase className="h-5 w-5" />}
          description="Currently active projects"
          link="/projects"
        />
      </div>


      {/* Department Distribution */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card>
            <Card.Header>
              <Card.Title>Department Distribution</Card.Title>
              <Card.Description>
                Employee count by department
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="space-y-4">
                {stats.departmentDistribution.map((dept) => (
                  <div key={dept.id} className="flex items-center">
                    <div className="w-36 truncate font-medium">{dept.name}</div>
                    <div className="flex-1 mx-2">
                      <div className="w-full bg-gray-200 rounded-full h-2.5">
                        <div 
                          className="bg-primary-600 h-2.5 rounded-full transition-all duration-500 ease-in-out"
                          style={{ 
                            width: `${Math.min(100, (dept.count / (stats.totalEmployees || 1)) * 100)}%` 
                          }}
                        ></div>
                      </div>
                    </div>
                    <div className="text-sm text-gray-500 w-10 text-right">
                      {dept.count}
                    </div>
                  </div>
                ))}
              </div>
            </Card.Content>
          </Card>
        </div>

        {/* Recent Employees */}
        <Card className="h-full">
          <Card.Header>
            <Card.Title>Recent Employees</Card.Title>
            <Card.Description>
              Newly added team members
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              {stats.recentEmployees.map((employee) => (
                <Link href={`/employees/${employee.id}`} key={employee.id}>
                  <a className="flex items-center p-2 -mx-2 rounded-md hover:bg-gray-50 transition-colors">
                    <Avatar
                      fallback={employee.name}
                      className="mr-3"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium">{employee.name}</p>
                      <p className="text-sm text-gray-500 truncate">{employee.designation}</p>
                    </div>
                  </a>
                </Link>
              ))}
            </div>
          </Card.Content>
          <Card.Footer>
            <Link href="/employees">
              <a className="text-primary-600 hover:text-primary-700 text-sm font-medium">
                View all employees →
              </a>
            </Link>
          </Card.Footer>
        </Card>
      </div>

      {/* Welcome Banner */}
      <Card className="overflow-hidden">
        <div className="flex flex-col md:flex-row">
          <div className="p-6 md:w-2/3">
            <h2 className="text-2xl font-bold mb-2">Welcome to TericSoft&apos;s HR Management Portal!</h2>
            <p className="text-gray-500 mb-4">
              Manage your departments, employees, projects, and score assessments easily with our intuitive dashboard.
              Get a quick overview of your organization structure and resource allocation.
            </p>
            <div className="flex space-x-4">
              <Link href="/departments">
                <a>
                  <Button>
                    Explore Departments
                  </Button>
                </a>
              </Link>
            </div>
          </div>
          <div className="md:w-1/3 relative h-48 md:h-auto">
            <Image
              src="https://images.unsplash.com/photo-1552664730-d307ca884978?ixlib=rb-4.0.3&ixid=MnwxMjA3fDB8MHxwaG90by1wYWdlfHx8fGVufDB8fHx8&auto=format&fit=crop&w=2340&q=80"
              alt="Team working together"
              layout="fill"
              objectFit="cover"
            />
          </div>
        </div>
      </Card>
    </div>
  );
}