export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getEmployees, getDepartmentById } = require('../../lib/data');
  
  try {
    // Get user data from cookie (basic auth check)
    const cookies = context.req.cookies;
    if (!cookies.user) {
      return {
        redirect: {
          destination: '/login',
          permanent: false,
        },
      };
    }

    const user = JSON.parse(cookies.user);
    
    // If it's admin, they don't have an employee profile
    if (user.role === 'admin') {
      return {
        props: {
          isAdmin: true,
          user: user
        }
      };
    }

    // For employees, fetch their data from database
    let employee = null;
    let department = null;

    if (user.email) {
      const employees = await getEmployees();
      employee = employees.find(emp => 
        emp.email.toLowerCase() === user.email.toLowerCase()
      );

      // Check for both department_id and departmentId
      const deptId = employee?.department_id || employee?.departmentId;
      if (deptId) {
        try {
          department = await getDepartmentById(deptId);
        } catch (error) {
          // fallback below
        }
      }
      // Fallback: use department from employee object if available
      if (!department && employee?.department) {
        department = employee.department;
      }
    }

    // Serialize dates
    const serializedEmployee = employee ? {
      ...employee,
      created_at: employee.created_at ? employee.created_at.toISOString() : null,
      updated_at: employee.updated_at ? employee.updated_at.toISOString() : null
    } : null;

    const serializedDepartment = department ? {
      ...department,
      created_at: department.created_at ? department.created_at.toISOString() : null,
      updated_at: department.updated_at ? department.updated_at.toISOString() : null
    } : null;

    return {
      props: {
        user: user,
        employee: serializedEmployee,
        department: serializedDepartment,
        isAdmin: false
      }
    };
  } catch (error) {
    console.error('Error fetching profile data:', error);
    return {
      props: {
        user: null,
        employee: null,
        department: null,
        error: 'Failed to load profile data'
      }
    };
  }
}

import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  FiMail, FiPhone, FiBriefcase, 
  FiEdit, FiFileText, FiUser, FiCalendar,
  FiMapPin, FiSettings
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Avatar } from '../../components/Avatar';

