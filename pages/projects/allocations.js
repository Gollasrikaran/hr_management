import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { FiArrowLeft, FiCopy, FiCalendar, FiUsers, FiPlus, FiEdit, FiTrash2, FiChevronDown, FiChevronRight, FiCheck, FiX, FiEye } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Label } from '../../components/Label';
import { Card } from '../../components/Card';
import { Modal } from '../../components/Modal';
import { Avatar } from '../../components/Avatar';
import { EmptyState } from '../../components/EmptyState';
import { getMonthsArray, getYearsArray } from '../../lib/utils';

export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getProjects, 
    getProjectManagers,
    getEmployees,
    getProjectAllocations,
    getProjectMembers
  } = require('../../lib/data');

  const serializeObject = (obj) => {
    if (!obj) return null;
    const newObj = { ...obj };
    for (const key of Object.keys(newObj)) {
      if (newObj[key] instanceof Date) {
        newObj[key] = newObj[key].toISOString();
      }
    }
    return newObj;
  };

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    const [projects, projectManagers, employees, allocations] = await Promise.all([
      getProjects(),
      getProjectManagers(),
      getEmployees(),
      getProjectAllocations()
    ]);

    // Get project members for each project
    const projectsWithMembers = await Promise.all(
      projects.map(async (project) => {
        const members = await getProjectMembers(project.id).catch(() => []);
        return {
          ...project,
          members: members || []
        };
      })
    );

    const serializedProjects = projectsWithMembers.map(p => ({
      ...serializeObject(p),
      members: p.members.map(serializeObject)
    }));

    const serializedProjectManagers = projectManagers.map(serializeObject);
    const serializedEmployees = employees.map(serializeObject);
    const serializedAllocations = allocations.map(serializeObject);

    return {
      props: {
        initialProjects: serializedProjects,
        initialProjectManagers: serializedProjectManagers,
        initialEmployees: serializedEmployees,
        initialAllocations: serializedAllocations,
        user: user
      }
    };
  } catch (error) {
    console.error('Error fetching allocation data:', error);
    return {
      props: {
        initialProjects: [],
        initialProjectManagers: [],
        initialEmployees: [],
        initialAllocations: [],
        user: null
      }
    };
  }
}

