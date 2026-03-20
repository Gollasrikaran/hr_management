export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getDepartments, 
    getEmployees 
  } = require('../../lib/data');

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    const [departments, employees] = await Promise.all([
      getDepartments(),
      getEmployees()
    ]);

    // Filter departments based on user role
    let filteredDepartments = departments;
    let userDepartment = null;
    
    if (user && user.role === 'team_lead') {
      // Team leads only see their own department
      const teamLeadEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
      if (teamLeadEmployee) {
        userDepartment = departments.find(dept => dept.id === teamLeadEmployee.department_id);
        filteredDepartments = userDepartment ? [userDepartment] : [];
      }
    }

    // Calculate member counts and pass through dates
    const enhancedDepartments = Array.isArray(filteredDepartments) ? filteredDepartments.map(dept => {
      const memberCount = employees.filter(emp => emp.department_id === dept.id || emp.departmentId === dept.id).length;
      const departmentMembers = employees.filter(emp => emp.department_id === dept.id || emp.departmentId === dept.id);
      
      return {
        ...dept,
        memberCount,
        members: departmentMembers.map(emp => ({
          ...emp,
          created_at: emp.created_at instanceof Date ? emp.created_at.toISOString() : (emp.created_at || null),
          updated_at: emp.updated_at instanceof Date ? emp.updated_at.toISOString() : (emp.updated_at || null),
        })),
        created_at: dept.created_at instanceof Date ? dept.created_at.toISOString() : (dept.created_at || null),
        updated_at: dept.updated_at instanceof Date ? dept.updated_at.toISOString() : (dept.updated_at || null)
      };
    }) : [];

    return {
      props: {
        initialDepartments: enhancedDepartments,
        user: user,
        userDepartment: userDepartment ? {
          ...userDepartment,
          created_at: userDepartment.created_at instanceof Date ? userDepartment.created_at.toISOString() : (userDepartment.created_at || null),
          updated_at: userDepartment.updated_at instanceof Date ? userDepartment.updated_at.toISOString() : (userDepartment.updated_at || null)
        } : null
      }
    };
  } catch (error) {
    console.error('Error fetching departments data:', error);
    return {
      props: {
        initialDepartments: [],
        user: null,
        userDepartment: null
      }
    };
  }
}

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiLayers, FiFolderPlus, FiPlus, FiSearch, FiFilter, FiX, FiEdit, FiTrash2, FiEye, FiUsers, FiFileText } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';
import { Modal } from '../../components/Modal';
import { isAdmin } from '../../lib/auth';