export default function ProfilePage({ user, employee, department, isAdmin, error }) {
  const router = useRouter();

  if (error) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold mb-2">Error Loading Profile</h2>
        <p className="text-gray-500 mb-6">{error}</p>
        <Button onClick={() => router.push('/')}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  if (isAdmin) {
    return (
      <div className="text-center py-12">
        <div className="mx-auto flex items-center justify-center h-12 w-12 rounded-full bg-blue-100 mb-4">
          <FiUser className="h-6 w-6 text-blue-600" />
        </div>
        <h2 className="text-xl font-semibold mb-2">Administrator Account</h2>
        <p className="text-gray-500 mb-6">You are logged in as an administrator. Employee profiles are for staff members only.</p>
        <div className="space-x-3">
          <Button onClick={() => router.push('/')}>
            Return to Dashboard
          </Button>
          <Link href="/employees">
            <a>
              <Button variant="outline">
                Manage Employees
              </Button>
            </a>
          </Link>
        </div>
      </div>
    );
  }

  if (!employee) {
    return (
      <div className="text-center py-12">
        <h2 className="text-xl font-semibold mb-2">Profile not found</h2>
        <p className="text-gray-500 mb-6">We couldn&apos;t find your employee profile. Please contact your administrator.</p>
        <Button onClick={() => router.push('/')}>
          Return to Dashboard
        </Button>
      </div>
    );
  }

  const formatDate = (dateString) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };

  const getJobRoleDisplay = (role) => {
    if (!role) return 'Employee';
    return role.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase());
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">My Profile</h1>
          <p className="text-sm text-gray-500">View and manage your personal information</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Employee Profile Card */}
        <Card className="lg:col-span-1">
          <Card.Header className="text-center pb-2">
            <div className="flex justify-center mb-4">
              <Avatar 
                fallback={employee.name} 
                size="xl" 
              />
            </div>
            <Card.Title>{employee.name}</Card.Title>
            <p className="text-gray-500 mt-1">{employee.designation}</p>
            <div className="mt-2">
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                {getJobRoleDisplay(employee.job_role || employee.jobRole)}
              </span>
            </div>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4 mt-4">
              <div className="flex items-center">
                <FiMail className="text-gray-400 mr-3 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="font-medium text-sm">{employee.email}</p>
                </div>
              </div>
              
              <div className="flex items-center">
                <FiPhone className="text-gray-400 mr-3 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Phone</p>
                  <p className="font-medium">{employee.phone_number || employee.phoneNumber || 'Not provided'}</p>
                </div>
              </div>
              
              <div className="flex items-center">
                <FiBriefcase className="text-gray-400 mr-3 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Department</p>
                  <p className="font-medium">
                    {department?.name || (employee?.department_id || employee?.departmentId ? 'Loading...' : 'Not specified')}
                  </p>
                </div>
              </div>
              
              <div className="flex items-center">
                <FiCalendar className="text-gray-400 mr-3 flex-shrink-0" />
                <div>
                  <p className="text-sm text-gray-500">Joined</p>
                  <p className="font-medium">{formatDate(employee.created_at)}</p>
                </div>
              </div>
            </div>
          </Card.Content>
        </Card>

        {/* Detailed Information */}
        <Card className="lg:col-span-2">
          <Card.Header>
            <div className="flex items-center justify-between">
              <Card.Title>Personal Details</Card.Title>
              {user.role === 'admin' && (
                <Button variant="ghost" size="sm">
                  <FiEdit className="mr-2" />
                  Edit Profile
                </Button>
              )}
            </div>
          </Card.Header>
          <Card.Content>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Employee Number</h3>
                <p className="text-gray-900">{employee.employee_number || 'Not assigned'}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Full Name</h3>
                <p className="text-gray-900">{employee.name}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Designation</h3>
                <p className="text-gray-900">{employee.designation}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Job Role</h3>
                <p className="text-gray-900">{getJobRoleDisplay(employee.job_role || employee.jobRole)}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Email Address</h3>
                <p className="text-gray-900">{employee.email}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Phone Number</h3>
                <p className="text-gray-900">{employee.phone_number || employee.phoneNumber || 'Not provided'}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Department</h3>
                <p className="text-gray-900">{department ? department.name : 'Not specified'}</p>
              </div>
              
              <div>
                <h3 className="text-sm font-medium text-gray-500 mb-1">Member Since</h3>
                <p className="text-gray-900">{formatDate(employee.created_at)}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        {/* Quick Actions - only for admin */}
        {user.role === 'admin' && (
          <Card className="lg:col-span-3">
            <Card.Header>
              <Card.Title>Quick Actions</Card.Title>
              <Card.Description>Common tasks and information</Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Link href="/forms">
                  <a className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="bg-blue-100 p-3 rounded-full mr-4">
                      <FiFileText className="h-6 w-6 text-blue-600" />
                    </div>
                    <div>
                      <h3 className="font-medium">Submit Forms</h3>
                      <p className="text-sm text-gray-500">Complete assigned forms and surveys</p>
                    </div>
                  </a>
                </Link>
                <Link href="/projects">
                  <a className="flex items-center p-4 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors">
                    <div className="bg-green-100 p-3 rounded-full mr-4">
                      <FiBriefcase className="h-6 w-6 text-green-600" />
                    </div>
                    <div>
                      <h3 className="font-medium">View Projects</h3>
                      <p className="text-sm text-gray-500">See your assigned projects</p>
                    </div>
                  </a>
                </Link>
                <div className="flex items-center p-4 border border-gray-200 rounded-lg bg-gray-50">
                  <div className="bg-gray-100 p-3 rounded-full mr-4">
                    <FiSettings className="h-6 w-6 text-gray-600" />
                  </div>
                  <div>
                    <h3 className="font-medium text-gray-500">Account Settings</h3>
                    <p className="text-sm text-gray-400">Coming soon</p>
                  </div>
                </div>
              </div>
            </Card.Content>
          </Card>
        )}
      </div>
    </div>
  );
}
