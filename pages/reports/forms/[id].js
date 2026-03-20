export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getFormById, getEmployees, getFormSubmissions } = require('../../../lib/data');
  const { id } = context.params;

  try {
    const [form, employees, submissions] = await Promise.all([
      getFormById(id),
      getEmployees(),
      getFormSubmissions() // We'll filter by form_id in the component
    ]);
    
    if (!form) {
      return {
        notFound: true
      };
    }

    // Calculate target audience
    let targetEmployees = [];
    switch (form.audience) {
      case 'all':
        targetEmployees = employees;
        break;
      case 'employee':
        targetEmployees = employees.filter(emp => emp.job_role === 'employee');
        break;
      case 'project_manager':
        targetEmployees = employees.filter(emp => emp.job_role === 'project_manager');
        break;
      case 'team_lead':
        targetEmployees = employees.filter(emp => emp.job_role === 'team_lead');
        break;
      case 'co_founders':
        targetEmployees = employees.filter(emp => emp.job_role === 'co_founder');
        break;
      case 'employee_to_pm':
        // For employee to PM forms, target is project managers
        targetEmployees = employees.filter(emp => emp.job_role === 'project_manager');
        break;
      case 'pm_to_employee':
        // For PM to employee forms, target is employees
        targetEmployees = employees.filter(emp => emp.job_role === 'employee');
        break;
      default:
        targetEmployees = [];
    }

    // Filter submissions for this form
    const formSubmissions = submissions.filter(sub => sub.form_id === id);

    // Create employee status list
    const employeeStatuses = targetEmployees.map(emp => {
      const submission = formSubmissions.find(sub => sub.employee_id === emp.id);
      return {
        ...emp,
        hasSubmitted: !!submission,
        submission: submission || null,
        submittedAt: submission ? submission.submitted_at : null
      };
    });
    
    // Serialize dates
    const serializedForm = {
      ...form,
      created_at: form.created_at ? form.created_at.toISOString() : null,
      updated_at: form.updated_at ? form.updated_at.toISOString() : null,
      published_at: form.published_at ? form.published_at.toISOString() : null,
      start_date: form.start_date ? form.start_date.toISOString() : null
    };

    const serializedEmployeeStatuses = employeeStatuses.map(emp => ({
      ...emp,
      created_at: emp.created_at ? emp.created_at.toISOString() : null,
      updated_at: emp.updated_at ? emp.updated_at.toISOString() : null,
      submittedAt: emp.submittedAt ? emp.submittedAt.toISOString() : null,
      submission: emp.submission ? {
        ...emp.submission,
        submitted_at: emp.submission.submitted_at ? emp.submission.submitted_at.toISOString() : null,
        created_at: emp.submission.created_at ? emp.submission.created_at.toISOString() : null,
        updated_at: emp.submission.updated_at ? emp.submission.updated_at.toISOString() : null
      } : null
    }));

    const serializedSubmissions = formSubmissions.map(sub => ({
      ...sub,
      submitted_at: sub.submitted_at ? sub.submitted_at.toISOString() : null,
      created_at: sub.created_at ? sub.created_at.toISOString() : null,
      updated_at: sub.updated_at ? sub.updated_at.toISOString() : null
    }));

    return {
      props: {
        form: serializedForm,
        employeeStatuses: serializedEmployeeStatuses,
        submissions: serializedSubmissions,
        targetCount: targetEmployees.length,
        submissionCount: formSubmissions.length
      }
    };
  } catch (error) {
    console.error('Error fetching form report:', error);
    return {
      notFound: true
    };
  }
}

import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiArrowLeft, FiUsers, FiCheck, FiX, FiFileText, FiCalendar, FiDownload, FiFilter, FiSearch, FiEye } from 'react-icons/fi';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { Select } from '../../../components/Select';
import { Card } from '../../../components/Card';
import { Avatar } from '../../../components/Avatar';
import { EmptyState } from '../../../components/EmptyState';
import { Modal } from '../../../components/Modal';

