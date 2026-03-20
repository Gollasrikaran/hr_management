export async function getServerSideProps() {
  // Import database functions only on server-side
  const { getForms, getEmployees, getFormSubmissions } = require('../../lib/data');

  try {
    const [forms, employees, submissions] = await Promise.all([
      getForms(),
      getEmployees(),
      getFormSubmissions()
    ]);

    // Calculate submission counts for each form
    const submissionCounts = submissions.reduce((acc, submission) => {
      acc[submission.form_id] = (acc[submission.form_id] || 0) + 1;
      return acc;
    }, {});

    // Calculate target audience counts for each form
    const formsWithStats = forms.map(form => {
      let targetCount = 0;
      
      // Count target audience based on form audience
      switch (form.audience) {
        case 'all':
          targetCount = employees.length;
          break;
        case 'employee':
          targetCount = employees.filter(emp => emp.job_role === 'employee').length;
          break;
        case 'project_manager':
          targetCount = employees.filter(emp => emp.job_role === 'project_manager').length;
          break;
        case 'team_lead':
          targetCount = employees.filter(emp => emp.job_role === 'team_lead').length;
          break;
        case 'co_founders':
          targetCount = employees.filter(emp => emp.job_role === 'co_founder').length;
          break;
        case 'employee_to_pm':
          // For employee to PM forms, target is employees (who fill forms for PMs)
          targetCount = employees.filter(emp => emp.job_role === 'employee').length;
          break;
        case 'pm_to_employee':
          // For PM to employee forms, target is project managers (who fill forms for employees)
          targetCount = employees.filter(emp => emp.job_role === 'project_manager').length;
          break;
        default:
          targetCount = 0;
      }

      return {
        ...form,
        targetCount,
        submissionCount: submissionCounts[form.id] || 0
      };
    });
    
    // Serialize dates
    const serializedForms = formsWithStats.map(form => ({
      ...form,
      created_at: form.created_at ? form.created_at.toISOString() : null,
      updated_at: form.updated_at ? form.updated_at.toISOString() : null,
      published_at: form.published_at ? form.published_at.toISOString() : null,
      start_date: form.start_date ? form.start_date.toISOString() : null
    }));

    return {
      props: {
        initialForms: serializedForms
      }
    };
  } catch (error) {
    console.error('Error fetching form reports:', error);
    return {
      props: {
        initialForms: []
      }
    };
  }
}

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiFileText, FiUsers, FiTrendingUp, FiEye, FiDownload, FiFilter, FiSearch, FiBarChart2, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Card } from '../../components/Card';
import { EmptyState } from '../../components/EmptyState';

