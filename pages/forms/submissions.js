export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getFormSubmissions, getForms, getEmployees } = require('../../lib/data');

  try {
    // Get user data from cookie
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
    const [allSubmissions, forms, employees] = await Promise.all([
      getFormSubmissions(),
      getForms(),
      getEmployees()
    ]);

    // Find current user's employee record
    const currentEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());

    // Filter submissions by current user (submitted by them)
    const mySubmissions = allSubmissions.filter(submission => {
      // Check both old and new field structures
      const isSubmittedByMe = 
        submission.user_email?.toLowerCase() === user.email?.toLowerCase() ||
        submission.employee_id === currentEmployee?.id ||
        submission.filled_by_email?.toLowerCase() === user.email?.toLowerCase() ||
        submission.filled_by_id === currentEmployee?.id;
      
      return isSubmittedByMe;
    });

    // Filter submissions for current user (forms filled for them)
    const submissionsForMe = allSubmissions.filter(submission => {
      // Check if the form was filled for the current user specifically
      const isForMe = 
        submission.filled_for_email?.toLowerCase() === user.email?.toLowerCase() ||
        submission.filled_for_id === currentEmployee?.id;
      
      return isForMe;
    });

    // Get all submissions for admin users
    const allSubmissionsForAdmin = user.role === 'admin' || user.role === 'co_founder' ? allSubmissions : [];

    // Serialize dates and add form details
    const serializeSubmissions = (submissions) => {
      return submissions.map(submission => {
        const form = forms.find(f => f.id === submission.form_id);
        return {
          ...submission,
          submitted_at: submission.submitted_at ? submission.submitted_at.toISOString() : null,
          created_at: submission.created_at ? submission.created_at.toISOString() : null,
          updated_at: submission.updated_at ? submission.updated_at.toISOString() : null,
          next_due_date: submission.next_due_date ? submission.next_due_date.toISOString() : null,
          form_title: form?.title || 'Unknown Form',
          form_type: form?.form_type || 'feedback'
        };
      });
    };

    return {
      props: {
        mySubmissions: serializeSubmissions(mySubmissions),
        submissionsForMe: serializeSubmissions(submissionsForMe),
        allSubmissions: serializeSubmissions(allSubmissionsForAdmin),
        user: user,
        isAdmin: user.role === 'admin' || user.role === 'co_founder'
      }
    };
  } catch (error) {
    console.error('Error fetching submissions:', error);
    return {
      props: {
        mySubmissions: [],
        submissionsForMe: [],
        allSubmissions: [],
        user: null,
        isAdmin: false
      }
    };
  }
}

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FiArrowLeft, FiFileText, FiCalendar, FiUser, FiEye, FiCheckCircle, FiClock, FiX, FiRefreshCw } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Badge } from '../../components/Badge';
import { EmptyState } from '../../components/EmptyState';