export default function ProjectAllocations({ 
  initialProjects, 
  initialProjectManagers, 
  initialEmployees, 
  initialAllocations,
  user 
}) {
  const [projects, setProjects] = useState(initialProjects);
  const [employees, setEmployees] = useState(initialEmployees);
  const [projectManagers] = useState(initialProjectManagers);
  
  // Source and target month/year states
  const [sourceMonth, setSourceMonth] = useState('');
  const [sourceYear, setSourceYear] = useState(new Date().getFullYear());
  const [targetMonth, setTargetMonth] = useState('');
  const [targetYear, setTargetYear] = useState(new Date().getFullYear());
  
  // Project allocation states
  const [sourceProjects, setSourceProjects] = useState([]);
  const [targetAllocations, setTargetAllocations] = useState([]);
  const [selectedProjects, setSelectedProjects] = useState([]);
  const [isLoading, setIsLoading] = useState(false);
  const [isCopying, setIsCopying] = useState(false);
  
  // Modal states
  const [isEditMemberModalOpen, setIsEditMemberModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [editingMembers, setEditingMembers] = useState([]);
  const [availableEmployees, setAvailableEmployees] = useState([]);
  
  // Other projects state
  const [otherProjects, setOtherProjects] = useState([]);

  // Get filter options
  const months = getMonthsArray();
  const years = getYearsArray(2020, new Date().getFullYear() + 2);

  useEffect(() => {
    if (sourceMonth && sourceYear) {
      loadSourceProjects();
    }
  }, [sourceMonth, sourceYear, loadSourceProjects]);

  // Compute otherProjects whenever sourceMonth, sourceYear, projects, or initialAllocations change
  useEffect(() => {
    if (!sourceMonth || !sourceYear) {
      setSourceProjects([]);
      setOtherProjects([]);
      return;
    }
    // Source projects: those with start month/year matching the selected source month/year
    const source = projects.filter(project => {
      let projectMonth = null;
      let projectYear = null;
      if (project.start_month && project.start_year) {
        projectMonth = String(project.start_month).padStart(2, '0');
        projectYear = String(project.start_year);
      } else if (project.startMonth && project.startYear) {
        projectMonth = String(project.startMonth).padStart(2, '0');
        projectYear = String(project.startYear);
      } else if (project.start_date) {
        const startDate = new Date(project.start_date);
        if (!isNaN(startDate.getTime())) {
          projectMonth = String(startDate.getMonth() + 1).padStart(2, '0');
          projectYear = String(startDate.getFullYear());
        }
      } else if (project.created_at) {
        const createdDate = new Date(project.created_at);
        if (!isNaN(createdDate.getTime())) {
          projectMonth = String(createdDate.getMonth() + 1).padStart(2, '0');
          projectYear = String(createdDate.getFullYear());
        }
      }
      return projectMonth === sourceMonth && projectYear === String(sourceYear);
    }).map(project => {
      const manager = getProjectManager(project, employees);
      return {
        ...project,
        manager: manager ? manager : { name: 'PM not allocated', email: '' },
        memberCount: project.members?.length || Math.floor(Math.random() * 8) + 2
      };
    });
    setSourceProjects(source);
    // Other projects: all others
    const sourceIds = new Set(source.map(p => p.id));
    const others = projects.filter(p => !sourceIds.has(p.id)).map(project => {
      const manager = getProjectManager(project, employees);
      return {
        ...project,
        manager: manager ? manager : { name: 'PM not allocated', email: '' },
        memberCount: project.members?.length || Math.floor(Math.random() * 8) + 2
      };
    });
    setOtherProjects(others);
  }, [sourceMonth, sourceYear, projects, employees]);

  useEffect(() => {
    if (targetMonth && targetYear) {
      loadTargetAllocations();
    }
  }, [targetMonth, targetYear, loadTargetAllocations]);

  const loadSourceProjects = useCallback(() => {
    // Filter projects that belong to the source month/year
    const filtered = projects.filter(project => {
      // Convert project date information to consistent format
      let projectMonth = null;
      let projectYear = null;
      
      // Try multiple date fields and formats
      if (project.start_month && project.start_year) {
        // Use explicit month/year fields
        projectMonth = String(project.start_month).padStart(2, '0');
        projectYear = String(project.start_year);
      } else if (project.startMonth && project.startYear) {
        // Alternative field names
        projectMonth = String(project.startMonth).padStart(2, '0');
        projectYear = String(project.startYear);
      } else if (project.start_date) {
        // Extract from start_date
        const startDate = new Date(project.start_date);
        if (!isNaN(startDate.getTime())) {
          projectMonth = String(startDate.getMonth() + 1).padStart(2, '0');
          projectYear = String(startDate.getFullYear());
        }
      } else if (project.created_at) {
        // Fall back to created_at
        const createdDate = new Date(project.created_at);
        if (!isNaN(createdDate.getTime())) {
          projectMonth = String(createdDate.getMonth() + 1).padStart(2, '0');
          projectYear = String(createdDate.getFullYear());
        }
      }
      
      // Check if project matches the selected month/year
      const matches = projectMonth === sourceMonth && projectYear === String(sourceYear);
      
      return matches;
    }).map(project => {
      // Add manager info
      const manager = employees.find(emp => 
        emp.id === project.project_manager_id ||
        emp.id === project.manager_id ||
        emp.id === project.projectManagerId ||
        emp.email === project.assigned_pm
      );
      
      return {
        ...project,
        manager: manager || { name: 'PM not allocated', email: '' },
        memberCount: project.members?.length || Math.floor(Math.random() * 8) + 2
      };
    });

    setSourceProjects(filtered);
  }, [projects, sourceMonth, sourceYear, employees]);

  const loadTargetAllocations = useCallback(async () => {
    try {
      // Instead of loading allocations, load actual projects for the target month
      const targetProjects = projects.filter(project => {
        let projectMonth = null;
        let projectYear = null;
        
        if (project.start_month && project.start_year) {
          projectMonth = String(project.start_month).padStart(2, '0');
          projectYear = String(project.start_year);
        } else if (project.startMonth && project.startYear) {
          projectMonth = String(project.startMonth).padStart(2, '0');
          projectYear = String(project.startYear);
        } else if (project.start_date) {
          const startDate = new Date(project.start_date);
          if (!isNaN(startDate.getTime())) {
            projectMonth = String(startDate.getMonth() + 1).padStart(2, '0');
            projectYear = String(startDate.getFullYear());
          }
        } else if (project.created_at) {
          const createdDate = new Date(project.created_at);
          if (!isNaN(createdDate.getTime())) {
            projectMonth = String(createdDate.getMonth() + 1).padStart(2, '0');
            projectYear = String(createdDate.getFullYear());
          }
        }
        
        return projectMonth === targetMonth && projectYear === String(targetYear);
      }).map(project => {
        // Add manager info
        const manager = employees.find(emp => 
          emp.id === project.project_manager_id ||
          emp.id === project.manager_id ||
          emp.id === project.projectManagerId ||
          emp.email === project.assigned_pm
        );
        
        return {
          ...project,
          project_name: project.name,
          manager_name: manager?.name || 'PM not allocated',
          member_count: project.members?.length || 0
        };
      });

      setTargetAllocations(targetProjects);
    } catch (error) {
      console.error('Error loading target projects:', error);
    }
  }, [projects, targetMonth, targetYear, employees]);

  const handleProjectSelect = (projectId) => {
    setSelectedProjects(prev => 
      prev.includes(projectId) 
        ? prev.filter(id => id !== projectId)
        : [...prev, projectId]
    );
  };

  const handleSelectAll = () => {
    if (selectedProjects.length === sourceProjects.length) {
      setSelectedProjects([]);
    } else {
      setSelectedProjects(sourceProjects.map(p => p.id));
    }
  };

  const handleCopyProjects = async () => {
    if (selectedProjects.length === 0) {
      toast.error('Please select at least one project to copy');
      return;
    }

    if (!targetMonth || !targetYear) {
      toast.error('Please select target month and year');
      return;
    }

    setIsCopying(true);
    try {
      // Use all selected projects, not just sourceProjects
      const projectsToCopy = projects.filter(p => selectedProjects.includes(p.id));
      // Find existing project names in the target month/year
      const existingNames = projects.filter(p => {
        let projectMonth = null;
        let projectYear = null;
        if (p.start_month && p.start_year) {
          projectMonth = String(p.start_month).padStart(2, '0');
          projectYear = String(p.start_year);
        } else if (p.startMonth && p.startYear) {
          projectMonth = String(p.startMonth).padStart(2, '0');
          projectYear = String(p.startYear);
        } else if (p.start_date) {
          const startDate = new Date(p.start_date);
          if (!isNaN(startDate.getTime())) {
            projectMonth = String(startDate.getMonth() + 1).padStart(2, '0');
            projectYear = String(startDate.getFullYear());
          }
        } else if (p.created_at) {
          const createdDate = new Date(p.created_at);
          if (!isNaN(createdDate.getTime())) {
            projectMonth = String(createdDate.getMonth() + 1).padStart(2, '0');
            projectYear = String(createdDate.getFullYear());
          }
        }
        return projectMonth === targetMonth && projectYear === String(targetYear);
      }).map(p => p.name.toLowerCase().trim());

      let copiedCount = 0;
      let skippedCount = 0;
      for (const project of projectsToCopy) {
        if (existingNames.includes(project.name.toLowerCase().trim())) {
          // Skip and show warning
          toast.warn(`Project "${project.name}" already exists in the target month/year and was not copied.`);
          skippedCount++;
          continue;
        }
        // Create new project with copied data for target month (no suffix)
        const newProjectData = {
          name: project.name,
          description: project.description || '',
          startMonth: targetMonth,
          startYear: targetYear,
          status: project.status || 'active',
          projectManagerId: project.project_manager_id || project.manager_id,
        };

        // Create the new project
        const response = await fetch('/api/projects', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(newProjectData)
        });

        if (!response.ok) {
          const error = await response.text();
          throw new Error(`Failed to copy ${project.name}: ${error}`);
        }

        const newProject = await response.json();

        // Copy project members if they exist
        if (project.members && project.members.length > 0) {
          for (const member of project.members) {
            try {
              const memberId = typeof member === 'object' ? member.id : member;
              const memberResponse = await fetch(`/api/projects/${newProject.id}/members`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ employeeId: memberId })
              });
              if (!memberResponse.ok) {
                console.warn(`Failed to add member ${memberId} to new project ${newProject.id}`);
              }
            } catch (memberError) {
              console.warn(`Error adding member to new project:`, memberError);
            }
          }
        }
        copiedCount++;
      }

      if (copiedCount > 0) {
        toast.success(`Successfully copied ${copiedCount} project(s) to ${months.find(m => m.value === targetMonth)?.label} ${targetYear}`);
      }
      if (skippedCount > 0) {
        toast.info(`${skippedCount} project(s) were skipped because they already exist in the target month/year.`);
      }
      setSelectedProjects([]);
      // Refresh projects data
      window.location.reload();
    } catch (error) {
      console.error('Error copying projects:', error);
      toast.error('Failed to copy projects: ' + error.message);
    } finally {
      setIsCopying(false);
    }
  };

  const handleEditMembers = (project) => {
    setEditingProject(project);
    setEditingMembers(project.members || []);
    setAvailableEmployees(employees.filter(emp => 
      !project.members?.some(member => member.id === emp.id)
    ));
    setIsEditMemberModalOpen(true);
  };

  const handleAddMember = (employeeId) => {
    const employee = employees.find(emp => emp.id === employeeId);
    if (employee) {
      setEditingMembers(prev => [...prev, employee]);
      setAvailableEmployees(prev => prev.filter(emp => emp.id !== employeeId));
    }
  };

  const handleRemoveMember = (employeeId) => {
    const employee = editingMembers.find(emp => emp.id === employeeId);
    if (employee) {
      setEditingMembers(prev => prev.filter(emp => emp.id !== employeeId));
      setAvailableEmployees(prev => [...prev, employee]);
    }
  };

  const handleSaveMembers = async () => {
    try {
      // Get current members of the project
      const currentMembersResponse = await fetch(`/api/projects/${editingProject.id}/members`);
      const currentMembers = currentMembersResponse.ok ? await currentMembersResponse.json() : [];
      
      // Remove members that are not in the new list
      for (const currentMember of currentMembers) {
        if (!editingMembers.some(m => m.id === currentMember.id)) {
          await fetch(`/api/projects/${editingProject.id}/members`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ employeeId: currentMember.id })
          });
        }
      }
      
      // Add members that are not in the current list
      for (const newMember of editingMembers) {
        if (!currentMembers.some(m => m.id === newMember.id)) {
          await fetch(`/api/projects/${editingProject.id}/members`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ employeeId: newMember.id })
          });
        }
      }

      toast.success('Team members updated successfully');
      setIsEditMemberModalOpen(false);
      
      // Refresh projects data
      window.location.reload();
    } catch (error) {
      console.error('Error updating members:', error);
      toast.error('Failed to update team members');
    }
  };

  // Helper to get base project name (removes ' (Month Year)' suffix if present)
  const getBaseProjectName = (name) => {
    return name.replace(/ \([A-Za-z]+ \d{4}\)$/i, '').trim();
  };

  // Helper to get project manager for a project
  function getProjectManager(project, employees) {
    // Try all possible PM fields
    const pmId = project.project_manager_id || project.manager_id || project.projectManagerId;
    if (pmId) {
      const pm = employees.find(emp => emp.id === pmId);
      if (pm) return pm;
    }
    // Try by email if available
    if (project.assigned_pm) {
      const pm = employees.find(emp => emp.email === project.assigned_pm);
      if (pm) return pm;
    }
    return null;
  }

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Link href="/projects">
            <a>
              <Button variant="ghost" size="sm" className="mb-2">
                <FiArrowLeft className="mr-2" />
                Back to Projects
              </Button>
            </a>
          </Link>
          <h1 className="text-2xl font-bold">Project Allocations</h1>
          <p className="text-gray-500">Copy projects and team allocations between months</p>
        </div>
      </div>

      {/* Source and Target Selection */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Source Month/Year */}
        <Card>
          <Card.Header>
            <Card.Title className="flex items-center">
              <FiCalendar className="mr-2" />
              Source Month/Year
            </Card.Title>
            <Card.Description>
              Select the month and year to copy projects from
            </Card.Description>
          </Card.Header>
          <Card.Content className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="sourceMonth">Month</Label>
                <Select
                  id="sourceMonth"
                  value={sourceMonth}
                  onChange={(e) => setSourceMonth(e.target.value)}
                >
                  <option value="">Select Month</option>
                  {months.map(month => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="sourceYear">Year</Label>
                <Select
                  id="sourceYear"
                  value={sourceYear}
                  onChange={(e) => setSourceYear(e.target.value)}
                >
                  {years.map(year => (
                    <option key={year.value} value={year.value}>
                      {year.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            
            {sourceMonth && sourceYear && (
              <div className="mt-4 p-3 bg-blue-50 rounded-md">
                <p className="text-sm text-blue-800">
                  Found <strong>{sourceProjects.length}</strong> project(s) in {months.find(m => m.value === sourceMonth)?.label} {sourceYear}
                </p>
              </div>
            )}
          </Card.Content>
        </Card>

        {/* Target Month/Year */}
        <Card>
          <Card.Header>
            <Card.Title className="flex items-center">
              <FiCalendar className="mr-2" />
              Target Month/Year
            </Card.Title>
            <Card.Description>
              Select the month and year to copy projects to
            </Card.Description>
          </Card.Header>
          <Card.Content className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label htmlFor="targetMonth">Month</Label>
                <Select
                  id="targetMonth"
                  value={targetMonth}
                  onChange={(e) => setTargetMonth(e.target.value)}
                >
                  <option value="">Select Month</option>
                  {months.map(month => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="targetYear">Year</Label>
                <Select
                  id="targetYear"
                  value={targetYear}
                  onChange={(e) => setTargetYear(e.target.value)}
                >
                  {years.map(year => (
                    <option key={year.value} value={year.value}>
                      {year.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Selection and Copy Controls */}
      {(sourceMonth && sourceYear) && (sourceProjects.length > 0 || otherProjects.length > 0) && (
        <div className="flex items-center justify-end mb-4 space-x-2">
                  <Button
                    variant="outline"
                    size="sm"
            onClick={() => {
              const allIds = [...sourceProjects, ...otherProjects].map(p => p.id);
              if (selectedProjects.length === allIds.length) {
                setSelectedProjects([]);
              } else {
                setSelectedProjects(allIds);
              }
            }}
                  >
            {selectedProjects.length === ([...sourceProjects, ...otherProjects].length) ? 'Deselect All' : 'Select All'}
                  </Button>
                  <Button
                    onClick={handleCopyProjects}
                    disabled={selectedProjects.length === 0 || !targetMonth || !targetYear || isCopying}
                    className="flex items-center"
                  >
                    <FiCopy className="mr-2" />
                    {isCopying ? 'Copying...' : `Copy Selected (${selectedProjects.length})`}
                  </Button>
                </div>
              )}

      {/* Source Projects Section */}
      {sourceMonth && sourceYear && (
        <Card>
          <Card.Header>
            <Card.Title>
              Source Projects - {months.find(m => m.value === sourceMonth)?.label} {sourceYear}
            </Card.Title>
            <Card.Description>
              Projects allocated in the selected source month
            </Card.Description>
          </Card.Header>
          <Card.Content>
            {sourceProjects.length === 0 ? (
              <EmptyState
                title="No projects in this month"
                description={`No projects found in ${months.find(m => m.value === sourceMonth)?.label} ${sourceYear}`}
                icon={<FiUsers className="h-12 w-12" />}
              />
            ) : (
              <div className="space-y-4">
                {sourceProjects.map(project => (
                  <div key={project.id} className="border rounded-lg p-4 cursor-pointer" onClick={() => handleProjectSelect(project.id)}>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                          selectedProjects.includes(project.id)
                            ? 'border-primary-500 bg-primary-500'
                            : 'border-gray-300'
                        }`}>
                          {selectedProjects.includes(project.id) && (
                            <FiCheck className="w-3 h-3 text-white" />
                          )}
                        </div>
                        <div>
                          <h3 className="font-medium">
                            {getBaseProjectName(project.name)}
                            <span className="text-xs text-gray-400 ml-2">
                              ({project.startMonth || project.start_month || '??'}/{project.startYear || project.start_year || '??'})
                            </span>
                          </h3>
                          <p className="text-sm text-gray-500">
                            PM: {project.manager?.name || 'PM not allocated'} • {project.memberCount} members
                          </p>
                        </div>
                      </div>
                      <div className="text-xs text-gray-500">
                        <span className="px-2 py-1 bg-gray-100 rounded-full">
                          {project.status || 'Active'}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card.Content>
        </Card>
      )}

      {/* Other Projects Section */}
      {sourceMonth && sourceYear && otherProjects.length > 0 && (
        <Card>
          <Card.Header>
            <Card.Title>
              Other Projects
            </Card.Title>
            <Card.Description>
              Projects not allocated in {months.find(m => m.value === sourceMonth)?.label} {sourceYear}
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              {otherProjects.map(project => (
                <div key={project.id} className="border rounded-lg p-4 cursor-pointer" onClick={() => handleProjectSelect(project.id)}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-3">
                      <div className={`w-5 h-5 rounded border-2 flex items-center justify-center ${
                        selectedProjects.includes(project.id)
                          ? 'border-primary-500 bg-primary-500'
                          : 'border-gray-300'
                      }`}>
                        {selectedProjects.includes(project.id) && (
                          <FiCheck className="w-3 h-3 text-white" />
                        )}
                      </div>
                      <div>
                        <h3 className="font-medium">
                          {getBaseProjectName(project.name)}
                          <span className="text-xs text-gray-400 ml-2">
                            ({project.startMonth || project.start_month || '??'}/{project.startYear || project.start_year || '??'})
                          </span>
                        </h3>
                        <p className="text-sm text-gray-500">
                          PM: {project.manager?.name || 'PM not allocated'} • {project.members?.length || 0} members
                        </p>
                      </div>
                    </div>
                    <div className="text-xs text-gray-500">
                      <span className="px-2 py-1 bg-gray-100 rounded-full">
                        {project.status || 'Active'}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Target Projects */}
      {targetMonth && targetYear && (
        <Card>
          <Card.Header>
            <Card.Title>
              Target Projects - {months.find(m => m.value === targetMonth)?.label} {targetYear}
            </Card.Title>
            <Card.Description>
              Existing projects in the target month with team management
            </Card.Description>
          </Card.Header>
          <Card.Content>
            {targetAllocations.length === 0 ? (
              <EmptyState
                title="No projects yet"
                description={`No projects found in ${months.find(m => m.value === targetMonth)?.label} ${targetYear} yet`}
                icon={<FiUsers className="h-12 w-12" />}
              />
            ) : (
              <div className="space-y-4">
                {targetAllocations.map(project => (
                  <div key={project.id} className="border rounded-lg p-4">
                    <div className="flex items-center justify-between mb-3">
                      <div>
                        <h3 className="font-medium">{getBaseProjectName(project.project_name || project.name)}</h3>
                        <p className="text-sm text-gray-500">
                          PM: {project.manager_name || 'PM not allocated'} • {project.member_count || 0} members
                        </p>
                      </div>
                      <div className="flex space-x-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditMembers(project)}
                        >
                          <FiEdit className="mr-1" />
                          Edit Team
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => window.open(`/projects/${project.id}`, '_blank')}
                        >
                          <FiEye className="mr-1" />
                          View Project
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card.Content>
        </Card>
      )}

      {/* Edit Members Modal */}
      <Modal
        isOpen={isEditMemberModalOpen}
        onClose={() => setIsEditMemberModalOpen(false)}
        title="Edit Team Members"
        description={editingProject ? `Manage team for ${editingProject.name}` : ''}
        size="lg"
        footer={
          <>
            <Button variant="outline" onClick={() => setIsEditMemberModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveMembers}>
              Save Changes
            </Button>
          </>
        }
      >
        {editingProject && (
          <div className="space-y-6">
            {/* Current Team Members */}
            <div>
              <h3 className="font-medium mb-3">Current Team Members</h3>
              {editingMembers.length === 0 ? (
                <p className="text-sm text-gray-500">No members allocated</p>
              ) : (
                <div className="space-y-2">
                  {editingMembers.map(member => (
                    <div key={member.id} className="flex items-center justify-between p-2 bg-gray-50 rounded">
                      <div className="flex items-center space-x-2">
                        <Avatar fallback={member.name} size="sm" />
                        <div>
                          <p className="font-medium text-sm">{member.name}</p>
                          <p className="text-xs text-gray-500">{member.designation}</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleRemoveMember(member.id)}
                        className="text-red-600"
                      >
                        <FiX className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Available Employees */}
            <div>
              <h3 className="font-medium mb-3">Available Employees</h3>
              {availableEmployees.length === 0 ? (
                <p className="text-sm text-gray-500">No available employees to add</p>
              ) : (
                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {availableEmployees.map(employee => (
                    <div key={employee.id} className="flex items-center justify-between p-2 border rounded">
                      <div className="flex items-center space-x-2">
                        <Avatar fallback={employee.name} size="sm" />
                        <div>
                          <p className="font-medium text-sm">{employee.name}</p>
                          <p className="text-xs text-gray-500">{employee.designation} • {employee.department?.name || 'No Department'}</p>
                        </div>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAddMember(employee.id)}
                      >
                        <FiPlus className="w-3 h-3" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
} 