export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getProjectById, 
    getProjectMembers, 
    getProjectManager,
    getEmployees,
    getProjectAllocations
  } = require('../../../lib/data');
  const { id } = context.params;

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    if (!user) {
      return {
        redirect: {
          destination: '/login',
          permanent: false,
        },
      };
    }

    const [projectData, memberData, managerData, allEmployees] = await Promise.all([
      getProjectById(id),
      getProjectMembers(id),
      getProjectManager(id),
      getEmployees()
    ]);
    
    if (!projectData) {
      return {
        notFound: true
      };
    }
    
    // Check if user has permission to view this project
    if (user.role !== 'admin') {
      let hasAccess = false;
      
      // Find user's employee record
      const userEmployee = allEmployees.find(emp => 
        emp.email?.toLowerCase() === user.email?.toLowerCase()
      );
      
      if (userEmployee) {
        // Check if user is a member of this project
        const isMember = memberData.some(member => 
          member.id === userEmployee.id || 
          member.employee_id === userEmployee.id
        );
        
        if (isMember) {
          hasAccess = true;
        }
        
        // Also check project allocations
        if (!hasAccess) {
          try {
            const projectAllocations = await getProjectAllocations();
            const userAllocations = projectAllocations.filter(allocation => 
              allocation.employee_id === userEmployee.id && 
              allocation.project_id === id
            );
            if (userAllocations.length > 0) {
              hasAccess = true;
            }
          } catch (error) {
            console.error('Error checking project allocations:', error);
          }
        }
        
        // For project managers, check if they manage this project
        if (!hasAccess && user.role === 'project_manager') {
          if (projectData.manager_id === user.id || 
              projectData.project_manager_id === user.id ||
              projectData.assigned_pm === user.email) {
            hasAccess = true;
          }
        }
      }
      
      if (!hasAccess) {
        console.log(`Access denied: User ${user.email} cannot view project ${id}`);
        return {
          redirect: {
            destination: '/unauthorized',
            permanent: false,
          },
        };
      }
    }
    
    // Get available employees (employees not in this project)
    const memberIds = memberData.map(member => member.id);
    const availableEmps = allEmployees.filter(emp => !memberIds.includes(emp.id));
    
    // Serialize dates
    const serializedProject = {
      ...projectData,
      created_at: projectData.created_at ? projectData.created_at.toISOString() : null,
      updated_at: projectData.updated_at ? projectData.updated_at.toISOString() : null
    };

    const serializedMembers = memberData.map(member => ({
      ...member,
      created_at: member.created_at ? (member.created_at instanceof Date ? member.created_at.toISOString() : member.created_at) : null,
      updated_at: member.updated_at ? (member.updated_at instanceof Date ? member.updated_at.toISOString() : member.updated_at) : null,
      joining_date: member.joining_date ? (member.joining_date instanceof Date ? member.joining_date.toISOString() : member.joining_date) : null
    }));

    const serializedManager = managerData ? {
      ...managerData,
      created_at: managerData.created_at ? (managerData.created_at instanceof Date ? managerData.created_at.toISOString() : managerData.created_at) : null,
      updated_at: managerData.updated_at ? (managerData.updated_at instanceof Date ? managerData.updated_at.toISOString() : managerData.updated_at) : null,
      joining_date: managerData.joining_date ? (managerData.joining_date instanceof Date ? managerData.joining_date.toISOString() : managerData.joining_date) : null
    } : null;

    const serializedAvailableEmployees = availableEmps.map(emp => ({
      ...emp,
      created_at: emp.created_at ? (emp.created_at instanceof Date ? emp.created_at.toISOString() : emp.created_at) : null,
      updated_at: emp.updated_at ? (emp.updated_at instanceof Date ? emp.updated_at.toISOString() : emp.updated_at) : null,
      joining_date: emp.joining_date ? (emp.joining_date instanceof Date ? emp.joining_date.toISOString() : emp.joining_date) : null
    }));

    return {
      props: {
        project: serializedProject,
        members: serializedMembers,
        projectManager: serializedManager,
        availableEmployees: serializedAvailableEmployees,
        user: user
      }
    };
  } catch (error) {
    console.error('Error fetching project data:', error);
    return {
      notFound: true
    };
  }
}

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  FiArrowLeft, FiEdit, FiTrash2, FiPlus, 
  FiUsers, FiUser, FiMail, FiPhone, FiCalendar,
  FiUserMinus
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Avatar } from '../../../components/Avatar';
import { Modal } from '../../../components/Modal';
import { EmptyState } from '../../../components/EmptyState';
import { Select } from '../../../components/Select';
import { Label } from '../../../components/Label';
import { getMonthsArray } from '../../../lib/utils';

