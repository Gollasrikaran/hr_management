export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getDepartmentById, 
    getDepartmentMembers, 
    getDepartmentTeamLeads,
    getEmployees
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

    const [deptData, memberData, teamLeadData, allEmployees] = await Promise.all([
      getDepartmentById(id),
      getDepartmentMembers(id),
      getDepartmentTeamLeads(id),
      getEmployees()
    ]);
    
    if (!deptData) {
      return {
        notFound: true
      };
    }

    // Access control: Users can only view their own department (except admins)
    if (user.role !== 'admin') {
      // Find the user's employee record to get their department
      const userEmployee = allEmployees.find(emp => 
        emp.email?.toLowerCase() === user.email?.toLowerCase()
      );
      
      if (!userEmployee) {
        return {
          redirect: {
            destination: '/unauthorized',
            permanent: false,
          },
        };
      }

      // Check if user belongs to this department
      const userDepartmentId = userEmployee.department_id || userEmployee.departmentId;
      if (userDepartmentId !== id && userDepartmentId !== parseInt(id)) {
        return {
          redirect: {
            destination: '/unauthorized',
            permanent: false,
          },
        };
      }
    }
    
    // Get available employees (employees not in this department) - only for admins
    const availableEmps = user.role === 'admin' 
      ? allEmployees.filter(emp => emp.departmentId !== id && emp.department_id !== id)
      : [];
    
    // Serialize dates
    const serializedDepartment = {
      ...deptData,
      created_at: deptData.created_at ? deptData.created_at.toISOString() : null,
      updated_at: deptData.updated_at ? deptData.updated_at.toISOString() : null
    };

    const serializedMembers = memberData.map(member => ({
      ...member,
      created_at: member.created_at ? member.created_at.toISOString() : null,
      updated_at: member.updated_at ? member.updated_at.toISOString() : null
    }));

    const serializedTeamLeads = teamLeadData.map(lead => ({
      ...lead,
      created_at: lead.created_at ? lead.created_at.toISOString() : null,
      updated_at: lead.updated_at ? lead.updated_at.toISOString() : null
    }));

    const serializedAvailableEmployees = availableEmps.map(emp => ({
      ...emp,
      created_at: emp.created_at ? emp.created_at.toISOString() : null,
      updated_at: emp.updated_at ? emp.updated_at.toISOString() : null
    }));

    return {
      props: {
        department: serializedDepartment,
        members: serializedMembers,
        teamLeads: serializedTeamLeads,
        availableEmployees: serializedAvailableEmployees,
        user: user
      }
    };
  } catch (error) {
    console.error('Error fetching department data:', error);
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
  FiUsers, FiUser, FiMail, FiPhone, FiBriefcase 
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Avatar } from '../../../components/Avatar';
import { Modal } from '../../../components/Modal';
import { EmptyState } from '../../../components/EmptyState';
import { Select } from '../../../components/Select';
import { Label } from '../../../components/Label';