export default function FormReports({ initialForms }) {
  const [forms, setForms] = useState(initialForms);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [audienceFilter, setAudienceFilter] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(Date.now());
  const router = useRouter();

  // Add real-time refresh functionality
  useEffect(() => {
    const refreshReports = async () => {
      try {
        const response = await fetch('/api/reports/forms');
        if (response.ok) {
          const data = await response.json();
          setForms(data.forms);
          setLastRefresh(Date.now());
        }
      } catch (error) {
        console.error('Error refreshing reports:', error);
      }
    };

    // Listen for form submission events
    const handleMessage = (event) => {
      if (event.data && event.data.type === 'FORM_SUBMITTED') {
        refreshReports();
      }
    };

    window.addEventListener('message', handleMessage);

    // Auto-refresh every 60 seconds for reports
    const interval = setInterval(refreshReports, 60000);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearInterval(interval);
    };
  }, []);

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/reports/forms');
      if (response.ok) {
        const data = await response.json();
        setForms(data.forms);
        setLastRefresh(Date.now());
        toast.success('Reports refreshed successfully');
      } else {
        toast.error('Failed to refresh reports');
      }
    } catch (error) {
      console.error('Error refreshing reports:', error);
      toast.error('Error refreshing reports');
    } finally {
      setIsRefreshing(false);
    }
  };

  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'published':
        return 'bg-green-100 text-green-800';
      case 'draft':
        return 'bg-yellow-100 text-yellow-800';
      case 'archived':
        return 'bg-gray-100 text-gray-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };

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

  const getCompletionPercentage = (submitted, target) => {
    if (target === 0) return 0;
    return Math.round((submitted / target) * 100);
  };

  const getCompletionStatusClass = (percentage) => {
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 50) return 'text-yellow-600';
    return 'text-red-600';
  };

  // Filter forms
  const filteredForms = forms.filter(form => {
    const matchesSearch = form.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
                         (form.description && form.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = !statusFilter || form.status === statusFilter;
    const matchesAudience = !audienceFilter || form.audience === audienceFilter;
    
    return matchesSearch && matchesStatus && matchesAudience;
  });

  // Calculate summary statistics
  const totalForms = forms.length;
  const publishedForms = forms.filter(f => f.status === 'published').length;
  const totalTargetUsers = forms.reduce((sum, form) => sum + form.targetCount, 0);
  const totalSubmissions = forms.reduce((sum, form) => sum + form.submissionCount, 0);

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">Form Reports</h1>
            {lastRefresh && (
              <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                Last updated: {new Date(lastRefresh).toLocaleTimeString()}
              </div>
            )}
          </div>
          <p className="text-gray-500">Track form submissions and completion rates</p>
        </div>
        <div className="flex gap-2">
          <Button 
            variant="outline"
            onClick={refreshData}
            disabled={isRefreshing}
            className="flex items-center"
          >
            <div className={`mr-2 ${isRefreshing ? 'animate-spin' : ''}`}>
              <FiRefreshCw />
            </div>
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button variant="outline">
            <FiDownload className="mr-2" />
            Export Report
          </Button>
          <Link href="/forms">
            <a>
              <Button>
                <FiFileText className="mr-2" />
                Manage Forms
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
                <FiFileText className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Total Forms</p>
                <p className="text-2xl font-bold text-gray-900">{totalForms}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-green-100 rounded-lg">
                <FiTrendingUp className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Published</p>
                <p className="text-2xl font-bold text-gray-900">{publishedForms}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-purple-100 rounded-lg">
                <FiUsers className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Target Users</p>
                <p className="text-2xl font-bold text-gray-900">{totalTargetUsers}</p>
              </div>
            </div>
          </Card.Content>
        </Card>

        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center">
              <div className="p-2 bg-orange-100 rounded-lg">
                <FiBarChart2 className="h-6 w-6 text-orange-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-500">Submissions</p>
                <p className="text-2xl font-bold text-gray-900">{totalSubmissions}</p>
              </div>
            </div>
          </Card.Content>
        </Card>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <FiSearch />
          </div>
          <Input
            type="text"
            placeholder="Search forms..."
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
            <option value="">All Statuses</option>
            <option value="draft">Draft</option>
            <option value="published">Published</option>
            <option value="archived">Archived</option>
          </Select>
        </div>

        <div className="relative">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
            <FiUsers />
          </div>
          <Select
            value={audienceFilter}
            onChange={(e) => setAudienceFilter(e.target.value)}
            className="pl-10"
          >
            <option value="">All Audiences</option>
            <option value="employee">Employee</option>
            <option value="team_lead">Team Lead</option>
            <option value="project_manager">Project Manager</option>
            <option value="employee_to_pm">Employee to PM</option>
            <option value="pm_to_employee">PM to Employees</option>
            <option value="all">All</option>
          </Select>
        </div>

        <Button 
          variant="outline" 
          onClick={() => {
            setSearchQuery('');
            setStatusFilter('');
            setAudienceFilter('');
          }}
        >
          Clear Filters
        </Button>
      </div>

      {/* Forms Table */}
      {filteredForms.length === 0 ? (
        <EmptyState 
          title="No forms found"
          description="No forms match your current filters"
          action={() => {
            setSearchQuery('');
            setStatusFilter('');
            setAudienceFilter('');
          }}
          actionText="Clear Filters"
        />
      ) : (
        <Card>
          <Card.Header>
            <Card.Title>Form Submission Reports</Card.Title>
            <Card.Description>
              View submission statistics and detailed responses for each form
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b">
                    <th className="text-left py-3 px-4 font-medium">Form</th>
                    <th className="text-left py-3 px-4 font-medium">Status</th>
                    <th className="text-left py-3 px-4 font-medium">Audience</th>
                    <th className="text-left py-3 px-4 font-medium">Target Users</th>
                    <th className="text-left py-3 px-4 font-medium">Submissions</th>
                    <th className="text-left py-3 px-4 font-medium">Completion</th>
                    <th className="text-left py-3 px-4 font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredForms.map((form) => {
                    const completionPercentage = getCompletionPercentage(form.submissionCount, form.targetCount);
                    
                    return (
                      <tr key={form.id} className="border-b hover:bg-gray-50">
                        <td className="py-3 px-4">
                          <div>
                            <p className="font-medium">{form.title}</p>
                            <p className="text-sm text-gray-500">
                              Created {new Date(form.created_at).toLocaleDateString()}
                            </p>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(form.status)}`}>
                            {form.status.charAt(0).toUpperCase() + form.status.slice(1)}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="text-sm">{getAudienceLabel(form.audience)}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium">{form.targetCount}</span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-medium">{form.submissionCount}</span>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center">
                            <div className="w-16 bg-gray-200 rounded-full h-2 mr-2">
                              <div 
                                className="bg-blue-600 h-2 rounded-full" 
                                style={{ width: `${completionPercentage}%` }}
                              />
                            </div>
                            <span className={`text-sm font-medium ${getCompletionStatusClass(completionPercentage)}`}>
                              {completionPercentage}%
                            </span>
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex space-x-2">
                            <Link href={`/reports/forms/${form.id}`}>
                              <a>
                                <Button variant="outline" size="sm">
                                  <FiEye className="mr-1" />
                                  View Details
                                </Button>
                              </a>
                            </Link>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card.Content>
        </Card>
      )}
    </div>
  );
} 