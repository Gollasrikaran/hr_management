export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getEmployeeById } = require('../../../lib/data');
  
  // Define date fields directly since require() may not work properly with ES6 exports
  const EMPLOYEE_DATE_FIELDS = ['created_at', 'updated_at', 'joining_date'];
  const { id } = context.params;

  try {
    // Fetch employee data
    let employeeData = null;
    try {
      employeeData = await getEmployeeById(id);
    } catch (fetchError) {
      console.error('Error fetching employee data:', fetchError);
      return {
        notFound: true
      };
    }
    
    // Check if employee exists
    if (!employeeData || employeeData === null) {
      console.log('Employee not found for ID:', id);
      return {
        notFound: true
      };
    }
    
    // Serialize employee data safely
    let serializedEmployee = null;
    try {
      // Custom serialization function for server-side
      const safeSerializeDate = (date) => {
        if (date instanceof Date) {
          return date.toISOString();
        }
        if (date === undefined || date === null) {
          return null;
        }
        return date;
      };

      serializedEmployee = { ...employeeData };
      EMPLOYEE_DATE_FIELDS.forEach(field => {
        if (field in serializedEmployee) {
          serializedEmployee[field] = safeSerializeDate(serializedEmployee[field]);
        }
      });
      
      // Ensure required fields are present
      if (!serializedEmployee || !serializedEmployee.id) {
        throw new Error('Invalid employee data structure');
      }
      
      // Ensure departments is always an array
      serializedEmployee.departments = Array.isArray(employeeData.departments) ? employeeData.departments : [];
      
      // Keep backward compatibility
      serializedEmployee.department = employeeData.department || null;
      
      // Ensure joining_date is properly formatted
      if (serializedEmployee.joining_date) {
        // Make sure it's a valid date string
        const joiningDate = new Date(serializedEmployee.joining_date);
        if (isNaN(joiningDate.getTime())) {
          console.warn('Invalid joining date for employee:', serializedEmployee.joining_date);
          serializedEmployee.joining_date = null;
        }
      }
      
    } catch (serializeError) {
      console.error('Error serializing employee data:', serializeError);
      return {
        notFound: true
      };
    }

    // Employee data serialized and ready for client

    return {
      props: {
        employee: serializedEmployee
      }
    };
  } catch (error) {
    console.error('Error in getServerSideProps:', error);
    return {
      notFound: true
    };
  }
}

import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { 
  FiArrowLeft, FiMail, FiPhone, FiBriefcase, 
  FiEdit, FiTrash2, FiCheck, FiX, FiUser, FiClock
} from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Avatar } from '../../../components/Avatar';
import { Modal } from '../../../components/Modal';