export default function ProjectDetails({ project: initialProject, members: initialMembers, projectManager: initialProjectManager, availableEmployees: initialAvailableEmployees, user }) {
  const [project, setProject] = useState(initialProject);
  const [members, setMembers] = useState(initialMembers);
  const [projectManager, setProjectManager] = useState(initialProjectManager);
  const [loading, setLoading] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  
  // Member management states
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [availableEmployees, setAvailableEmployees] = useState(initialAvailableEmployees);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [isAddingMember, setIsAddingMember] = useState(false);
  const [isRemoveMemberModalOpen, setIsRemoveMemberModalOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [isRemovingMember, setIsRemovingMember] = useState(false);
  
  const router = useRouter();
  const { id } = router.query;
  const months = getMonthsArray();

  // Check if user can manage this project - simplified to admin only for team management
  const canManageProject = user && user.role === 'admin';

  const refreshMembers = async () => {
    try {
      const [membersResponse, employeesResponse] = await Promise.all([
        fetch(`/api/projects/${id}/members`),
        fetch('/api/employees')
      ]);

      if (membersResponse.ok && employeesResponse.ok) {
        const membersData = await membersResponse.json();
        const employeesData = await employeesResponse.json();
        
        setMembers(membersData);
        
        // Update available employees (excluding current members)
        const memberIds = membersData.map(member => member.id);
        const available = employeesData.filter(emp => !memberIds.includes(emp.id));
        setAvailableEmployees(available);
      }
    } catch (error) {
      console.error('Failed to refresh members:', error);
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    
    try {
      const response = await fetch(`/api/projects/${id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success(`Project "${project.name}" has been deleted`);
        router.push('/projects');
      } else {
        throw new Error('Failed to delete project');
      }
    } catch (error) {
      console.error('Failed to delete project:', error);
      toast.error('Failed to delete project');
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  // Member management functions
  const handleAddMemberClick = () => {
    setSelectedEmployeeId('');
    setIsAddMemberModalOpen(true);
  };

  const handleEmployeeSelect = (e) => {
    setSelectedEmployeeId(e.target.value);
  };

  const handleAddMember = async () => {
    if (!selectedEmployeeId) {
      toast.error('Please select an employee');
      return;
    }

    setIsAddingMember(true);
    try {
      const response = await fetch(`/api/projects/${id}/members`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ employeeId: selectedEmployeeId }),
      });

      if (response.ok) {
        const employee = availableEmployees.find(emp => emp.id === selectedEmployeeId);
        toast.success(`${employee?.name} has been added to this project`);
        setIsAddMemberModalOpen(false);
        setSelectedEmployeeId('');
        // Refresh members list
        await refreshMembers();
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Failed to add member to project');
      }
    } catch (error) {
      console.error('Failed to add member:', error);
      toast.error(error.message || 'Failed to add member to project');
    } finally {
      setIsAddingMember(false);
    }
  };

  const handleRemoveMemberClick = (member) => {
    setMemberToRemove(member);
    setIsRemoveMemberModalOpen(true);
  };

  const handleRemoveMember = async () => {
    if (!memberToRemove) return;

    setIsRemovingMember(true);
    try {
      const response = await fetch(`/api/projects/${id}/members`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ employeeId: memberToRemove.id }),
      });

      if (response.ok) {
        toast.success(`${memberToRemove.name} has been removed from this project`);
        setIsRemoveMemberModalOpen(false);
        setMemberToRemove(null);
        // Refresh members list
        await refreshMembers();
      } else {
        const error = await response.json();
        throw new Error(error.error || 'Failed to remove member from project');
      }
    } catch (error) {
      console.error('Failed to remove member:', error);
      toast.error(error.message || 'Failed to remove member from project');
    } finally {
      setIsRemovingMember(false);
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold mb-2">Project not found</h2>
        <p className="text-gray-500 mb-6">The project you&apos;re looking for doesn&apos;t exist or has been removed.</p>
        <Link href="/projects">
          <a>
            <Button>Return to Projects</Button>
          </a>
        </Link>
      </div>
    );
  }

  const monthName = months.find(m => m.value === project.startMonth)?.label || '';

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/projects')}
            className="mb-2"
          >
            <FiArrowLeft className="mr-2" />
            Back to Projects
          </Button>
          <h1 className="text-2xl font-bold">{project.name}</h1>
          <p>Project&apos;s details and members are shown below.</p>
        </div>
        {canManageProject && (
          <div className="flex space-x-2">
            <Link href={`/projects/${id}/edit`}>
              <a>
                <Button variant="outline" className="flex items-center">
                  <FiEdit className="mr-2" />
                  Edit
                </Button>
              </a>
            </Link>
            <Button 
              variant="outline" 
              className="flex items-center text-red-600 border-red-200 hover:bg-red-50"
              onClick={() => setIsDeleteModalOpen(true)}
            >
              <FiTrash2 className="mr-2" />
              Delete
            </Button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Project Info */}
        <Card className="lg:col-span-1">
          <Card.Header>
            <Card.Title>Project Info</Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500">Name</h3>
                <p className="mt-1">{project.name}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Start Date</h3>
                <p className="mt-1">{monthName} {project.startYear}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Status</h3>
                <div className="mt-1">
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    {project.status === 'active' ? 'Active' : 'Inactive'}
                  </span>
                </div>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Team Size</h3>
                <p className="mt-1">{members.length} member{members.length !== 1 ? 's' : ''}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        {/* Project Manager */}
        <Card className="lg:col-span-2">
          <Card.Header>
            <div className="flex justify-between items-center">
              <Card.Title>Project Manager</Card.Title>
              {canManageProject && (
                <Link href={`/projects/${id}/edit`}>
                  <a>
                    <Button variant="ghost" size="sm">
                      Change
                    </Button>
                  </a>
                </Link>
              )}
            </div>
          </Card.Header>
          <Card.Content>
            {projectManager ? (
              <div className="flex items-center">
                <Avatar 
                  fallback={projectManager.name} 
                  size="lg" 
                  className="mr-4"
                />
                <div>
                  <h3 className="font-medium">{projectManager.name}</h3>
                  <p className="text-gray-500">{projectManager.designation}</p>
                  <div className="flex items-center mt-2 text-sm text-gray-500">
                    <FiMail className="mr-1" />
                    <span>{projectManager.email}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-6 text-gray-500">
                <FiUser className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                <p>No project manager assigned to this project.</p>
                {canManageProject && (
                  <Link href={`/projects/${id}/edit`}>
                    <a>
                      <Button variant="outline" size="sm" className="mt-3">
                        Assign Project Manager
                      </Button>
                    </a>
                  </Link>
                )}
              </div>
            )}
          </Card.Content>
        </Card>

        {/* Project Team */}
        <Card className="lg:col-span-3">
          <Card.Header>
            <div className="flex justify-between items-center">
              <Card.Title>Project Team</Card.Title>
              {canManageProject && (
                <Button 
                  size="sm" 
                  className="flex items-center"
                  onClick={handleAddMemberClick}
                >
                  <FiPlus className="mr-1" />
                  Add Team Member
                </Button>
              )}
            </div>
          </Card.Header>
          <Card.Content>
            {members.length === 0 ? (
              <EmptyState 
                title="No team members yet"
                description="This project doesn&apos;t have any team members assigned yet."
                icon={<FiUsers className="h-12 w-12" />}
                action={canManageProject ? handleAddMemberClick : null}
                actionText={canManageProject ? "Add Team Member" : null}
              />
            ) : (
              <div className="space-y-3">
                {/* Project Manager */}
                {projectManager && (
                  <div className="border-l-4 border-blue-500 bg-blue-50 p-3 rounded-r">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center space-x-3">
                        <Avatar fallback={projectManager.name} size="sm" />
                        <div>
                          <p className="font-medium">{projectManager.name}</p>
                          <p className="text-sm text-gray-500 flex items-center">
                            <FiMail className="mr-1" />
                            {projectManager.email}
                          </p>
                        </div>
                      </div>
                      <span className="px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full font-medium">
                        Project Manager
                      </span>
                    </div>
                  </div>
                )}

                {/* Team Members */}
                {members.map(member => (
                  <div key={member.id} className="flex items-center justify-between p-3 border rounded-lg hover:bg-gray-50">
                    <div className="flex items-center space-x-3">
                      <Avatar fallback={member.name} size="sm" />
                      <div>
                        <p className="font-medium">{member.name}</p>
                        <p className="text-sm text-gray-500 flex items-center">
                          <FiMail className="mr-1" />
                          {member.email}
                        </p>
                        {member.designation && (
                          <p className="text-xs text-gray-400">{member.designation}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <span className="px-2 py-1 bg-gray-100 text-gray-700 text-xs rounded-full">
                        {member.job_role || member.jobRole || 'Team Member'}
                      </span>
                      {canManageProject && (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRemoveMemberClick(member)}
                          className="text-red-600 border-red-200 hover:bg-red-50"
                        >
                          <FiUserMinus className="h-3 w-3" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card.Content>
        </Card>
      </div>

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
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting ? 'Deleting...' : 'Delete Project'}
            </Button>
          </>
        }
      >
        <div className="text-sm text-gray-500">
          <p>
            This will permanently delete the project 
            <span className="font-semibold text-gray-700"> {project.name} </span>
            and remove all team member associations.
          </p>
          <p className="mt-2">
            The employees will not be deleted, but they will no longer be associated with this project.
          </p>
        </div>
      </Modal>

      {/* Add Member Modal */}
      <Modal
        isOpen={isAddMemberModalOpen}
        onClose={() => setIsAddMemberModalOpen(false)}
        title="Add Team Member"
        description="Select an employee to add to this project"
        size="lg"
        footer={
          <>
            <Button 
              variant="outline" 
              onClick={() => setIsAddMemberModalOpen(false)}
              disabled={isAddingMember}
            >
              Cancel
            </Button>
            <Button 
              onClick={handleAddMember}
              disabled={!selectedEmployeeId || isAddingMember}
            >
              {isAddingMember ? 'Adding...' : 'Add to Project'}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          {availableEmployees.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-gray-500">No available employees to add to this project.</p>
              <p className="text-sm text-gray-400 mt-2">All employees are already assigned to this project.</p>
              <Link href="/employees/new">
                <a>
                  <Button variant="outline" size="sm" className="mt-4">
                    Create New Employee
                  </Button>
                </a>
              </Link>
            </div>
          ) : (
            <>
              <div className="space-y-2">
                <Label htmlFor="employeeId">Select Employee</Label>
                <Select
                  id="employeeId"
                  value={selectedEmployeeId}
                  onChange={handleEmployeeSelect}
                  className={!selectedEmployeeId ? 'border-gray-300' : ''}
                >
                  <option value="">-- Select an Employee --</option>
                  {availableEmployees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} - {emp.designation}
                    </option>
                  ))}
                </Select>
              </div>
              
              {selectedEmployeeId && (
                <div className="bg-gray-50 p-4 rounded-md mt-4">
                  <h3 className="font-medium mb-2">Employee Details</h3>
                  {(() => {
                    const employee = availableEmployees.find(e => e.id === selectedEmployeeId);
                    
                    return employee ? (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                        <div>
                          <p className="text-gray-500">Name</p>
                          <p className="font-medium">{employee.name}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Email</p>
                          <p className="font-medium">{employee.email}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Phone</p>
                          <p className="font-medium">{employee.phoneNumber || employee.phone_number}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Department</p>
                          <p className="font-medium">{employee.department?.name || 'None'}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Designation</p>
                          <p className="font-medium">{employee.designation}</p>
                        </div>
                        <div>
                          <p className="text-gray-500">Job Role</p>
                          <p className="font-medium">{employee.jobRole || employee.job_role}</p>
                        </div>
                      </div>
                    ) : null;
                  })()}
                </div>
              )}
            </>
          )}
        </div>
      </Modal>

      {/* Remove Member Modal */}
      <Modal
        isOpen={isRemoveMemberModalOpen}
        onClose={() => setIsRemoveMemberModalOpen(false)}
        title="Remove Team Member"
        description="Are you sure you want to remove this member from the project?"
        footer={
          <>
            <Button 
              variant="outline" 
              onClick={() => setIsRemoveMemberModalOpen(false)}
              disabled={isRemovingMember}
            >
              Cancel
            </Button>
            <Button 
              variant="destructive" 
              onClick={handleRemoveMember}
              disabled={isRemovingMember}
            >
              {isRemovingMember ? 'Removing...' : 'Remove Member'}
            </Button>
          </>
        }
      >
        {memberToRemove && (
          <div className="text-sm text-gray-500">
            <p>
              This will remove 
              <span className="font-semibold text-gray-700"> {memberToRemove.name} </span>
              from this project.
            </p>
            <p className="mt-2">
              The employee will not be deleted, only their association with this project will be removed.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