export default function Departments({ initialDepartments, user, userDepartment }) {
  const [departments, setDepartments] = useState(initialDepartments);
  const [searchQuery, setSearchQuery] = useState('');
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [departmentToDelete, setDepartmentToDelete] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedMember, setSelectedMember] = useState(null);
  const [isAdminUser, setIsAdminUser] = useState(false);

  useEffect(() => {
    setIsAdminUser(isAdmin());
  }, []);

  const refreshDepartments = async () => {
    try {
      setIsLoading(true);
      const response = await fetch('/api/departments');
      if (response.ok) {
        const deptData = await response.json();
        setDepartments(deptData);
      }
    } catch (error) {
      console.error('Failed to refresh departments:', error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSearchChange = (e) => {
    setSearchQuery(e.target.value);
  };

  const handleDeleteClick = (department) => {
    setDepartmentToDelete(department);
    setIsDeleteModalOpen(true);
  };

  const handleEditClick = (department) => {
    // Navigate to edit page
    window.location.href = `/departments/${department.id}/edit`;
  };

  const confirmDelete = async () => {
    if (!departmentToDelete) return;
    
    setIsLoading(true);
    try {
      const response = await fetch(`/api/departments/${departmentToDelete.id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success(`${departmentToDelete.name} has been deleted`);
        await refreshDepartments();
      } else {
        toast.error('Failed to delete department');
      }
    } catch (error) {
      toast.error('An error occurred while deleting');
      console.error(error);
    } finally {
      setIsLoading(false);
      setIsDeleteModalOpen(false);
      setDepartmentToDelete(null);
    }
  };

  // Filter departments based on search
  const filteredDepartments = departments.filter(dept =>
    dept.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Team Lead specific view
  if (user && user.role === 'team_lead' && userDepartment) {
    const departmentMembers = userDepartment.members || [];
    const filteredMembers = departmentMembers.filter(member =>
      member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      member.email.toLowerCase().includes(searchQuery.toLowerCase())
    );

    return (
      <div className="space-y-6 fade-in">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Department Management</h1>
            <p className="text-gray-500">{userDepartment.name} • {departmentMembers.length} team members</p>
          </div>
          <div className="flex space-x-2">
            <Link href="/forms/new">
              <a>
                <Button className="flex items-center">
                  <FiPlus className="mr-2" />
                  Create Form
                </Button>
              </a>
            </Link>
            <Link href="/reports">
              <a>
                <Button variant="outline" className="flex items-center">
                  <FiFileText className="mr-2" />
                  Team Reports
                </Button>
              </a>
            </Link>
          </div>
        </div>

        {/* Department Overview */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card>
            <Card.Header>
              <Card.Title>Department Info</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="space-y-2">
                <div>
                  <p className="text-sm text-gray-500">Name</p>
                  <p className="font-medium">{userDepartment.name}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Department ID</p>
                  <p className="text-xs text-gray-600">{userDepartment.id}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Created</p>
                  <p className="text-xs text-gray-600">{new Date(userDepartment.created_at).toLocaleDateString()}</p>
                </div>
              </div>
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Team Stats</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Total Members</span>
                  <span className="font-semibold">{departmentMembers.length}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Active Projects</span>
                  <span className="font-semibold">{Math.floor(Math.random() * 5) + 2}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Pending Reviews</span>
                  <span className="font-semibold text-orange-600">{Math.floor(Math.random() * 8) + 1}</span>
                </div>
              </div>
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Performance</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Avg Score</span>
                  <span className="font-semibold text-green-600">{(Math.random() * 20 + 75).toFixed(1)}%</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">Completed Forms</span>
                  <span className="font-semibold">{Math.floor(Math.random() * 15) + 10}</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-gray-500">This Month</span>
                  <span className="font-semibold">{Math.floor(Math.random() * 8) + 3}</span>
                </div>
              </div>
            </Card.Content>
          </Card>

          <Card>
            <Card.Header>
              <Card.Title>Quick Actions</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="space-y-2">
                <Link href="/analytics">
                  <a>
                    <Button size="sm" variant="outline" className="w-full">
                      View Analytics
                    </Button>
                  </a>
                </Link>
                <Link href="/projects">
                  <a>
                    <Button size="sm" variant="outline" className="w-full">
                      Manage Projects
                    </Button>
                  </a>
                </Link>
              </div>
            </Card.Content>
          </Card>
        </div>

        {/* Search */}
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <FiSearch />
          </div>
          <Input
            type="text"
            placeholder="Search team members..."
            value={searchQuery}
            onChange={handleSearchChange}
            className="pl-10"
          />
        </div>

        {/* Team Members */}
        <Card>
          <Card.Header>
            <Card.Title>Team Members</Card.Title>
            <Card.Description>
              Manage and monitor your department team
            </Card.Description>
          </Card.Header>
          <Card.Content>
            {filteredMembers.length === 0 ? (
              <div className="text-center py-8">
                <FiUsers className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                <h3 className="text-lg font-medium text-gray-900 mb-2">No team members found</h3>
                <p className="text-gray-500">
                  {searchQuery ? 'Try a different search term' : 'No members assigned to this department yet'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredMembers.map((member) => (
                  <div key={member.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <h4 className="font-medium text-gray-900">{member.name}</h4>
                        <p className="text-sm text-gray-500">{member.designation}</p>
                        <p className="text-xs text-gray-400">{member.email}</p>
                        <p className="text-xs text-gray-400 mt-1">
                          Role: {member.job_role?.replace('_', ' ')}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex space-x-2">
                      <Link href={`/employees/${member.id}`}>
                        <a>
                          <Button size="sm" variant="outline" className="flex-1">
                            <FiEye className="mr-1" />
                            View
                          </Button>
                        </a>
                      </Link>
                      <Link href={`/reports?employee=${member.id}`}>
                        <a>
                          <Button size="sm" variant="outline" className="flex-1">
                            <FiFileText className="mr-1" />
                            Reports
                          </Button>
                        </a>
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card.Content>
        </Card>
      </div>
    );
  }

  // Admin view (existing code)
  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <h1 className="text-2xl font-bold">Departments</h1>
        {isAdminUser && (
          <Link href="/departments/new">
            <a>
              <Button className="w-full sm:w-auto flex items-center justify-center">
                <FiFolderPlus className="mr-2" />
                Add Department
              </Button>
            </a>
          </Link>
        )}
      </div>

      {/* Search */}
      <div className="relative">
        <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
          <FiSearch />
        </div>
        <Input
          type="text"
          placeholder="Search departments..."
          value={searchQuery}
          onChange={handleSearchChange}
          className="pl-10"
        />
      </div>

      {/* Department Grid */}
      {isLoading ? (
        <div className="flex justify-center items-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
        </div>
      ) : departments.length === 0 ? (
        <EmptyState 
          title="No departments yet"
          description="Get started by creating your first department"
          action={() => window.location.href = '/departments/new'}
        />
      ) : filteredDepartments.length === 0 ? (
        <EmptyState 
          title="No matching departments"
          description="Try a different search term"
          action={() => setSearchQuery('')}
          actionText="Clear Search"
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredDepartments.map((dept) => (
            <Card
              key={dept.id}
              className="transition-all duration-300 hover:shadow-md hover:border-primary-200"
            >
              <Card.Header>
                <div className="flex justify-between items-center">
                  <Card.Title>{dept.name}</Card.Title>
                  <div className="flex items-center text-sm text-gray-500">
                    <FiUsers className="mr-1" />
                    <span>{dept.memberCount} members</span>
                  </div>
                </div>
              </Card.Header>
              <Card.Content>
                <div className="space-y-2">
                  {dept.team_lead && (
                    <div>
                      <p className="text-sm text-gray-500">Team Lead</p>
                      <p className="font-medium">{dept.team_lead.name}</p>
                    </div>
                  )}
                  {dept.description && (
                    <div>
                      <p className="text-sm text-gray-500">Description</p>
                      <p className="text-sm text-gray-700">{dept.description}</p>
                    </div>
                  )}
                </div>
              </Card.Content>
              <Card.Footer>
                <div className="flex justify-end space-x-2">
                  <Link href={`/departments/${dept.id}`}>
                    <a>
                      <Button variant="outline" size="sm">
                        <FiEye className="mr-1" />
                        View
                      </Button>
                    </a>
                  </Link>
                  {isAdminUser && (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleEditClick(dept)}
                      >
                        <FiEdit className="mr-1" />
                        Edit
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDeleteClick(dept)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                      >
                        <FiTrash2 className="mr-1" />
                        Delete
                      </Button>
                    </>
                  )}
                </div>
              </Card.Footer>
            </Card>
          ))}
        </div>
      )}

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Department"
        description="Are you sure you want to delete this department? This action cannot be undone."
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
        {departmentToDelete && (
          <div className="text-sm text-gray-500">
            <p>
              This will permanently delete the department 
              <span className="font-semibold text-gray-700"> {departmentToDelete.name} </span>
              and remove all member associations.
            </p>
            <p className="mt-2">
              The employees will not be deleted, but they will no longer be associated with this department.
            </p>
          </div>
        )}
      </Modal>
    </div>
  );
}
