import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { FiPlusCircle, FiSearch, FiFilter, FiX, FiCalendar, FiUsers, FiBriefcase, FiEye, FiEdit, FiTrash2, FiChevronDown, FiChevronRight, FiUserPlus } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { ProjectCard } from '../../components/ProjectCard';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { Label } from '../../components/Label';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';
import { getMonthsArray, getYearsArray } from '../../lib/utils';
import { useRouter } from 'next/router';
import { isAdmin } from '../../lib/auth';

const uniqBy = (arr, key) => {
  const seen = new Set();
  return arr.filter(item => {
    const k = item[key];
    return seen.has(k) ? false : seen.add(k);
  });
};

// Helper to get base project name (removes ' (Month Year)' suffix if present)
const getBaseProjectName = (name) => {
  return name.replace(/ \([A-Za-z]+ \d{4}\)$/i, '').trim();
};

export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getProjects, 
    getProjectManagers,
    getEmployees,
    getProjectAllocations,  // Add this to get project allocations
    getProjectMembers      // Add this to get project members for each project
  } = require('../../lib/data');

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    // Check if this is "my projects" view for employees
    const isMyProjectsView = context.query.my === 'true';

    const [projects, projectManagers, employees, projectAllocations] = await Promise.all([
      getProjects(),
      getProjectManagers(),
      getEmployees(),
      getProjectAllocations().catch(() => []) // Fallback if function doesn't exist yet
    ]);

    let filteredProjects = projects;

    // Filter projects based on user role and project assignments
    if (user && user.role !== 'admin') {
      if (user.role === 'project_manager') {
        // Project managers see projects they manage
        filteredProjects = projects.filter(project => 
          project.manager_id === user.id || 
          project.project_manager_id === user.id ||
          project.assigned_pm === user.email
        );
      } else if (user.isEmployee || user.role === 'employee') {
        // Regular employees see projects they are allocated to OR are members of
        const userEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
        if (userEmployee) {
          const assignedProjectIds = new Set();
          
          // Check project allocations
          try {
            const userAllocations = projectAllocations.filter(allocation => allocation.employee_id === userEmployee.id);
            userAllocations.forEach(allocation => assignedProjectIds.add(allocation.project_id));
          } catch (error) {
            console.error('Error fetching project allocations:', error);
          }
          
          // Check project members for each project
          for (const project of projects) {
            try {
              const { getProjectMembers } = require('../../lib/data');
              const members = await getProjectMembers(project.id);
              const isMember = members.some(member => 
                member.id === userEmployee.id || 
                member.employee_id === userEmployee.id
              );
              if (isMember) {
                assignedProjectIds.add(project.id);
              }
            } catch (error) {
              console.error(`Error checking membership for project ${project.id}:`, error);
            }
          }
          
          filteredProjects = projects.filter(project => assignedProjectIds.has(project.id));
        } else {
          filteredProjects = []; // No employee record found
        }
      }
    }
    // Admin users see all projects (no filtering needed)

    // Serialize dates
    const serializedProjects = Array.isArray(filteredProjects) ? filteredProjects.map(project => ({
      ...project,
      created_at: project.created_at instanceof Date ? project.created_at.toISOString() : (project.created_at || null),
      updated_at: project.updated_at instanceof Date ? project.updated_at.toISOString() : (project.updated_at || null),
      start_date: project.start_date instanceof Date ? project.start_date.toISOString() : (project.start_date || null),
      end_date: project.end_date instanceof Date ? project.end_date.toISOString() : (project.end_date || null),
      due_date: project.due_date instanceof Date ? project.due_date.toISOString() : (project.due_date || null)
    })) : [];

    const serializedProjectManagers = Array.isArray(projectManagers) ? projectManagers.map(pm => ({
      ...pm,
      created_at: pm.created_at instanceof Date ? pm.created_at.toISOString() : (pm.created_at || null),
      updated_at: pm.updated_at instanceof Date ? pm.updated_at.toISOString() : (pm.updated_at || null)
    })) : [];

    const serializedEmployees = Array.isArray(employees) ? employees.map(emp => ({
      ...emp,
      created_at: emp.created_at instanceof Date ? emp.created_at.toISOString() : (emp.created_at || null),
      updated_at: emp.updated_at instanceof Date ? emp.updated_at.toISOString() : (emp.updated_at || null)
    })) : [];

    return {
      props: {
        initialProjects: serializedProjects,
        initialProjectManagers: serializedProjectManagers,
        initialEmployees: serializedEmployees,
        user: user,
        isMyProjectsView: isMyProjectsView
      }
    };
  } catch (error) {
    console.error('Error fetching projects data:', error);
    return {
      props: {
        initialProjects: [],
        initialProjectManagers: [],
        initialEmployees: [],
        user: null,
        isMyProjectsView: false
      }
    };
  }
}

