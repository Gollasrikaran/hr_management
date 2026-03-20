export async function getServerSideProps(context) {
  const { id } = context.params;
  
  // Import database functions only on server-side
  const { getFormSubmissionById, getFormById, getEmployees } = require('../../../lib/data');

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
    
    const [submission, employees] = await Promise.all([
      getFormSubmissionById(id),
      getEmployees()
    ]);
    
    if (!submission) {
      return {
        notFound: true,
      };
    }

    // Get the form details
    const form = await getFormById(submission.form_id);
    
    // Check if user has permission to view this submission
    const currentEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
    
    let hasPermission = false;
    
    // Admins can see all submissions
    if (user.role === 'admin' || user.role === 'co_founder') {
      hasPermission = true;
    } else {
      // Check if user is involved in this submission
      const isSubmitter = 
        submission.user_email?.toLowerCase() === user.email?.toLowerCase() ||
        submission.filled_by_email?.toLowerCase() === user.email?.toLowerCase() ||
        submission.filled_by_id === currentEmployee?.id;
      
      const isTarget = 
        submission.filled_for_email?.toLowerCase() === user.email?.toLowerCase() ||
        submission.filled_for_id === currentEmployee?.id;
      
      hasPermission = isSubmitter || isTarget;
    }

    if (!hasPermission) {
      return {
        redirect: {
          destination: '/forms/submissions',
          permanent: false,
        },
      };
    }

    // Serialize dates
    const serializedSubmission = {
      ...submission,
      submitted_at: submission.submitted_at ? submission.submitted_at.toISOString() : null,
      created_at: submission.created_at ? submission.created_at.toISOString() : null,
      updated_at: submission.updated_at ? submission.updated_at.toISOString() : null,
      next_due_date: submission.next_due_date ? submission.next_due_date.toISOString() : null,
    };

    const serializedForm = form ? {
      ...form,
      created_at: form.created_at ? form.created_at.toISOString() : null,
      updated_at: form.updated_at ? form.updated_at.toISOString() : null,
      published_at: form.published_at ? form.published_at.toISOString() : null,
      start_date: form.start_date ? form.start_date.toISOString() : null,
    } : null;

    return {
      props: {
        submission: serializedSubmission,
        form: serializedForm,
        user: user,
        isAdmin: user.role === 'admin' || user.role === 'co_founder'
      }
    };
  } catch (error) {
    console.error('Error fetching submission details:', error);
    return {
      notFound: true,
    };
  }
}

import { useState } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiArrowLeft, FiUser, FiCalendar, FiFileText, FiCheckCircle, FiClock, FiEye, FiEdit, FiDownload } from 'react-icons/fi';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Badge } from '../../../components/Badge';
import { toast } from 'react-toastify';
import { Modal } from '../../../components/Modal';
import { EmptyState } from '../../../components/EmptyState';
import { StarRating } from '../../../components/StarRating';