export default function EmployeeDetails({ employee: initialEmployee }) {
  const [employee, setEmployee] = useState(initialEmployee);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const router = useRouter();
  const { id } = router.query;

  // Safety check for employee data
  if (!initialEmployee) {
    return (
      <div className="max-w-2xl mx-auto p-8 text-center">
        <h1 className="text-2xl font-bold text-gray-900 mb-4">Employee Not Found</h1>
        <p className="text-gray-600">The employee you&apos;re looking for could not be found.</p>
      </div>
    );
  }

  // No debug logging needed in production

  const handleDelete = async () => {
    setIsDeleting(true);
    
    try {
      const response = await fetch(`/api/employees/${id}`, {
        method: 'DELETE'
      });
      
      if (response.ok) {
        toast.success(`Employee "${employee.name}" has been deleted`);
        router.push('/employees');
      } else {
        throw new Error('Failed to delete employee');
      }
    } catch (error) {
      console.error('Failed to delete employee:', error);
      toast.error('Failed to delete employee');
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  const formatDate = (dateString) => {
    // Handle various date formats and edge cases
    if (!dateString || dateString === 'null' || dateString === '' || dateString === null || dateString === undefined) {
      return 'Not specified';
    }
    
    try {
      // Handle both ISO strings and date objects
      let date;
      if (typeof dateString === 'string') {
        date = new Date(dateString);
      } else if (dateString instanceof Date) {
        date = dateString;
      } else {
        return 'Not specified';
      }
      
      if (isNaN(date.getTime())) {
        return 'Not specified';
      }
      
      // Format to a readable date
      return date.toLocaleDateString('en-US', {
        year: 'numeric',
        month: 'long',
        day: 'numeric'
      });
    } catch (error) {
      console.error('Error formatting date:', error);
      return 'Not specified';
    }
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/employees')}
            className="mb-2"
          >
            <FiArrowLeft className="mr-2" />
            Back to Employees
          </Button>
          <h1 className="text-2xl font-bold">{employee.name}</h1>
        </div>
        <div className="flex space-x-2">
          <Link href={`/employees/${id}/edit`}>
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
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Employee Profile */}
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
          </Card.Header>
          <Card.Content>
            <div className="space-y-4 mt-4">
              <div className="flex items-center">
                <FiMail className="text-gray-400 mr-3" />
                <div>
                  <p className="text-sm text-gray-500">Email</p>
                  <p className="font-medium">{employee.email}</p>
                </div>
              </div>
              <div className="flex items-center">
                <FiPhone className="text-gray-400 mr-3" />
                <div>
                  <p className="text-sm text-gray-500">Phone</p>
                  <p className="font-medium">{employee.phoneNumber || employee.phone_number || 'Not provided'}</p>
                </div>
              </div>
              <div className="flex items-center">
                <FiUser className="text-gray-400 mr-3" />
                <div>
                  <p className="text-sm text-gray-500">Job Role</p>
                  <p className="font-medium capitalize">{employee.jobRole || employee.job_role || 'Employee'}</p>
                </div>
              </div>
              <div className="flex items-center">
                <FiBriefcase className="text-gray-400 mr-3" />
                <div>
                  <p className="text-sm text-gray-500">Departments</p>
                  {employee.departments && Array.isArray(employee.departments) && employee.departments.length > 0 ? (
                    <div className="flex flex-wrap gap-1 mt-1">
                      {employee.departments.map((dept, index) => (
                        <Link key={dept.id || index} href={`/departments/${dept.id}`}>
                          <a className="inline-block px-2 py-1 bg-blue-100 text-blue-800 text-xs rounded-full hover:bg-blue-200 transition-colors">
                            {dept.name || 'Unknown Department'}
                          </a>
                        </Link>
                      ))}
                    </div>
                  ) : (
                    <p className="text-gray-500">No departments assigned</p>
                  )}
                </div>
              </div>
            </div>
          </Card.Content>
        </Card>

        {/* Employee Details */}
        <Card className="lg:col-span-2">
          <Card.Header>
            <Card.Title>Employee Information</Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-500 mb-1">Employee Number</p>
                  <p className="font-mono text-sm bg-gray-100 p-2 rounded">
                    {employee.employee_number || 'Not assigned'}
                  </p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">Position</p>
                  <p className="font-medium">{employee.designation}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500 mb-1">Job Role</p>
                  <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-primary-100 text-primary-800 capitalize">
                    {employee.jobRole || employee.job_role || 'Employee'}
                  </span>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center">
                  <FiClock className="text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm text-gray-500">Joining Date</p>
                    <p className="font-medium">
                      {formatDate(employee.joining_date)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center">
                  <FiEdit className="text-gray-400 mr-3" />
                  <div>
                    <p className="text-sm text-gray-500">Last Updated</p>
                    <p className="font-medium">{formatDate(employee.updated_at)}</p>
                  </div>
                </div>
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={isDeleteModalOpen}
        onClose={() => setIsDeleteModalOpen(false)}
        title="Delete Employee"
        description="Are you sure you want to delete this employee? This action cannot be undone."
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
              {isDeleting ? 'Deleting...' : 'Delete Employee'}
            </Button>
          </>
        }
      >
        <div className="text-sm text-gray-500">
          <p>
            This will permanently delete the employee 
            <span className="font-semibold text-gray-700"> {employee.name} </span>
            from the system.
          </p>
          {employee.department && employee.department.teamLeadId === employee.id && (
            <div className="bg-yellow-50 p-3 rounded mt-3 text-yellow-800 flex items-start">
              <FiCheck className="h-5 w-5 mr-2 mt-0.5 flex-shrink-0" />
              <p>
                This employee is currently the Team Lead for {employee.department.name || 'a department'}.
                Deleting them will remove their team lead status.
              </p>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}