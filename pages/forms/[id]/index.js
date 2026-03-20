export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getFormById } = require('../../../lib/data');
  const { id } = context.params;

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    const formData = await getFormById(id);
    
    if (!formData) {
      return {
        notFound: true
      };
    }
    
    // Serialize dates
    const serializedForm = {
      ...formData,
      created_at: formData.created_at ? formData.created_at.toISOString() : null,
      updated_at: formData.updated_at ? formData.updated_at.toISOString() : null,
      published_at: formData.published_at ? formData.published_at.toISOString() : null,
      start_date: formData.start_date ? formData.start_date.toISOString() : null,
      // Parse questions if they're stored as JSON string and ensure options are properly parsed
      questions: formData.questions ? (typeof formData.questions === 'string' ? JSON.parse(formData.questions) : formData.questions).map(question => ({
        ...question,
        // Ensure options are properly parsed if they're stored as JSON string
        options: question.options ? 
          (typeof question.options === 'string' ? 
            JSON.parse(question.options) : 
            question.options
          ) : []
      })) : []
    };

    return {
      props: {
        form: serializedForm,
        user: user
      }
    };
  } catch (error) {
    console.error('Error fetching form:', error);
    return {
      notFound: true
    };
  }
}

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiArrowLeft, FiEdit, FiEye, FiFileText, FiBarChart2, FiCalendar, FiUsers, FiCheck, FiClock, FiPlus } from 'react-icons/fi';
import { Card } from '../../../components/Card';
import { Button } from '../../../components/Button';
import { EmptyState } from '../../../components/EmptyState';
import { isAdmin } from '../../../lib/auth';

export default function FormDetails({ form, user }) {
  const router = useRouter();

  if (!form) {
    return <div className="flex justify-center items-center h-64">Loading form...</div>;
  }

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
      case 'all':
        return 'All';
      default:
        return audience;
    }
  };

  const getQuestionTypeLabel = (type) => {
    switch (type) {
      case 'short_text':
        return 'Short Text';
      case 'long_text':
        return 'Long Text';
      case 'multiple_choice':
        return 'Multiple Choice';
      case 'checkbox':
        return 'Checkboxes';
      case 'dropdown':
        return 'Dropdown';
      case 'linear_scale':
        return 'Linear Scale';
      case 'date':
        return 'Date';
      case 'time':
        return 'Time';
      default:
        return type;
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6 fade-in">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.push('/forms')}
            className="mb-2"
          >
            <FiArrowLeft className="mr-2" />
            Back to Forms
          </Button>
          <h1 className="text-2xl font-bold">{form.title}</h1>
          <p className="text-gray-500">Form details and questions</p>
        </div>
        <div className="flex space-x-2">
          {/* Only show edit button for admin users */}
          {user && user.role === 'admin' && (
            <Link href={`/forms/${form.id}/edit`}>
              <a>
                <Button>
                  <FiEdit className="mr-2" />
                  Edit Form
                </Button>
              </a>
            </Link>
          )}
        </div>
      </div>

      {/* Form Info Card */}
      <Card>
        <Card.Header>
          <div className="flex justify-between items-start">
            <div>
              <Card.Title>{form.title}</Card.Title>
              {form.description && (
                <Card.Description>{form.description}</Card.Description>
              )}
            </div>
            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusBadgeClass(form.status)}`}>
              {form.status.charAt(0).toUpperCase() + form.status.slice(1)}
            </span>
          </div>
        </Card.Header>
        <Card.Content>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            <div className="text-sm">
              <div className="flex items-center text-gray-500 mb-1">
                <FiCalendar className="mr-2" />
                Created
              </div>
              <div className="font-medium">
                {new Date(form.created_at).toLocaleDateString()}
              </div>
            </div>
            <div className="text-sm">
              <div className="flex items-center text-gray-500 mb-1">
                <FiUsers className="mr-2" />
                Target Audience
              </div>
              <div className="font-medium">
                {getAudienceLabel(form.audience)}
              </div>
            </div>
            <div className="text-sm">
              <div className="flex items-center text-gray-500 mb-1">
                <FiFileText className="mr-2" />
                Questions
              </div>
              <div className="font-medium">
                {form.questions?.length || 0} questions
              </div>
            </div>
          </div>
        </Card.Content>
        {form.status === 'published' && (
          <Card.Footer>
            <div className="flex space-x-4">
              <Link href={`/forms/${form.id}/scoreSettings`}>
                <a className="text-primary-600 hover:text-primary-700 text-sm font-medium flex items-center">
                  <FiBarChart2 className="mr-1.5" />
                  Score Settings
                </a>
              </Link>
              <Link href={`/reports/forms/${form.id}`}>
                <a className="text-primary-600 hover:text-primary-700 text-sm font-medium flex items-center">
                  <FiFileText className="mr-1.5" />
                  View Submissions
                </a>
              </Link>
            </div>
          </Card.Footer>
        )}
      </Card>

      {/* Questions Section */}
      <Card>
        <Card.Header>
          <div className="flex justify-between items-center">
            <div>
              <Card.Title>Form Questions</Card.Title>
              <Card.Description>
                Questions included in this form
              </Card.Description>
            </div>
            {isAdmin() && (
              <Link href={`/forms/${form.id}/edit`}>
                <a>
                  <Button size="sm">
                    <FiPlus className="mr-2" />
                    Add Questions
                  </Button>
                </a>
              </Link>
            )}
          </div>
        </Card.Header>
        <Card.Content>
          {form.questions && form.questions.length > 0 ? (
            <div className="space-y-4">
              {form.questions.map((question, index) => (
                <div key={question.id || index} className="border rounded-lg p-4 bg-gray-50">
                  <div className="flex justify-between items-start mb-2">
                    <div className="flex-1">
                      <h4 className="font-medium text-gray-900">
                        {index + 1}. {question.title || question.question}
                        {question.required && <span className="text-red-500 ml-1">*</span>}
                      </h4>
                      {question.description && (
                        <p className="text-sm text-gray-600 mt-1">{question.description}</p>
                      )}
                    </div>
                    <span className="bg-gray-200 text-gray-700 text-xs px-2 py-1 rounded-full">
                      {getQuestionTypeLabel(question.type)}
                    </span>
                  </div>
                  
                  {/* Show options for multiple choice type questions */}
                  {['multiple_choice', 'checkbox', 'dropdown'].includes(question.type) && (
                    <div className="mt-3">
                      <p className="text-xs text-gray-500 mb-2">Options:</p>
                      <div className="flex flex-wrap gap-2">
                        {question.options && question.options.length > 0 ? (
                          question.options.map((option, optIndex) => (
                            <span key={optIndex} className="bg-white text-gray-700 text-sm px-3 py-1 rounded border">
                              {option.label || option}
                            </span>
                          ))
                        ) : (
                          <span className="text-red-500 text-sm px-3 py-1 rounded border border-red-200 bg-red-50">
                            No options configured
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <EmptyState
              title="No questions added yet"
              description="This form doesn't have any questions. Add some questions to make it functional."
              action={isAdmin() ? () => router.push(`/forms/${form.id}/edit`) : null}
              actionText={isAdmin() ? "Add Questions" : null}
              icon={<FiFileText className="h-12 w-12" />}
            />
          )}
        </Card.Content>
      </Card>

      {/* Actions */}
      {isAdmin() && (
        <div className="flex justify-center space-x-4">
          <Link href={`/forms/${form.id}/edit`}>
            <a>
              <Button size="lg">
                <FiEdit className="mr-2" />
                Edit Form
              </Button>
            </a>
          </Link>
        </div>
      )}
    </div>
  );
}