export default function SubmissionDetails({ submission, form, user, isAdmin }) {
  const router = useRouter();
  const [insight, setInsight] = useState(null);
  const [isLoadingInsight, setIsLoadingInsight] = useState(false);
  const [isInsightModalOpen, setIsInsightModalOpen] = useState(false);

  const isReceiver = 
    user.email?.toLowerCase() === submission.filled_for_email?.toLowerCase() ||
    user.id === submission.filled_for_id;

  const handleGenerateInsight = async () => {
    setIsLoadingInsight(true);
    try {
      const response = await fetch(`/api/forms/submissions/${submission.id}/insight`);
      const data = await response.json();
      if (response.ok) {
        setInsight(data.insight);
        setIsInsightModalOpen(true);
        toast.success(data.cached ? 'Insight loaded from cache!' : 'Insight generated successfully!');
      } else {
        toast.error(data.message || 'Failed to generate insight.');
      }
    } catch (error) {
      console.error('Error generating insight:', error);
      toast.error('An unexpected error occurred.');
    } finally {
      setIsLoadingInsight(false);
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
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const renderAnswerValue = (answer, question) => {
    if (Array.isArray(answer)) {
      return answer.join(', ');
    }
    
    if (typeof answer === 'object') {
      return JSON.stringify(answer, null, 2);
    }
    
    return answer?.toString() || 'No answer provided';
  };

  const parsedAnswers = submission.answers ? 
    (typeof submission.answers === 'string' ? JSON.parse(submission.answers) : submission.answers) : {};

  return (
    <div className="max-w-4xl mx-auto space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/forms/submissions">
            <a>
              <Button variant="ghost" size="sm" className="mb-2">
                <FiArrowLeft className="mr-2" />
                Back to Submissions
              </Button>
            </a>
          </Link>
          <h1 className="text-2xl font-bold">Submission Details</h1>
          <p className="text-gray-500">View detailed information about this form submission</p>
        </div>
        <div className="flex gap-2">
          {isReceiver && (
            <Button
              onClick={handleGenerateInsight}
              disabled={isLoadingInsight}
              size="sm"
              className="bg-blue-600 hover:bg-blue-700 text-white"
            >
              {isLoadingInsight ? 'Generating...' : 'Generate Report'}
            </Button>
          )}
        </div>
      </div>

      {/* Submission Overview */}
      <Card>
        <Card.Header>
          <div className="flex justify-between items-start">
            <div>
              <Card.Title>{form?.title || 'Unknown Form'}</Card.Title>
              <Card.Description>Form submission details and responses</Card.Description>
            </div>
            <div className="flex gap-2">
              {getStatusBadge(submission.status)}
              {form && getFormTypeBadge(form.form_type)}
            </div>
          </div>
        </Card.Header>
        <Card.Content className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            <div className="flex items-center">
              <FiUser className="mr-3 text-gray-400" />
              <div>
                <p className="text-sm text-gray-500">Filled By</p>
                <p className="font-medium">{submission.filled_by_name || submission.employee_name || 'Unknown'}</p>
                <p className="text-xs text-gray-400">{submission.filled_by_email || submission.user_email}</p>
              </div>
            </div>

            <div className="flex items-center">
              <FiUser className="mr-3 text-green-500" />
              <div>
                <p className="text-sm text-gray-500">Filled For</p>
                <p className="font-medium">{submission.filled_for_name || submission.employee_name || 'Unknown'}</p>
                <p className="text-xs text-gray-400">{submission.filled_for_email}</p>
              </div>
            </div>

            <div className="flex items-center">
              <FiCalendar className="mr-3 text-blue-500" />
              <div>
                <p className="text-sm text-gray-500">Submitted</p>
                <p className="font-medium">{formatDate(submission.submitted_at)}</p>
              </div>
            </div>

            {submission.total_score !== null && submission.total_score !== undefined && (
              <div className="flex items-center">
                <FiCheckCircle className="mr-3 text-purple-500" />
                <div>
                  <p className="text-sm text-gray-500">Score</p>
                  <p className="font-medium">
                    {submission.total_score}/{submission.max_possible_score || 'N/A'}
                    {submission.max_possible_score && (
                      <span className="text-xs text-gray-400 ml-2">
                        ({Math.round((submission.total_score / submission.max_possible_score) * 100)}%)
                      </span>
                    )}
                  </p>
                </div>
              </div>
            )}

            {submission.department_name && (
              <div className="flex items-center">
                <FiFileText className="mr-3 text-indigo-500" />
                <div>
                  <p className="text-sm text-gray-500">Department</p>
                  <p className="font-medium">{submission.department_name}</p>
                </div>
              </div>
            )}

            {submission.next_due_date && (
              <div className="flex items-center">
                <FiClock className="mr-3 text-orange-500" />
                <div>
                  <p className="text-sm text-gray-500">Next Due</p>
                  <p className="font-medium">{formatDate(submission.next_due_date)}</p>
                </div>
              </div>
            )}
          </div>
        </Card.Content>
      </Card>

      {/* Form Responses */}
      {form && form.questions && form.questions.length > 0 && (
        <Card>
          <Card.Header>
            <Card.Title>Form Responses</Card.Title>
            <Card.Description>
              Detailed answers provided in this submission
            </Card.Description>
          </Card.Header>
          <Card.Content className="p-6">
            <div className="space-y-6">
              {form.questions.map((question, index) => {
                const answer = parsedAnswers[question.id];
                
                return (
                  <div key={question.id} className="border-b border-gray-200 pb-4 last:border-b-0">
                    <div className="flex justify-between items-start mb-2">
                      <h4 className="font-medium text-gray-900">
                        {index + 1}. {question.question || question.title}
                      </h4>
                      {question.required && (
                        <Badge className="bg-red-100 text-red-800 text-xs">Required</Badge>
                      )}
                    </div>
                    
                    {question.description && (
                      <p className="text-sm text-gray-600 mb-2">{question.description}</p>
                    )}
                    
                    <div className="mt-2">
                      <p className="text-sm text-gray-500 mb-1">Response:</p>
                      <div className="bg-gray-50 p-3 rounded-md">
                        <p className="text-gray-900">
                          {answer ? renderAnswerValue(answer, question) : (
                            <span className="text-gray-400 italic">No response provided</span>
                          )}
                        </p>
                      </div>
                    </div>

                    {question.type === 'rating' && answer && question.max_score && (
                      <div className="mt-2">
                        <div className="flex items-center">
                          <span className="text-sm text-gray-500 mr-2">Rating:</span>
                          <div className="flex space-x-1">
                            {[...Array(question.max_score)].map((_, i) => (
                              <div
                                key={i}
                                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs ${
                                  parseInt(answer) > i
                                    ? 'bg-blue-500 border-blue-500 text-white'
                                    : 'border-gray-300 text-gray-400'
                                }`}
                              >
                                {i + 1}
                              </div>
                            ))}
                          </div>
                          <span className="text-sm text-blue-600 font-medium ml-2">
                            {answer}/{question.max_score}
                          </span>
                        </div>
                      </div>
                    )}

                    {question.type === 'star_rating' && answer && (
                      <div className="mt-2">
                        <div className="flex items-center">
                          <span className="text-sm text-gray-500 mr-2">Star Rating:</span>
                          <StarRating
                            value={parseInt(answer) || 0}
                            maxStars={10}
                            readonly={true}
                            size="md"
                            showValue={true}
                          />
                        </div>
                      </div>
                    )}

                    {question.type === 'time' && answer && (
                      <div className="mt-2">
                        <span className="text-sm text-gray-500 mr-2">Time:</span>
                        <span className="text-sm font-medium">{answer}</span>
                      </div>
                    )}

                    {question.type === 'audio' && answer && (
                      <div className="mt-2">
                        <span className="text-sm text-gray-500 mr-2">Audio Response:</span>
                        <audio controls className="mt-2 w-full max-w-md" src={answer} />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Insight Modal */}
      <Modal
        isOpen={isInsightModalOpen}
        onClose={() => setIsInsightModalOpen(false)}
        title="Performance Insight Report"
        size="lg"
      >
        {isLoadingInsight ? (
          <div className="flex items-center justify-center p-8">
            <FiClock className="animate-spin mr-3 text-blue-500" size={24} />
            <p className="text-gray-600">Generating insights, please wait...</p>
          </div>
        ) : (
          <div className="p-4 bg-gray-50 rounded-md max-h-[60vh] overflow-y-auto">
            {insight ? (
              <p className="text-gray-800 whitespace-pre-wrap">{insight}</p>
            ) : (
              <EmptyState
                title="No Insight Available"
                description="Could not generate insights for this submission."
                icon={<FiFileText className="h-12 w-12" />}
              />
            )}
          </div>
        )}
      </Modal>
    </div>
  );
} 