export default function Projects({ initialProjects, initialProjectManagers, initialEmployees, user, isMyProjectsView }) {
  const [projects, setProjects] = useState(initialProjects);
  const [projectManagers, setProjectManagers] = useState(initialProjectManagers);
  const [employees, setEmployees] = useState(initialEmployees);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [isAdminUser, setIsAdminUser] = useState(false);
  
  // Enhanced filter states
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());
  const [selectedMonth, setSelectedMonth] = useState('');
  const [projectsByMonth, setProjectsByMonth] = useState({});
  const [showFilters, setShowFilters] = useState(false);
  
  // Project detail view states
  const [selectedProject, setSelectedProject] = useState(null);
  const [isProjectDetailOpen, setIsProjectDetailOpen] = useState(false);
  const [projectMembers, setProjectMembers] = useState([]);
  
  // Get filter options
  const months = getMonthsArray();
  const years = getYearsArray(2020, new Date().getFullYear() + 2);

  const router = useRouter();

  const [showAllProjects, setShowAllProjects] = useState(false);

  const getProjectYear = (project) => {
    if (project.start_year) return parseInt(project.start_year, 10);
    if (project.start_date) return new Date(project.start_date).getFullYear();
    if (project.created_at) return new Date(project.created_at).getFullYear();
    return null;
  };

  // For unique count, use base project name (case-insensitive)
  const uniqueProjectsForYear = uniqBy(
    projects.filter(p => getProjectYear(p) === parseInt(selectedYear, 10)),
    p => getBaseProjectName(p.name).toLowerCase()
  );

  // Group projects by base name and attach manager info to each instance
  const projectsByBaseName = projects.reduce((acc, project) => {
    const baseName = getBaseProjectName(project.name);
    // Attach manager info
    const manager = employees.find(emp =>
      emp.id === project.manager_id ||
      emp.id === project.project_manager_id ||
      emp.email === project.assigned_pm
    ) || { name: 'PM not allocated', email: '' };
    const projectWithManager = { ...project, manager };
    if (!acc[baseName]) acc[baseName] = [];
    acc[baseName].push(projectWithManager);
    return acc;
  }, {});
  const uniqueBaseNames = Object.keys(projectsByBaseName);

  // State to track which project is expanded and which month/year is selected (for All Projects tab)
  const [expandedProject, setExpandedProject] = useState(null);
  const [selectedInstance, setSelectedInstance] = useState({});

  useEffect(() => {
    setIsAdminUser(isAdmin());
    loadProjectsByYear();
  }, [selectedYear, projects, loadProjectsByYear]);

  useEffect(() => {
    if (selectedMonth) {
      loadProjectsForMonth();
    }
  }, [selectedMonth]);

  const loadProjectsByYear = useCallback(async () => {
    // Group projects by their start month within the selected year
    const projectsGroupedByMonth = {};
    const monthsWithProjects = new Set();
    
    for (const project of projects) {
      // Use start_month and start_year from project data, or fall back to created_at
      let projectYear, projectMonth;
      
      if (project.start_year && project.start_month) {
        projectYear = parseInt(project.start_year);
        // Keep month as string with leading zero to match getMonthsArray format
        projectMonth = project.start_month.toString().padStart(2, '0');
      } else if (project.start_date) {
        const startDate = new Date(project.start_date);
        projectYear = startDate.getFullYear();
        projectMonth = (startDate.getMonth() + 1).toString().padStart(2, '0');
      } else if (project.created_at) {
        const createdDate = new Date(project.created_at);
        projectYear = createdDate.getFullYear();
        projectMonth = (createdDate.getMonth() + 1).toString().padStart(2, '0');
      } else {
        continue; // Skip if no date information
      }
      
      if (projectYear === parseInt(selectedYear)) {
        monthsWithProjects.add(projectMonth);
        
        if (!projectsGroupedByMonth[projectMonth]) {
          projectsGroupedByMonth[projectMonth] = [];
        }
        
        // Add manager info to project
        const manager = employees.find(emp => 
          emp.id === project.manager_id || 
          emp.id === project.project_manager_id || 
          emp.email === project.assigned_pm
        ) || { name: 'PM not allocated', email: '' };
        
        // Don't load member count here - load it on demand instead
        projectsGroupedByMonth[projectMonth].push({
          ...project,
          manager: manager,
          memberCount: 0 // Default to 0, will be loaded on demand
        });
      }
    }
    
    setProjectsByMonth(projectsGroupedByMonth);
  }, [projects, selectedYear, employees]);

  const loadProjectsForMonth = () => {
    // This function can be used to load detailed project data for a specific month
    // For now, the data is already loaded in loadProjectsByYear
  };

  const loadProjectMemberCounts = async () => {
    // This function is no longer needed as we load counts in loadProjectsByYear
  };

  const refreshProjects = async () => {
    try {
      const url = isMyProjectsView ? '/api/projects?my=true' : '/api/projects';
      const response = await fetch(url);
      if (response.ok) {
        const projectData = await response.json();
        setProjects(projectData);
      }
    } catch (error) {
      console.error('Failed to refresh projects:', error);
    }
  };

  const handleYearChange = (e) => {
    setSelectedYear(e.target.value);
    setSelectedMonth('');
  };

  const handleMonthSelect = (month) => {
    // Ensure string comparison
    const monthStr = String(month);
    const selectedMonthStr = String(selectedMonth);
    
    const newSelectedMonth = selectedMonthStr === monthStr ? '' : monthStr;
    setSelectedMonth(newSelectedMonth);
  };

  const handleProjectClick = async (project) => {
    setSelectedProject(project);
    setIsProjectDetailOpen(true);
    
    // Load actual project members
    try {
      const response = await fetch(`/api/projects/${project.id}/members`);
      if (response.ok) {
        const members = await response.json();
        setProjectMembers(members);
      } else {
        setProjectMembers([]);
      }
    } catch (error) {
      console.error('Failed to load project members:', error);
      setProjectMembers([]);
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const toggleFilters = () => {
    setShowFilters(!showFilters);
  };

  const handleDeleteClick = (project) => {
    setProjectToDelete(project);
    setIsDeleteModalOpen(true);
  };

  const handleEditClick = (project) => {
    window.location.href = `/projects/${project.id}/edit`;
  };

  const confirmDelete = async () => {
    if (!projectToDelete) return;
    
    setIsLoading(true);
    try {
      const response = await fetch(`/api/projects/${projectToDelete.id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success(`${projectToDelete.name} has been deleted`);
        await refreshProjects();
      } else {
        toast.error('Failed to delete project');
      }
    } catch (error) {
      toast.error('An error occurred while deleting');
      console.error(error);
    } finally {
      setIsLoading(false);
      setIsDeleteModalOpen(false);
      setProjectToDelete(null);
    }
  };

  // Filter projects based on search query within selected month
  const getFilteredProjectsForMonth = (month) => {
    const monthProjects = projectsByMonth[month] || [];
    if (!searchQuery) return monthProjects;
    
    const query = searchQuery.toLowerCase();
    return monthProjects.filter(proj => 
      proj.name.toLowerCase().includes(query) ||
      (proj.manager && proj.manager.name && proj.manager.name.toLowerCase().includes(query))
    );
  };

  // Get all filtered projects across all months when searching
  const getAllFilteredProjects = () => {
    if (!searchQuery) return [];
    
    const allProjects = [];
    Object.keys(projectsByMonth).forEach(month => {
      const filteredProjects = getFilteredProjectsForMonth(month);
      filteredProjects.forEach(project => {
        allProjects.push({
          ...project,
          month: month,
          monthName: months.find(m => m.value === month)?.label
        });
      });
    });
    return allProjects;
  };

  const getPageTitle = () => {
    if (isMyProjectsView && user?.isEmployee) {
      return "My Projects";
    } else if (user && user.role === 'project_manager') {
      return "My Managed Projects";
    }
    return "Projects";
  };

  const getPageDescription = () => {
    if (isMyProjectsView && user?.isEmployee) {
      return "Projects you are currently allocated to";
    } else if (user && user.role === 'project_manager') {
      return "Projects under your management";
    } else if (user && user.role === 'employee') {
      return "Projects you are allocated to work on";
    }
    return "Manage organization projects";
  };

  const showCreateButton = () => {
    return user && user.role === 'admin';
  };

  const showAllocationsButton = () => {
    return user && user.role === 'admin';
  };

  const canEditProject = (project) => {
    // Only admin users can edit/delete projects
    return user && user.role === 'admin';
  };

  // DEBUG: Show all project names and IDs being processed
  {showAllProjects && (
    <div style={{background:'#f8fafc',padding:'8px',marginBottom:'8px',fontSize:'12px',border:'1px solid #e5e7eb',borderRadius:'6px'}}>
      <strong>DEBUG: All Projects in Data:</strong>
      <ul style={{margin:0,paddingLeft:'16px'}}>
        {projects.map(p => (
          <li key={p.id}>{p.name} (ID: {p.id})</li>
        ))}
      </ul>
    </div>
  )}

  // Show all projects in All Projects tab (no filtering by year or base name)
  const allProjects = projects;

  // Add this debug section just before the return statement in the Projects component:
  const debugProjectsSection = (
    <div style={{background:'#fffbe6',padding:'8px',marginBottom:'8px',fontSize:'12px',border:'1px solid #ffe58f',borderRadius:'6px'}}>
      <strong>DEBUG: Raw Projects Data from Backend:</strong>
      <ul style={{margin:0,paddingLeft:'16px',maxHeight:'200px',overflowY:'auto'}}>
        {projects.map(p => (
          <li key={p.id}>
            ID: {p.id} | Name: {p.name} | Month: {p.start_month || p.startMonth} | Year: {p.start_year || p.startYear} | Status: {p.status}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{getPageTitle()}</h1>
          <p className="text-gray-500">{getPageDescription()}</p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <Button
            variant={showAllProjects ? "primary" : "outline"}
            onClick={() => setShowAllProjects(v => !v)}
            className="w-full sm:w-auto flex items-center justify-center"
          >
            All Projects
          </Button>
          {showAllocationsButton() && (
            <Link href="/projects/allocations">
              <a>
                <Button variant="outline" className="w-full sm:w-auto flex items-center justify-center">
                  <FiUsers className="mr-2" />
                  Manage Allocations
                </Button>
              </a>
            </Link>
          )}
          {showCreateButton() && (
            <Link href="/projects/new">
              <a>
                <Button className="w-full sm:w-auto flex items-center justify-center">
                  <FiPlusCircle className="mr-2" />
                  {user && user.role === 'project_manager' ? 'New Project' : 'Create Project'}
                </Button>
              </a>
            </Link>
          )}
        </div>
      </div>

      {/* Enhanced Year and Search Controls */}
      <div className="flex flex-col gap-4">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-grow">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
              <FiSearch />
            </div>
            <Input
              type="text"
              placeholder="Search projects and managers..."
              value={searchQuery}
              onChange={handleSearchChange}
              className="pl-10"
            />
          </div>
          
          <div className="flex gap-2">
            <Select
              value={selectedYear}
              onChange={handleYearChange}
              className="w-32"
            >
              {years.map(year => (
                <option key={year.value} value={year.value}>
                  {year.label}
                </option>
              ))}
            </Select>
            
            <Button 
              variant="outline" 
              onClick={toggleFilters}
              className="flex items-center"
            >
              <FiFilter className="mr-2" />
              {showFilters ? 'Hide' : 'Show'} Info
            </Button>
          </div>
        </div>

        {/* Info Panel */}
        {showFilters && (
          <Card>
            <Card.Content className="p-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-center">
                <div>
                  <h3 className="text-lg font-medium">{uniqueProjectsForYear.length}</h3>
                  <p className="text-sm text-gray-500">Unique Project Names in {selectedYear}</p>
                </div>
                <div>
                  <h3 className="text-lg font-medium">{Object.keys(projectsByMonth).length}</h3>
                  <p className="text-sm text-gray-500">Active Months in {selectedYear}</p>
                </div>
                <div>
                  <h3 className="text-lg font-medium">
                    {selectedMonth ? getFilteredProjectsForMonth(selectedMonth).length : '0'}
                  </h3>
                  <p className="text-sm text-gray-500">
                    Projects in {selectedMonth ? months.find(m => m.value === selectedMonth)?.label : 'Selected Month'}
                  </p>
                </div>
              </div>
            </Card.Content>
          </Card>
        )}
      </div>

      {/* Search Results or Months with Projects */}
      {showAllProjects ? (
        <div className="space-y-4">
          <h2 className="text-lg font-medium">All Projects</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {uniqueBaseNames.map(baseName => (
              <Card key={baseName} className="cursor-pointer hover:shadow-md transition-shadow">
                <Card.Content className="p-4">
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="font-medium text-lg">{baseName}</h4>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setExpandedProject(expandedProject === baseName ? null : baseName)}
                        className="p-1"
                      >
                        {expandedProject === baseName ? 'Hide' : 'Show'} Months
                      </Button>
                    </div>
                    {expandedProject === baseName && (
                      <div className="mt-2">
                        <div className="flex flex-wrap gap-2 mb-2">
                          {projectsByBaseName[baseName].map(instance => (
                            <Button
                              key={instance.id}
                              size="sm"
                              variant={selectedInstance[baseName]?.id === instance.id ? 'primary' : 'outline'}
                              onClick={() => setSelectedInstance(prev => ({ ...prev, [baseName]: instance }))}
                            >
                              {(instance.start_month || instance.startMonth || '--') + '/' + (instance.start_year || instance.startYear || '--')}
                            </Button>
                          ))}
                        </div>
                        {selectedInstance[baseName] && (
                          <div className="border rounded p-3 bg-gray-50">
                            <div className="mb-2"><strong>Name:</strong> {getBaseProjectName(selectedInstance[baseName].name)}</div>
                            <div className="mb-2"><strong>Year:</strong> {selectedInstance[baseName].start_year || selectedInstance[baseName].startYear}</div>
                            <div className="mb-2"><strong>Month:</strong> {selectedInstance[baseName].start_month || selectedInstance[baseName].startMonth}</div>
                            <div className="mb-2"><strong>Status:</strong> {selectedInstance[baseName].status}</div>
                            <div className="mb-2"><strong>PM:</strong> {selectedInstance[baseName].manager?.name || 'PM not allocated'}</div>
                            <div className="mb-2"><strong>ID:</strong> {selectedInstance[baseName].id}</div>
                            <Button
                              size="sm"
                              className="mt-2"
                              onClick={() => {
                                setSelectedProject(selectedInstance[baseName]);
                                setIsProjectDetailOpen(true);
                              }}
                            >
                              View Details
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </Card.Content>
              </Card>
            ))}
          </div>
        </div>
      ) : searchQuery ? (
        // Show filtered search results directly
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-medium">Search Results for &quot;{searchQuery}&quot;</h2>
            <Button 
              variant="outline" 
              size="sm" 
              onClick={() => setSearchQuery('')}
            >
              Clear Search
            </Button>
          </div>
          {getAllFilteredProjects().length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {getAllFilteredProjects().map(project => (
                <Card key={project.id} className="cursor-pointer hover:shadow-md transition-shadow">
                  <Card.Content className="p-4">
                    <div 
                      className="space-y-3"
                      onClick={() => handleProjectClick(project)}
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-medium text-lg">{project.name}</h4>
                        <div className="flex items-center space-x-1">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleProjectClick(project);
                            }}
                            className="p-1"
                          >
                            <FiEye className="h-3 w-3" />
                          </Button>
                          {canEditProject(project) && (
                            <>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleEditClick(project);
                                }}
                                className="p-1"
                              >
                                <FiEdit className="h-3 w-3" />
                              </Button>
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteClick(project);
                                }}
                                className="p-1 text-red-600 hover:text-red-700"
                              >
                                <FiTrash2 className="h-3 w-3" />
                              </Button>
                            </>
                          )}
                        </div>
                      </div>
                      
                      <div className="text-sm text-gray-600 space-y-2">
                        <div><strong>Month:</strong> {project.monthName} {selectedYear}</div>
                        <div><strong>PM:</strong> {project.manager?.name || 'PM not allocated'}</div>
                        <div><strong>Status:</strong> {project.status || 'Active'}</div>
                      </div>
                    </div>
                  </Card.Content>
                </Card>
              ))}
            </div>
          ) : (
            <div className="text-center py-12">
              <FiSearch className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No projects found</h3>
              <p className="text-gray-500 mb-4">
                No projects match &quot;{searchQuery}&quot; in {selectedYear}
              </p>
              <Button 
                variant="outline" 
                onClick={() => setSearchQuery('')}
              >
                Clear Search
              </Button>
            </div>
          )}
        </div>
      ) : Object.keys(projectsByMonth).length > 0 ? (
        // Show months with projects (original behavior)
        <div className="space-y-4">
          <h2 className="text-lg font-medium">Projects in {selectedYear}</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Object.keys(projectsByMonth).map(month => (
              <Card key={month} className="cursor-pointer hover:shadow-md transition-shadow">
                <Card.Header onClick={() => handleMonthSelect(month)}>
                  <Card.Title className="flex items-center justify-between">
                    {months.find(m => m.value === month)?.label} {selectedYear}
                    <span className="flex items-center">
                      <span className="bg-primary-100 text-primary-800 text-xs px-2 py-1 rounded-full mr-2">
                        {projectsByMonth[month].length} projects
                      </span>
                      {String(selectedMonth) === String(month) ? <FiChevronDown /> : <FiChevronRight />}
                    </span>
                  </Card.Title>
                </Card.Header>
                
                {String(selectedMonth) === String(month) && (
                  <Card.Content>
                    <div className="space-y-3">
                      {projectsByMonth[month].map(project => (
                        <div 
                          key={project.id} 
                          className="border rounded-lg p-3 hover:bg-gray-50 cursor-pointer transition-colors"
                          onClick={() => handleProjectClick(project)}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <h4 className="font-medium text-sm">{getBaseProjectName(project.name)}</h4>
                            <div className="flex items-center space-x-1">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleProjectClick(project);
                                }}
                                className="p-1"
                              >
                                <FiEye className="h-3 w-3" />
                              </Button>
                              {canEditProject(project) && (
                                <>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleEditClick(project);
                                    }}
                                    className="p-1"
                                  >
                                    <FiEdit className="h-3 w-3" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteClick(project);
                                    }}
                                    className="p-1 text-red-600 hover:text-red-700"
                                  >
                                    <FiTrash2 className="h-3 w-3" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </div>
                          
                          <div className="text-xs text-gray-600 space-y-1">
                            <div><strong>PM:</strong> {project.manager?.name || 'PM not allocated'}</div>
                            <div><strong>Status:</strong> {project.status || 'Active'}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </Card.Content>
                )}
              </Card>
            ))}
          </div>
        </div>
      ) : (
        <EmptyState 
          title={`No projects found for ${selectedYear}`}
          description="There are no projects scheduled for the selected year."
          action={showCreateButton() ? () => window.location.href = '/projects/new' : null}
          actionText={showCreateButton() ? 'Create New Project' : null}
        />
      )}

      {/* Project Detail Modal */}
      <Modal
        isOpen={isProjectDetailOpen}
        onClose={() => setIsProjectDetailOpen(false)}
        title={selectedProject?.name || 'Project Details'}
        size="lg"
      >
        {selectedProject && (
          <div className="space-y-6">
            {/* Project Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Project Manager</h3>
                <div className="flex items-center space-x-2">
                  <Avatar fallback={selectedProject.manager?.name} size="sm" />
                  <div>
                    <p className="font-medium">{selectedProject.manager?.name || 'PM not allocated'}</p>
                    <p className="text-sm text-gray-500">{selectedProject.manager?.email}</p>
                  </div>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Status</h3>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                  {selectedProject.status || 'Active'}
                </span>
              </div>
            </div>

            {/* Project Members */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <h3 className="text-sm font-medium text-gray-500">Team Members ({projectMembers.length})</h3>
                {canEditProject(selectedProject) && (
                  <Button 
                    size="sm" 
                    variant="outline"
                    onClick={() => {
                      // Redirect to project details page for team member management
                      setIsProjectDetailOpen(false);
                      window.location.href = `/projects/${selectedProject.id}`;
                    }}
                  >
                    <FiUserPlus className="mr-1" />
                    Manage Team
                  </Button>
                )}
              </div>
              <div className="space-y-2">
                {projectMembers.map(member => (
                  <div key={member.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                    <div className="flex items-center space-x-3">
                      <Avatar fallback={member.name} size="sm" />
                      <div>
                        <p className="font-medium text-sm">{member.name}</p>
                        <p className="text-xs text-gray-500">{member.role} • {member.allocation} allocated</p>
                      </div>
                    </div>
                    <div className="flex items-center space-x-1">
                      {canEditProject(selectedProject) && (
                        <Button 
                          size="sm" 
                          variant="outline" 
                          className="p-1"
                          onClick={() => {
                            setIsProjectDetailOpen(false);
                            window.location.href = `/projects/${selectedProject.id}`;
                          }}
                        >
                          <FiEdit className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                {projectMembers.length === 0 && (
                  <div className="text-center py-4">
                    <p className="text-sm text-gray-500 mb-2">No members allocated</p>
                    {canEditProject(selectedProject) && (
                      <Button 
                        size="sm"
                        onClick={() => {
                          setIsProjectDetailOpen(false);
                          window.location.href = `/projects/${selectedProject.id}`;
                        }}
                      >
                        Add Team Members
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Project Details */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-4 border-t">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Project ID</h3>
                <p className="font-mono text-sm bg-gray-100 p-2 rounded">{selectedProject.id}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Created</h3>
                <p className="text-sm">{selectedProject.created_at ? new Date(selectedProject.created_at).toLocaleDateString() : 'N/A'}</p>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex justify-end space-x-2 pt-4 border-t">
              <Button
                variant="outline"
                onClick={() => setIsProjectDetailOpen(false)}
              >
                Close
              </Button>
              {canEditProject(selectedProject) && (
                <>
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsProjectDetailOpen(false);
                      handleEditClick(selectedProject);
                    }}
                  >
                    <FiEdit className="mr-2" />
                    Edit Project
                  </Button>
                  <Button
                    variant="outline"
                    className="text-red-600 border-red-200 hover:bg-red-50"
                    onClick={() => {
                      setIsProjectDetailOpen(false);
                      handleDeleteClick(selectedProject);
                    }}
                  >
                    <FiTrash2 className="mr-2" />
                    Delete
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Project"
        description="Are you sure you want to delete this project? This action cannot be undone."
        footer={
          <>
            <Button 
              variant="outline" 
              onClick={() => setIsDeleteModalOpen(false)}
              disabled={isLoading}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={confirmDelete}
              disabled={isLoading}
            >
              {isLoading ? 'Deleting...' : 'Delete'}
            </Button>
          </>
        }
      >
        {projectToDelete && (
          <div className="text-sm text-gray-500">
            <p>
              This will permanently delete the project 
              <span className="font-semibold text-gray-700"> {projectToDelete.name} </span>
              and remove all team member associations.
            </p>
            <p className="mt-2">
              The employees will not be deleted, but they will no longer be associated with this project.
            </p>
          </div>
        )}
      </Modal>

      {/* Add this debug section just before the return statement in the Projects component: */}
      {showAllProjects && debugProjectsSection}
    </div>
  );
}