export default function FormReportDetails({ form, employeeStatuses, submissions, targetCount, submissionCount }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedSubmission, setSelectedSubmission] = useState(null);
  const [isResponseModalOpen, setIsResponseModalOpen] = useState(false);
  const router = useRouter();

  const getAudienceLabel = (audience) => {
    switch (audience) {
      case 'employee':
        return 'Employee';
      case 'team_lead':
        return 'Team Lead';
      case 'project_manager':
        return 'Project Manager';
      case 'co_founders':
        return 'Co-founders';
      case 'employee_to_pm':
        return 'Employee to PM';
      case 'pm_to_employee':
        return 'PM to Employees';
      case 'all':
        return 'All';
      default:
        return audience;
    }
  };

  const getCompletionPercentage = () => {
    if (targetCount === 0) return 0;
    return Math.round((submissionCount / targetCount) * 100);
  };

  const viewResponse = (employee) => {
    if (employee.submission) {
      setSelectedSubmission({
        employee,
        submission: employee.submission
      });
      setIsResponseModalOpen(true);
    }
  };

  // Filter employees
  const filteredEmployees = employeeStatuses.filter(emp => {
    const matchesSearch = emp.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         emp.email.toLowerCase().includes(searchQuery.toLowerCase());
    
    let matchesStatus = true;
    if (statusFilter === 'submitted') {
      matchesStatus = emp.hasSubmitted;
    } else if (statusFilter === 'pending') {
      matchesStatus = !emp.hasSubmitted;
    }
    
    return matchesSearch && matchesStatus;
  });

  const submittedEmployees = employeeStatuses.filter(emp => emp.hasSubmitted);
  const pendingEmployees = employeeStatuses.filter(emp => !emp.hasSubmitted);

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/reports/forms')}
            className="mb-2"
          >
            <FiArrowLeft className="mr-2" />
            Back to Form Reports
          </Button>
          <h1 className="text-2xl font-bold">{form.title}</h1>
          <p className="text-gray-500">Detailed submission report</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline">
            <FiDownload className="mr-2" />
            Export Responses
          </Button>
          <Link href={`/forms/${form.id}`}>
            <a>
              <Button variant="outline">
                <FiFileText className="mr-2" />
                View Form
              </Button>
            </a>
          </Link>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-blue-100 rounded-lg">
                <FiUsers className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Target Audience</p>
                <p className="text-2xl font-bold text-gray-900">{targetCount}</p>
                <p className="text-xs text-gray-500">{getAudienceLabel(form.audience)}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <FiCheck className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Submitted</p>
                <p className="text-2xl font-bold text-gray-900">{submissionCount}</p>
                <p className="text-xs text-gray-500">{submittedEmployees.length} employees</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <FiX className="h-6 w-6 text-yellow-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Pending</p>
                <p className="text-2xl font-bold text-gray-900">{targetCount - submissionCount}</p>
                <p className="text-xs text-gray-500">{pendingEmployees.length} employees</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <FiFileText className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Completion Rate</p>
                <p className="text-2xl font-bold text-gray-900">{getCompletionPercentage()}%</p>
                <div className="w-full bg-gray-200 rounded-full h-1.5 mt-2">
                  <div 
                    className="bg-purple-600 h-1.5 rounded-full" 
                    style={{ width: `${getCompletionPercentage()}%` }}
                  />
                </div>
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Form Info */}
      <Card>
        <Card.Header>
          <Card.Title>Form Information</Card.Title>
        </Card.Header>
        <Card.Content>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div>
              <p className="text-sm text-gray-500">Created</p>
              <p className="font-medium">{new Date(form.created_at).toLocaleDateString()}</p>
            </div>
            <div>
              <p className="text-sm text-gray-500">Status</p>
              <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${
                form.status === 'published' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
              }`}>
                {form.status.charAt(0).toUpperCase() + form.status.slice(1)}
              </span>
            </div>
            <div>
              <p className="text-sm text-gray-500">Questions</p>
              <p className="font-medium">{form.questions?.length || 0} questions</p>
            </div>
          </div>
          {form.description && (
            <div className="mt-4">
              <p className="text-sm text-gray-500">Description</p>
              <p className="mt-1">{form.description}</p>
            </div>
          )}
        </Card.Content>
      </Card>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <FiSearch />
          </div>
          <Input
            type="text"
            placeholder="Search employees..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="pl-10"
          />
        </div>
        
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <FiFilter />
          </div>
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="pl-10"
          >
            <option value="">All Status</option>
            <option value="submitted">Submitted</option>
            <option value="pending">Pending</option>
          </Select>
        </div>

        <Button 
          variant="outline" 
          onClick={() => {
            setSearchQuery('');
            setStatusFilter('');
          }}
        >
          Clear Filters
        </Button>
      </div>

      {/* Employee Status List */}
      <Card>
        <Card.Header>
          <Card.Title>Employee Submission Status</Card.Title>
          <Card.Description>
            Track which employees have submitted the form and view their responses
          </Card.Description>
        </Card.Header>
        <Card.Content>
          {filteredEmployees.length === 0 ? (
            <EmptyState 
              title="No employees found"
              description="No employees match your current filters"
              action={() => {
                setSearchQuery('');
                setStatusFilter('');
              }}
              actionText="Clear Filters"
            />
          ) : (
            <div className="space-y-4">
              {filteredEmployees.map((employee) => (
                <div key={employee.id} className="flex items-center justify-between p-4 border rounded-lg hover:bg-gray-50">
                  <div className="flex items-center">
                    <Avatar 
                      fallback={employee.name} 
                      size="md" 
                      className="mr-4"
                    />
                    <div>
                      <h4 className="font-medium">{employee.name}</h4>
                      <p className="text-sm text-gray-500">{employee.email}</p>
                      <p className="text-xs text-gray-400">{employee.designation}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-4">
                    {employee.hasSubmitted ? (
                      <>
                        <div className="text-right">
                          <div className="flex items-center text-green-600 mb-1">
                            <FiCheck className="mr-1 h-4 w-4" />
                            <span className="text-sm font-medium">Submitted</span>
                          </div>
                          <p className="text-xs text-gray-500">
                            {new Date(employee.submittedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <Button 
                          variant="outline" 
                          size="sm"
                          onClick={() => viewResponse(employee)}
                        >
                          <FiEye className="mr-1" />
                          View Response
                        </Button>
                      </>
                    ) : (
                      <div className="text-right">
                        <div className="flex items-center text-yellow-600 mb-1">
                          <FiX className="mr-1 h-4 w-4" />
                          <span className="text-sm font-medium">Pending</span>
                        </div>
                        <p className="text-xs text-gray-500">Not submitted</p>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card.Content>
      </Card>

      {/* Response Modal */}
      <Modal
        isOpen={isResponseModalOpen}
        onClose={() => setIsResponseModalOpen(false)}
        title={`Response from ${selectedSubmission?.employee?.name}`}
        size="3xl"
        footer={
          <Button onClick={() => setIsResponseModalOpen(false)}>
            Close
          </Button>
        }
      >
        {selectedSubmission && (
          <div className="space-y-6">
            <div className="bg-gray-50 p-4 rounded-lg">
              <div className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <p className="text-gray-500">Employee</p>
                  <p className="font-medium">{selectedSubmission.employee.name}</p>
                </div>
                <div>
                  <p className="text-gray-500">Submitted On</p>
                  <p className="font-medium">
                    {new Date(selectedSubmission.submission.submitted_at).toLocaleDateString()}
                  </p>
                </div>
                <div>
                  <p className="text-gray-500">Email</p>
                  <p className="font-medium">{selectedSubmission.employee.email}</p>
                </div>
                <div>
                  <p className="text-gray-500">Status</p>
                  <span className="inline-flex items-center px-2 py-1 rounded-full text-xs font-medium bg-green-100 text-green-800">
                    {selectedSubmission.submission.status}
                  </span>
                </div>
              </div>
            </div>
            
            <div>
              <h4 className="font-medium mb-4">Form Responses</h4>
              <div className="bg-yellow-50 border border-yellow-200 rounded-md p-4">
                <p className="text-yellow-700 text-sm">
                  <FiFileText className="inline mr-2" />
                  Response details will be displayed here once the submission system is fully implemented.
                  For now, you can see that {selectedSubmission.employee.name} has submitted the form.
                </p>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
} 