export default function MySubmissions({ mySubmissions, submissionsForMe, allSubmissions, user, isAdmin }) {
  const [activeTab, setActiveTab] = useState(isAdmin ? 'all' : 'submitted'); // Default to 'all' for admins
  const [submissions, setSubmissions] = useState({
    mySubmissions,
    submissionsForMe,
    allSubmissions
  });
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [lastRefresh, setLastRefresh] = useState(Date.now());

  // Set default tab based on admin status
  useEffect(() => {
    if (isAdmin) {
      setActiveTab('all');
    }
  }, [isAdmin]);

  // Add real-time refresh functionality
  useEffect(() => {
    const refreshData = async () => {
      try {
        setIsRefreshing(true);
        const response = await fetch('/api/forms/submissions', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json',
          },
        });

        if (response.ok) {
          const data = await response.json();
          setSubmissions({
            mySubmissions: data.mySubmissions || [],
            submissionsForMe: data.submissionsForMe || [],
            allSubmissions: data.allSubmissions || []
          });
          setLastRefresh(Date.now());
        }
      } catch (error) {
        console.error('Error refreshing submissions:', error);
      } finally {
        setIsRefreshing(false);
      }
    };

    // Listen for form submission events
    const handleMessage = (event) => {
      if (event.data && event.data.type === 'FORM_SUBMITTED') {
        refreshData();
      }
    };

    window.addEventListener('message', handleMessage);

    // Auto-refresh every 30 seconds
    const interval = setInterval(refreshData, 30000);

    return () => {
      window.removeEventListener('message', handleMessage);
      clearInterval(interval);
    };
  }, []);

  const refreshSubmissions = async () => {
    setIsRefreshing(true);
    try {
      const response = await fetch('/api/forms/submissions', {
        method: 'GET',
        headers: {
          'Content-Type': 'application/json',
        },
      });

      if (response.ok) {
        const data = await response.json();
        setSubmissions({
          mySubmissions: data.mySubmissions || [],
          submissionsForMe: data.submissionsForMe || [],
          allSubmissions: data.allSubmissions || []
        });
        setLastRefresh(Date.now());
        toast.success('Submissions refreshed successfully');
      } else {
        toast.error('Failed to refresh submissions');
      }
    } catch (error) {
      console.error('Error refreshing submissions:', error);
      toast.error('Error refreshing submissions');
    } finally {
      setIsRefreshing(false);
    }
  };

  const getStatusBadge = (status) => {
    const statusColors = {
      completed: 'bg-green-100 text-green-800',
      pending: 'bg-yellow-100 text-yellow-800',
      reviewed: 'bg-blue-100 text-blue-800'
    };
    
    return (
      <Badge className={statusColors[status] || statusColors.pending}>
        {status.charAt(0).toUpperCase() + status.slice(1)}
      </Badge>
    );
  };

  const getFormTypeBadge = (formType) => {
    const typeColors = {
      general: 'bg-gray-100 text-gray-800',
      feedback: 'bg-purple-100 text-purple-800',
      evaluation: 'bg-orange-100 text-orange-800',
      monthly_project_review: 'bg-indigo-100 text-indigo-800'
    };
    
    return (
      <Badge className={typeColors[formType] || typeColors.general}>
        {(formType || 'general').replace('_', ' ').replace(/\b\w/g, l => l.toUpperCase())}
      </Badge>
    );
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString();
  };

  const getCurrentSubmissions = () => {
    switch (activeTab) {
      case 'submitted':
        return submissions.mySubmissions;
      case 'received':
        return submissions.submissionsForMe;
      case 'all':
        return submissions.allSubmissions;
      default:
        return submissions.mySubmissions;
    }
  };

  const currentSubmissions = getCurrentSubmissions();

  return (
    <div className="max-w-6xl mx-auto space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/forms">
            <a>
              <Button variant="ghost" size="sm" className="mb-2">
                <FiArrowLeft className="mr-2" />
                Back to Forms
              </Button>
            </a>
          </Link>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold">
              {isAdmin ? 'Form Submissions Management' : 'My Form Submissions'}
            </h1>
            {lastRefresh && (
              <div className="text-xs text-gray-500 bg-gray-100 px-2 py-1 rounded">
                Last updated: {new Date(lastRefresh).toLocaleTimeString()}
              </div>
            )}
          </div>
          <p className="text-gray-500">
            {isAdmin ? 'View and manage all form submissions' : 'Track your form submissions and responses'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={refreshSubmissions}
            disabled={isRefreshing}
            className="flex items-center"
          >
            <div className={`mr-2 ${isRefreshing ? 'animate-spin' : ''}`}>
              <FiRefreshCw />
            </div>
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="border-b border-gray-200">
        <nav className="-mb-px flex space-x-8">
          {!isAdmin && (
            <>
              <button
                onClick={() => setActiveTab('submitted')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'submitted'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Forms I Submitted ({submissions.mySubmissions.length})
              </button>
              <button
                onClick={() => setActiveTab('received')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'received'
                    ? 'border-blue-500 text-blue-600'
                    : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                }`}
              >
                Forms for My Review ({submissions.submissionsForMe.length})
              </button>
            </>
          )}
          {isAdmin && (
            <button
              onClick={() => setActiveTab('all')}
              className={`py-2 px-1 border-b-2 font-medium text-sm ${
                activeTab === 'all'
                  ? 'border-blue-500 text-blue-600'
                  : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
              }`}
            >
              All Submissions ({submissions.allSubmissions.length})
            </button>
          )}
        </nav>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {!isAdmin && (
          <>
            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-blue-600">{submissions.mySubmissions.length}</div>
                <div className="text-sm text-gray-500">Forms I Submitted</div>
              </Card.Content>
            </Card>
            
            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-green-600">{submissions.submissionsForMe.length}</div>
                <div className="text-sm text-gray-500">Forms for My Review</div>
              </Card.Content>
            </Card>

            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {submissions.mySubmissions.filter(s => s.status === 'completed').length}
                </div>
                <div className="text-sm text-gray-500">Completed Submissions</div>
              </Card.Content>
            </Card>
          </>
        )}

        {isAdmin && (
          <>
            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-orange-600">{submissions.allSubmissions.length}</div>
                <div className="text-sm text-gray-500">Total Submissions</div>
              </Card.Content>
            </Card>

            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-green-600">
                  {submissions.allSubmissions.filter(s => s.status === 'completed').length}
                </div>
                <div className="text-sm text-gray-500">Completed Submissions</div>
              </Card.Content>
            </Card>

            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-blue-600">
                  {submissions.allSubmissions.filter(s => s.status === 'pending').length}
                </div>
                <div className="text-sm text-gray-500">Pending Submissions</div>
              </Card.Content>
            </Card>

            <Card>
              <Card.Content className="p-6 text-center">
                <div className="text-2xl font-bold text-purple-600">
                  {new Set(submissions.allSubmissions.map(s => s.form_id)).size}
                </div>
                <div className="text-sm text-gray-500">Unique Forms</div>
              </Card.Content>
            </Card>
          </>
        )}
      </div>

      {/* Submissions List */}
      {currentSubmissions.length === 0 ? (
        <EmptyState 
          title={
            activeTab === 'submitted' ? "No forms submitted yet" : 
            activeTab === 'received' ? "No forms to review" :
            "No form submissions found"
          }
          description={
            activeTab === 'submitted' 
              ? "You haven't submitted any forms yet. Check available forms to get started." 
              : activeTab === 'received'
              ? "There are no forms submitted for your review at this time."
              : "No form submissions have been recorded in the system yet."
          }
          action={() => window.location.href = '/forms'}
          actionText="View Available Forms"
        />
      ) : (
        <div className="space-y-4">
          {currentSubmissions.map((submission) => (
            <Card key={submission.id} className="hover:shadow-md transition-shadow">
              <Card.Content className="p-6">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-medium text-gray-900">
                        {submission.form_title}
                      </h3>
                      {getStatusBadge(submission.status)}
                      {getFormTypeBadge(submission.form_type)}
                    </div>
                    
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 text-sm text-gray-600">
                      {/* Show who filled the form */}
                      <div className="flex items-center">
                        <FiUser className="mr-2" />
                        <span>
                          Filled by: {submission.filled_by_name || submission.employee_name || 'Unknown'}
                        </span>
                      </div>
                      
                      {/* Show for whom it was filled */}
                      <div className="flex items-center">
                        <FiUser className="mr-2 text-green-500" />
                        <span>
                          For: {submission.filled_for_name || submission.employee_name || 'Unknown'}
                        </span>
                      </div>
                      
                      <div className="flex items-center">
                        <FiCalendar className="mr-2" />
                        <span>
                          Submitted: {formatDate(submission.submitted_at)}
                        </span>
                      </div>
                      
                      {submission.total_score !== null && (
                        <div className="flex items-center">
                          <FiCheckCircle className="mr-2" />
                          <span>
                            Score: {submission.total_score}/{submission.max_possible_score || 'N/A'}
                          </span>
                        </div>
                      )}
                    </div>

                    {submission.department_name && (
                      <div className="mt-2 text-sm text-gray-500">
                        Department: {submission.department_name}
                      </div>
                    )}

                    {/* Show next due date for recurring forms */}
                    {submission.next_due_date && (
                      <div className="mt-2 text-sm text-orange-600">
                        Next due: {formatDate(submission.next_due_date)}
                      </div>
                    )}
                  </div>
                  
                  <div className="flex items-center space-x-2 ml-4">
                    <Link href={`/forms/submissions/${submission.id}`}>
                      <a>
                        <Button variant="outline" size="sm">
                          <FiEye className="mr-1" />
                          View Details
                        </Button>
                      </a>
                    </Link>
                  </div>
                </div>
              </Card.Content>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
} 