export default function DepartmentDetails({ department: initialDepartment, members: initialMembers, teamLeads: initialTeamLeads, availableEmployees: initialAvailableEmployees, user }) {
  const [department, setDepartment] = useState(initialDepartment);
  const [members, setMembers] = useState(initialMembers);
  const [teamLeads, setTeamLeads] = useState(initialTeamLeads);
  const [loading, setLoading] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isAddEmployeeModalOpen, setIsAddEmployeeModalOpen] = useState(false);
  const [availableEmployees, setAvailableEmployees] = useState(initialAvailableEmployees);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState('');
  const [isAddingEmployee, setIsAddingEmployee] = useState(false);
  const [isRemoveMemberModalOpen, setIsRemoveMemberModalOpen] = useState(false);
  const [memberToRemove, setMemberToRemove] = useState(null);
  const [isRemovingMember, setIsRemovingMember] = useState(false);
  const [isRemoveTeamLeadModalOpen, setIsRemoveTeamLeadModalOpen] = useState(false);
  const [teamLeadToRemove, setTeamLeadToRemove] = useState(null);
  const router = useRouter();
  const { id } = router.query;

  // Check if user can manage this department (admin only)
  const canManageDepartment = user && user.role === 'admin';

  const loadDepartmentData = async () => {
    try {
      // Refresh data via API calls
      const response = await fetch(`/api/departments/${id}`);
      if (response.ok) {
        const deptData = await response.json();
        setDepartment(deptData);
      }
    } catch (error) {
      console.error('Failed to load department data:', error);
      toast.error('Failed to load department data');
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    
    try {
      const response = await fetch(`/api/departments/${id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success(`Department "${department.name}" has been deleted`);
        router.push('/departments');
      } else {
        throw new Error('Failed to delete department');
      }
    } catch (error) {
      console.error('Failed to delete department:', error);
      toast.error('Failed to delete department');
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleAddEmployeeClick = () => {
    setSelectedEmployeeId('');
    setIsAddEmployeeModalOpen(true);
  };

  const handleEmployeeSelect = (e) => {
    setSelectedEmployeeId(e.target.value);
  };

  const handleAddEmployee = async () => {
    if (!selectedEmployeeId) {
      toast.error('Please select an employee');
      return;
    }

    setIsAddingEmployee(true);
    try {
      const response = await fetch(`/api/departments/${id}/employees`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId: selectedEmployeeId
        }),
      });
      
      if (response.ok) {
        const updatedEmployee = await response.json();
        toast.success(`${updatedEmployee.name} has been added to this department`);
        setIsAddEmployeeModalOpen(false);
        
        // Update the local state
        setMembers(prev => [...prev, updatedEmployee]);
        setAvailableEmployees(prev => prev.filter(emp => emp.id !== selectedEmployeeId));
        
        await loadDepartmentData(); // Reload department data
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to add employee to department');
      }
    } catch (error) {
      console.error('Failed to add employee:', error);
      toast.error('Failed to add employee to department');
    } finally {
      setIsAddingEmployee(false);
    }
  };

  const handleRemoveTeamLeadClick = (teamLead) => {
    setTeamLeadToRemove(teamLead);
    setIsRemoveTeamLeadModalOpen(true);
  };

  const handleRemoveTeamLead = async () => {
    if (!teamLeadToRemove) return;

    try {
      const response = await fetch(`/api/departments/${id}/team-leads/${teamLeadToRemove.id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        toast.success(`${teamLeadToRemove.name} has been removed as a team lead`);
        setIsRemoveTeamLeadModalOpen(false);
        setTeamLeadToRemove(null);
        
        // Update local state
        setTeamLeads(prev => prev.filter(lead => lead.id !== teamLeadToRemove.id));
        
        await loadDepartmentData(); // Reload department data
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to remove team lead');
      }
    } catch (error) {
      console.error('Failed to remove team lead:', error);
      toast.error('Failed to remove team lead');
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
      const response = await fetch(`/api/departments/${id}/employees`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          employeeId: memberToRemove.id
        }),
      });

      if (response.ok) {
        toast.success(`${memberToRemove.name} has been removed from this department`);
        setIsRemoveMemberModalOpen(false);
        setMemberToRemove(null);
        
        // Update local state
        setMembers(prev => prev.filter(member => member.id !== memberToRemove.id));
        setAvailableEmployees(prev => [...prev, memberToRemove]);
        
        await loadDepartmentData(); // Reload department data
      } else {
        const errorData = await response.json();
        toast.error(errorData.error || 'Failed to remove member from department');
      }
    } catch (error) {
      console.error('Failed to remove member:', error);
      toast.error('Failed to remove member from department');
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

  if (!department) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold mb-2">Department not found</h2>
        <p className="text-gray-500 mb-6">The department you&apos;re looking for doesn&apos;t exist or has been removed.</p>
        <Link href="/departments">
          <a>
            <Button>Return to Departments</Button>
          </a>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/departments')}
            className="mb-2"
          >
            <FiArrowLeft className="mr-2" />
            Back to Departments
          </Button>
          <h1 className="text-2xl font-bold">{department.name}</h1>
        </div>
        <div className="flex space-x-2">
          {canManageDepartment && (
            <>
              <Link href={`/departments/${id}/edit`}>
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
            </>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Department Info */}
        <Card className="lg:col-span-1">
          <Card.Header>
            <Card.Title>Department Info</Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-medium text-gray-500">Name</h3>
                <p className="mt-1">{department.name}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Members</h3>
                <p className="mt-1">{members.length} employee{members.length !== 1 ? 's' : ''}</p>
              </div>
              <div>
                <h3 className="text-sm font-medium text-gray-500">Team Leads</h3>
                <p className="mt-1">{teamLeads.length} lead{teamLeads.length !== 1 ? 's' : ''}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        {/* Team Leads */}
        <Card className="lg:col-span-2">
          <Card.Header>
            <div className="flex justify-between items-center">
              <Card.Title>Team Leads</Card.Title>
              {canManageDepartment && (
                <Link href={`/departments/${id}/edit`}>
                  <a>
                    <Button variant="ghost" size="sm">
                      Manage Team Leads
                    </Button>
                  </a>
                </Link>
              )}
            </div>
          </Card.Header>
          <Card.Content>
            {teamLeads.length === 0 ? (
              <div className="text-center py-6 text-gray-500">
                <FiUser className="mx-auto h-12 w-12 text-gray-400 mb-3" />
                <p>No team leads assigned to this department.</p>
                {canManageDepartment && (
                  <Link href={`/departments/${id}/edit`}>
                    <a>
                      <Button variant="outline" size="sm" className="mt-3">
                        Assign Team Leads
                      </Button>
                    </a>
                  </Link>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {teamLeads.map((teamLead) => (
                  <div key={teamLead.id} className="flex items-center justify-between p-3 bg-gray-50 rounded-md">
                    <div className="flex items-center">
                      <Avatar 
                        fallback={teamLead.name} 
                        size="md" 
                        className="mr-3"
                      />
                      <div>
                        <h3 className="font-medium">{teamLead.name}</h3>
                        <p className="text-gray-500 text-sm">{teamLead.designation}</p>
                        <div className="flex items-center mt-1 text-sm text-gray-500">
                          <FiMail className="mr-1" />
                          <span>{teamLead.email}</span>
                        </div>
                      </div>
                    </div>
                    {canManageDepartment && (
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRemoveTeamLeadClick(teamLead)}
                        className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      >
                        Remove
                      </Button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Card.Content>
        </Card>

        {/* Members */}
        <Card className="lg:col-span-3">
          <Card.Header>
            <div className="flex justify-between items-center">
              <Card.Title>Department Members</Card.Title>
              {canManageDepartment && (
                <Button 
                  size="sm" 
                  className="flex items-center"
                  onClick={handleAddEmployeeClick}
                >
                  <FiPlus className="mr-1" />
                  Add Employee
                </Button>
              )}
            </div>
          </Card.Header>
          <Card.Content>
            {members.length === 0 ? (
              <EmptyState 
                title="No members yet"
                description="This department doesn&apos;t have any members yet. Add employees to this department."
                icon={<FiUsers className="h-12 w-12" />}
                action={handleAddEmployeeClick}
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Employee
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Contact
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Designation
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Role
                      </th>
                      <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {members.map((member) => {
                      const isTeamLead = teamLeads.some(lead => lead.id === member.id);
                      return (
                        <tr key={member.id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                              <Avatar 
                                fallback={member.name} 
                                size="sm" 
                                className="mr-3"
                              />
                              <div>
                                <div className="font-medium">{member.name}</div>
                                <div className="text-sm text-gray-500">{member.email}</div>
                              </div>
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                            <div className="flex items-center">
                              <FiPhone className="mr-2" />
                              {member.phoneNumber}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <div className="flex items-center">
                              <FiBriefcase className="mr-2 text-gray-400" />
                              {member.designation}
                            </div>
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            {isTeamLead && (
                              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Team Lead
                              </span>
                            )}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            <div className="flex space-x-2">
                              <Link href={`/employees/${member.id}`}>
                                <a className="text-primary-600 hover:text-primary-800 font-medium">
                                  View
                                </a>
                              </Link>
                              {canManageDepartment && (
                                <button
                                  onClick={() => handleRemoveMemberClick(member)}
                                  className="text-red-600 hover:text-red-800 font-medium"
                                >
                                  Remove
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </Card.Content>
        </Card>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Department"
        description="Are you sure you want to delete this department? This action cannot be undone."
        footer={
          <>
            {canManageDepartment && (
              <Button 
                variant="outline" 
                onClick={() => setIsDeleteModalOpen(false)}
                disabled={isDeleting}
              >
                Cancel
              </Button>
            )}
            {canManageDepartment && (
              <Button 
                variant="destructive" 
                onClick={handleDelete}
                disabled={isDeleting}
              >
                {isDeleting ? 'Deleting...' : 'Delete Department'}
              </Button>
            )}
          </>
        }
      >
        <div className="text-sm text-gray-500">
          <p>
            This will permanently delete the department 
            <span className="font-semibold text-gray-700"> {department.name} </span>
            and remove all department associations from its {members.length} members.
          </p>
          <p className="mt-2">
            The employees will not be deleted, but they will no longer be associated with this department.
          </p>
        </div>
      </Modal>

      {/* Add Employee Modal */}
      <Modal
        isOpen={isAddEmployeeModalOpen}
        onClose={() => setIsAddEmployeeModalOpen(false)}
        title="Add Employee to Department"
        description="Select an employee to add to this department"
        size="lg"
        footer={
          <>
            {canManageDepartment && (
              <Button 
                variant="outline" 
                onClick={() => setIsAddEmployeeModalOpen(false)}
                disabled={isAddingEmployee}
              >
                Cancel
              </Button>
            )}
            {canManageDepartment && (
              <Button 
                onClick={handleAddEmployee}
                disabled={isAddingEmployee || !selectedEmployeeId}
              >
                {isAddingEmployee ? 'Adding...' : 'Add to Department'}
              </Button>
            )}
          </>
        }
      >
        <div className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="employeeSelect">Available Employees</Label>
            <Select
              id="employeeSelect"
              value={selectedEmployeeId}
              onChange={handleEmployeeSelect}
              className="w-full"
            >
              <option value="">-- Select an employee --</option>
              {availableEmployees.map(employee => (
                <option key={employee.id} value={employee.id}>
                  {employee.name} - {employee.designation}
                </option>
              ))}
            </Select>
          </div>
          
          {availableEmployees.length === 0 && (
            <div className="text-center py-4 text-gray-500">
              <p>No available employees to add to this department.</p>
              <p className="text-sm mt-1">All employees are already assigned to departments.</p>
            </div>
          )}
          
          {selectedEmployeeId && (
            <div className="bg-blue-50 border border-blue-200 rounded-md p-3">
              <p className="text-sm text-blue-700">
                The selected employee will be added to this department and removed from their current department (if any).
              </p>
            </div>
          )}
        </div>
      </Modal>

      {/* Remove Team Lead Modal */}
      <Modal
        isOpen={isRemoveTeamLeadModalOpen}
        onClose={() => setIsRemoveTeamLeadModalOpen(false)}
        title="Remove Team Lead"
        description="Are you sure you want to remove this team lead?"
        footer={
          <>
            {canManageDepartment && (
              <Button 
                variant="outline" 
                onClick={() => setIsRemoveTeamLeadModalOpen(false)}
              >
                Cancel
              </Button>
            )}
            {canManageDepartment && (
              <Button 
                variant="destructive" 
                onClick={handleRemoveTeamLead}
              >
                Remove Team Lead
              </Button>
            )}
          </>
        }
      >
        {teamLeadToRemove && (
          <div className="text-sm text-gray-500">
            <p>
              This will remove <span className="font-semibold text-gray-700">{teamLeadToRemove.name}</span> as a team lead for this department.
            </p>
            <p className="mt-2">
              The employee will still remain a member of the department, but will no longer have team lead privileges.
            </p>
          </div>
        )}
      </Modal>

      {/* Remove Member Modal */}
      <Modal
        isOpen={isRemoveMemberModalOpen}
        onClose={() => setIsRemoveMemberModalOpen(false)}
        title="Remove Member"
        description="Are you sure you want to remove this member from this department?"
        footer={
          <>
            {canManageDepartment && (
              <Button 
                variant="outline" 
                onClick={() => setIsRemoveMemberModalOpen(false)}
              >
                Cancel
              </Button>
            )}
            {canManageDepartment && (
              <Button 
                variant="destructive" 
                onClick={handleRemoveMember}
              >
                Remove Member
              </Button>
            )}
          </>
        }
      >
        {memberToRemove && (
          <div className="text-sm text-gray-500">
            <p>
              This will remove <span className="font-semibold text-gray-700">{memberToRemove.name}</span> from this department.
            </p>
            <p className="mt-2">
              The employee will still remain in the system, but will no longer be associated with this department.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
