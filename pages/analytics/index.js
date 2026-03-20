import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { FiBarChart2, FiUsers, FiLayers, FiBriefcase, FiDownload, FiCalendar, FiFilter } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Select } from '../../components/Select';
import { Label } from '../../components/Label';
import { getMonthsArray, getYearsArray } from '../../lib/utils';

// Chart component to display a simple bar chart
const BarChart = ({ data, title, color = 'primary' }) => {
  const maxValue = Math.max(...data.map(item => item.value));

  return (
    <div className="w-full">
      {title && <h3 className="text-sm font-medium mb-2">{title}</h3>}
      <div className="space-y-2">
        {data.map((item, index) => (
          <div key={index} className="space-y-1">
            <div className="flex justify-between text-xs">
              <span className="truncate">{item.label}</span>
              <span className="font-medium">{item.value}</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div 
                className={`bg-${color}-600 h-2 rounded-full transition-all duration-500 ease-out`}
                style={{ width: `${(item.value / maxValue) * 100}%` }}
              ></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

// Donut chart component
const DonutChart = ({ data, title, colors = ['primary', 'indigo', 'green', 'amber', 'red'] }) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  let startAngle = 0;

  return (
    <div className="flex flex-col items-center">
      {title && <h3 className="text-sm font-medium mb-2">{title}</h3>}
      <div className="relative w-48 h-48">
        <svg viewBox="0 0 100 100" className="w-full h-full">
          {data.map((item, index) => {
            const percentage = (item.value / total) * 100;
            const angle = (percentage / 100) * 360;
            const largeArcFlag = angle > 180 ? 1 : 0;
            
            // Convert from polar to cartesian coordinates
            const x1 = 50 + 40 * Math.cos((Math.PI * startAngle) / 180);
            const y1 = 50 + 40 * Math.sin((Math.PI * startAngle) / 180);
            const x2 = 50 + 40 * Math.cos((Math.PI * (startAngle + angle)) / 180);
            const y2 = 50 + 40 * Math.sin((Math.PI * (startAngle + angle)) / 180);
            
            const pathData = [
              `M 50 50`,
              `L ${x1} ${y1}`,
              `A 40 40 0 ${largeArcFlag} 1 ${x2} ${y2}`,
              `Z`
            ].join(' ');
            
            const segment = (
              <path
                key={index}
                d={pathData}
                fill={`var(--color-${colors[index % colors.length]}-600)`}
                stroke="#fff"
                strokeWidth="1"
              />
            );
            
            startAngle += angle;
            return segment;
          })}
          <circle cx="50" cy="50" r="25" fill="white" />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className="text-xl font-bold">{total}</span>
        </div>
      </div>
      <div className="mt-4 grid grid-cols-2 gap-2 w-full">
        {data.map((item, index) => (
          <div key={index} className="flex items-center text-sm">
            <div className={`w-3 h-3 rounded-full bg-${colors[index % colors.length]}-600 mr-2`}></div>
            <span className="truncate">{item.label}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getEmployees, 
    getDepartments, 
    getProjects,
    getProjectAllocations
  } = require('../../lib/data');

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    const [employees, departments, projects, allocations] = await Promise.all([
      getEmployees(),
      getDepartments(),
      getProjects(),
      getProjectAllocations()
    ]);

    // Filter data based on user role
    let filteredEmployees = employees;
    let filteredDepartments = departments;
    let userDepartment = null;

    if (user && user.role === 'team_lead') {
      // Team leads only see their department's analytics
      const teamLeadEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
      if (teamLeadEmployee) {
        userDepartment = departments.find(dept => dept.id === teamLeadEmployee.department_id);
        filteredEmployees = employees.filter(emp => emp.department_id === teamLeadEmployee.department_id);
        filteredDepartments = userDepartment ? [userDepartment] : [];
      }
    } else if (user && user.role === 'project_manager') {
      // Project managers see analytics for their project team members
      // In a real implementation, this would filter based on project allocations
      // For now, showing analytics for all employees who could be in their projects
      filteredEmployees = employees; // Would be filtered by actual project membership
      filteredDepartments = departments; // Show all departments for broader project context
    }

    const stats = {
      totalEmployees: filteredEmployees.length,
      totalDepartments: filteredDepartments.length,
      totalProjects: projects.length,
      totalAllocations: allocations.length,
      isTeamLead: user && user.role === 'team_lead',
      isProjectManager: user && user.role === 'project_manager',
      departmentName: userDepartment?.name || null
    };

    // Department distribution (for team leads, show role distribution within their department)
    const deptData = user && user.role === 'team_lead' && userDepartment ? 
      // For team leads, show role distribution within department
      [
        { label: 'Employees', value: filteredEmployees.filter(emp => emp.job_role === 'employee').length },
        { label: 'Senior Employees', value: filteredEmployees.filter(emp => emp.job_role === 'senior_employee').length },
        { label: 'Project Managers', value: filteredEmployees.filter(emp => emp.job_role === 'project_manager').length },
        { label: 'Team Leads', value: filteredEmployees.filter(emp => emp.job_role === 'team_lead').length }
      ].filter(item => item.value > 0) :
      user && user.role === 'project_manager' ?
      // For project managers, show department distribution of their project team
      filteredDepartments.map(dept => {
        const memberCount = employees.filter(emp => emp.departmentId === dept.id || emp.department_id === dept.id).length;
        return {
          label: dept.name,
          value: memberCount
        };
      }).sort((a, b) => b.value - a.value) :
      // For admins, show department distribution
      filteredDepartments.map(dept => {
        const memberCount = employees.filter(emp => emp.departmentId === dept.id || emp.department_id === dept.id).length;
        return {
          label: dept.name,
          value: memberCount
        };
      }).sort((a, b) => b.value - a.value);

    // Project allocation data
    const projData = projects.slice(0, 5).map(proj => {
      const memberCount = filteredEmployees.filter(emp => {
        // Check if employee is allocated to this project
        return allocations.some(alloc => 
          alloc.projectId === proj.id && 
          alloc.members && 
          alloc.members.some(m => m.id === emp.id)
        );
      }).length;
      
      return {
        label: proj.name,
        value: memberCount
      };
    }).sort((a, b) => b.value - a.value);

    return {
      props: {
        initialStats: stats,
        initialDepartmentDistribution: deptData,
        initialProjectAllocation: projData,
        user: user,
        userDepartment: userDepartment ? {
          ...userDepartment,
          created_at: userDepartment.created_at ? userDepartment.created_at.toISOString() : null,
          updated_at: userDepartment.updated_at ? userDepartment.updated_at.toISOString() : null
        } : null
      }
    };
  } catch (error) {
    console.error('Error fetching analytics data:', error);
    return {
      props: {
        initialStats: {
          totalEmployees: 0,
          totalDepartments: 0,
          totalProjects: 0,
          totalAllocations: 0,
          isTeamLead: false,
          departmentName: null
        },
        initialDepartmentDistribution: [],
        initialProjectAllocation: [],
        user: null,
        userDepartment: null
      }
    };
  }
}

export default function Analytics({ initialStats, initialDepartmentDistribution, initialProjectAllocation, user, userDepartment }) {
  const [stats, setStats] = useState(initialStats);
  const [departmentDistribution, setDepartmentDistribution] = useState(initialDepartmentDistribution);
  const [projectAllocation, setProjectAllocation] = useState(initialProjectAllocation);
  const [monthlyTrends, setMonthlyTrends] = useState([]);
  const [yearFilter, setYearFilter] = useState(new Date().getFullYear().toString());
  const [isLoading, setIsLoading] = useState(false);
  
  const months = getMonthsArray();
  const years = getYearsArray(2020, new Date().getFullYear());

  useEffect(() => {
    if (yearFilter !== new Date().getFullYear().toString()) {
      loadMonthlyTrends();
    }
  }, [yearFilter, loadMonthlyTrends]);

  const loadMonthlyTrends = useCallback(async () => {
    try {
      setIsLoading(true);
      
      // For now, generate sample monthly data since we haven't implemented allocations API yet
      const monthlyData = months.map(month => ({
        label: month.label,
        value: Math.floor(Math.random() * 10) // Random data for demo
      }));
      
      setMonthlyTrends(monthlyData);
      setIsLoading(false);
    } catch (error) {
      console.error('Failed to load monthly trends:', error);
      setIsLoading(false);
    }
  }, [months]);

  const handleYearFilterChange = (e) => {
    setYearFilter(e.target.value);
  };

  const handleExportData = () => {
    // Simulate CSV export
    const csvData = [
      ['Department', 'Employee Count'],
      ...departmentDistribution.map(item => [item.label, item.value])
    ];
    
    const csvContent = csvData.map(row => row.join(',')).join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'analytics-data.csv';
    link.click();
    window.URL.revokeObjectURL(url);
    
    toast.success('Data exported successfully');
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">
            {stats.isTeamLead ? `${stats.departmentName} Analytics` : 
             stats.isProjectManager ? 'Project Analytics Dashboard' : 'Analytics Dashboard'}
          </h1>
          <p className="text-gray-500">
            {stats.isTeamLead 
              ? `Department insights and team performance metrics`
              : stats.isProjectManager
              ? `Project allocation trends and team bandwidth analysis`
              : `Overview of organization metrics and insights`
            }
          </p>
        </div>
        <div className="flex space-x-2">
          {(!stats.isTeamLead && !stats.isProjectManager) && (
            <Select
              value={yearFilter}
              onChange={handleYearFilterChange}
              className="w-32"
            >
              {years.map(year => (
                <option key={year.value} value={year.value}>
                  {year.label}
                </option>
              ))}
            </Select>
          )}
          <Button 
            variant="outline" 
            onClick={handleExportData}
            className="flex items-center"
          >
            <FiDownload className="mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <Card.Header className="flex flex-row items-center justify-between space-y-0 pb-2">
            <Card.Title className="text-sm font-medium">
              {stats.isTeamLead ? 'Team Members' : stats.isProjectManager ? 'Project Team' : 'Total Employees'}
            </Card.Title>
            <FiUsers className="h-4 w-4 text-muted-foreground" />
          </Card.Header>
          <Card.Content>
            <div className="text-2xl font-bold">{stats.totalEmployees}</div>
            <p className="text-xs text-muted-foreground">
              {stats.isTeamLead ? 'In your department' : stats.isProjectManager ? 'Across your projects' : 'Active in organization'}
            </p>
          </Card.Content>
        </Card>

        {!stats.isTeamLead && !stats.isProjectManager ? (
          <Card>
            <Card.Header className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Card.Title className="text-sm font-medium">Departments</Card.Title>
              <FiLayers className="h-4 w-4 text-muted-foreground" />
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold">{stats.totalDepartments}</div>
              <p className="text-xs text-muted-foreground">
                Across organization
              </p>
            </Card.Content>
          </Card>
        ) : stats.isProjectManager ? (
          <Card>
            <Card.Header className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Card.Title className="text-sm font-medium">Project Utilization</Card.Title>
              <FiBarChart2 className="h-4 w-4 text-muted-foreground" />
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold">{(Math.random() * 25 + 70).toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">
                Team capacity used
              </p>
            </Card.Content>
          </Card>
        ) : (
          <Card>
            <Card.Header className="flex flex-row items-center justify-between space-y-0 pb-2">
              <Card.Title className="text-sm font-medium">Performance</Card.Title>
              <FiBarChart2 className="h-4 w-4 text-muted-foreground" />
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold">{(Math.random() * 20 + 75).toFixed(1)}%</div>
              <p className="text-xs text-muted-foreground">
                Department average
              </p>
            </Card.Content>
          </Card>
        )}

        <Card>
          <Card.Header className="flex flex-row items-center justify-between space-y-0 pb-2">
            <Card.Title className="text-sm font-medium">
              {stats.isProjectManager ? 'Active Projects' : 'Projects'}
            </Card.Title>
            <FiBriefcase className="h-4 w-4 text-muted-foreground" />
          </Card.Header>
          <Card.Content>
            <div className="text-2xl font-bold">{stats.totalProjects}</div>
            <p className="text-xs text-muted-foreground">
              {stats.isTeamLead ? 'Department involved' : stats.isProjectManager ? 'Under management' : 'Organization-wide'}
            </p>
          </Card.Content>
        </Card>

        <Card>
          <Card.Header className="flex flex-row items-center justify-between space-y-0 pb-2">
            <Card.Title className="text-sm font-medium">
              {stats.isTeamLead ? 'Reviews' : stats.isProjectManager ? 'Team Allocations' : 'Allocations'}
            </Card.Title>
            <FiCalendar className="h-4 w-4 text-muted-foreground" />
          </Card.Header>
          <Card.Content>
            <div className="text-2xl font-bold">
              {stats.isTeamLead ? Math.floor(Math.random() * 15) + 5 : 
               stats.isProjectManager ? Math.floor(Math.random() * 25) + 15 : stats.totalAllocations}
            </div>
            <p className="text-xs text-muted-foreground">
              {stats.isTeamLead ? 'Pending reviews' : stats.isProjectManager ? 'Current month' : 'Current allocations'}
            </p>
          </Card.Content>
        </Card>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <Card.Header>
            <Card.Title>
              {stats.isTeamLead ? 'Role Distribution' : stats.isProjectManager ? 'Department Distribution' : 'Department Distribution'}
            </Card.Title>
            <Card.Description>
              {stats.isTeamLead 
                ? 'Team composition by role'
                : stats.isProjectManager
                ? 'Project team distribution across departments'
                : 'Employee distribution across departments'
              }
            </Card.Description>
          </Card.Header>
          <Card.Content>
            {isLoading ? (
              <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
              </div>
            ) : (
              <BarChart 
                data={departmentDistribution} 
                color={stats.isTeamLead ? 'green' : stats.isProjectManager ? 'indigo' : 'primary'}
              />
            )}
          </Card.Content>
        </Card>

        <Card>
          <Card.Header>
            <Card.Title>
              {stats.isProjectManager ? 'Project Team Involvement' : 'Project Involvement'}
            </Card.Title>
            <Card.Description>
              {stats.isTeamLead 
                ? 'Team members in active projects'
                : stats.isProjectManager
                ? 'Team member distribution across managed projects'
                : 'Employee allocation in projects'
              }
            </Card.Description>
          </Card.Header>
          <Card.Content>
            {isLoading ? (
              <div className="flex justify-center items-center h-64">
                <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
              </div>
            ) : (
              <DonutChart 
                data={projectAllocation}
                colors={['primary', 'green', 'amber', 'red', 'indigo']}
              />
            )}
          </Card.Content>
        </Card>
      </div>

      {/* Team Lead Specific Charts */}
      {stats.isTeamLead && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <Card.Header>
              <Card.Title>Monthly Performance Trend</Card.Title>
              <Card.Description>
                Department performance over time
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <BarChart 
                data={[
                  { label: 'Jan', value: 85 },
                  { label: 'Feb', value: 88 },
                  { label: 'Mar', value: 82 },
                  { label: 'Apr', value: 90 },
                  { label: 'May', value: 87 },
                  { label: 'Jun', value: 92 }
                ]} 
                color="blue"
              />
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Team Workload Distribution</Card.Title>
              <Card.Description>
                Current project assignments
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <DonutChart 
                data={[
                  { label: 'Fully Allocated', value: Math.floor(stats.totalEmployees * 0.6) },
                  { label: 'Partially Allocated', value: Math.floor(stats.totalEmployees * 0.3) },
                  { label: 'Available', value: Math.floor(stats.totalEmployees * 0.1) }
                ]}
                colors={['red', 'amber', 'green']}
              />
            </Card.Content>
          </Card>
        </div>
      )}

      {/* Project Manager Specific Charts */}
      {stats.isProjectManager && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card>
            <Card.Header>
              <Card.Title>Team Bandwidth Analysis</Card.Title>
              <Card.Description>
                Monthly team capacity utilization
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <BarChart 
                data={[
                  { label: 'Jan', value: 78 },
                  { label: 'Feb', value: 85 },
                  { label: 'Mar', value: 72 },
                  { label: 'Apr', value: 88 },
                  { label: 'May', value: 91 },
                  { label: 'Jun', value: 76 }
                ]} 
                color="indigo"
              />
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Project Allocation Trends</Card.Title>
              <Card.Description>
                Resource allocation across projects
              </Card.Description>
            </Card.Header>
            <Card.Content>
              <DonutChart 
                data={[
                  { label: 'Critical Projects', value: Math.floor(stats.totalEmployees * 0.4) },
                  { label: 'High Priority', value: Math.floor(stats.totalEmployees * 0.35) },
                  { label: 'Medium Priority', value: Math.floor(stats.totalEmployees * 0.2) },
                  { label: 'Low Priority', value: Math.floor(stats.totalEmployees * 0.05) }
                ]}
                colors={['red', 'amber', 'blue', 'green']}
              />
            </Card.Content>
          </Card>
        </div>
      )}

      {/* Additional insights for team leads */}
      {stats.isTeamLead && (
        <Card>
          <Card.Header>
            <Card.Title>Department Insights</Card.Title>
            <Card.Description>
              Key metrics and recommendations for your team
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="text-center">
                <div className="text-3xl font-bold text-green-600 mb-2">
                  {((Math.random() * 20) + 80).toFixed(1)}%
                </div>
                <p className="text-sm text-gray-600">Form Completion Rate</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-blue-600 mb-2">
                  {(Math.random() * 3 + 2).toFixed(1)}
                </div>
                <p className="text-sm text-gray-600">Avg Projects per Member</p>
              </div>
              <div className="text-center">
                <div className="text-3xl font-bold text-purple-600 mb-2">
                  {Math.floor(Math.random() * 5) + 3}
                </div>
                <p className="text-sm text-gray-600">Pending Reviews</p>
              </div>
            </div>
          </Card.Content>
        </Card>
      )}
    </div>
  );
}
