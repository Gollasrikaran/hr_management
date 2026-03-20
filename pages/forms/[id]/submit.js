export async function getServerSideProps(context) {
  const { id } = context.params;
  
  // Import database functions only on server-side
  const { getFormById, getEmployees, getFormSubmissions } = require('../../../lib/data');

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
    const [form, employees, allSubmissions] = await Promise.all([
      getFormById(id),
      getEmployees(),
      getFormSubmissions()
    ]);
    
    if (!form) {
      return {
        notFound: true,
      };
    }

    // Check if form is published and available to this user
    let isFormAvailable = false;
    if (form.status === 'published') {
      switch (form.audience) {
        case 'all':
          isFormAvailable = true;
          break;
        case 'employee':
          isFormAvailable = user.isEmployee || user.role === 'employee';
          break;
        case 'team_lead':
          isFormAvailable = user.role === 'team_lead';
          break;
        case 'project_manager':
          isFormAvailable = user.role === 'project_manager';
          break;
        case 'co_founders':
          isFormAvailable = user.role === 'co_founder';
          break;
        case 'employee_to_pm':
          // Employees can fill forms targeted at PMs
          isFormAvailable = user.isEmployee || user.role === 'employee';
          break;
        case 'pm_to_employee':
          // Project managers can fill forms targeted at employees
          isFormAvailable = user.role === 'project_manager';
          break;
        case 'tl_to_members':
          // Team leads can fill forms targeted at their team members
          isFormAvailable = user.role === 'team_lead';
          break;
        case 'from_to':
          // Only the "from" person can fill this form
          isFormAvailable = form.from_person_email && form.from_person_email.toLowerCase() === user.email?.toLowerCase();
          break;
        default:
          isFormAvailable = false;
      }
    }

    if (!isFormAvailable) {
      return {
        redirect: {
          destination: '/forms',
          permanent: false,
        },
      };
    }

    // Find the current user's employee record
    const currentEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());

    // Check for existing submissions by this user for this form
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    
    // Get all submissions by this user for this form
    const existingSubmissions = allSubmissions.filter(submission => {
      return submission.form_id === form.id && 
             submission.filled_by_id === currentEmployee?.id;
    });

    // For one-time forms, check if any submission exists
    let hasExistingSubmission = false;
    let existingSubmissionDetails = null;
    
    if (form.frequency === 'once') {
      // For one-time forms, we need to check if the user has submitted for ALL employees
      // This is a more complex check - for now, we'll allow multiple submissions
      // but you can modify this logic based on your business requirements
      hasExistingSubmission = false; // Allow multiple submissions for different people
    } else {
      // For recurring forms, check for current month/year
      const monthlySubmission = existingSubmissions.find(submission => 
        submission.filled_by_id === currentEmployee?.id &&
        submission.submission_month === currentMonth &&
        submission.submission_year === currentYear
      );
      if (monthlySubmission) {
        hasExistingSubmission = true;
        existingSubmissionDetails = monthlySubmission;
      }
    }

    // Serialize dates and add form details
    const serializedForm = {
      ...form,
      created_at: form.created_at ? form.created_at.toISOString() : null,
      updated_at: form.updated_at ? form.updated_at.toISOString() : null,
      published_at: form.published_at ? form.published_at.toISOString() : null,
      start_date: form.start_date ? form.start_date.toISOString() : null,
      questions: form.questions || []
    };

    // Serialize employees
    const serializedEmployees = employees.map(emp => ({
      ...emp,
      created_at: emp.created_at ? emp.created_at.toISOString() : null,
      updated_at: emp.updated_at ? emp.updated_at.toISOString() : null
    }));

    // Serialize existing submission if any
    const serializedExistingSubmission = existingSubmissionDetails ? {
      ...existingSubmissionDetails,
      submitted_at: existingSubmissionDetails.submitted_at ? existingSubmissionDetails.submitted_at.toISOString() : null,
      created_at: existingSubmissionDetails.created_at ? existingSubmissionDetails.created_at.toISOString() : null,
      updated_at: existingSubmissionDetails.updated_at ? existingSubmissionDetails.updated_at.toISOString() : null
    } : null;

    return {
      props: {
        form: serializedForm,
        user: user,
        currentEmployee: currentEmployee ? {
          ...currentEmployee,
          created_at: currentEmployee.created_at ? currentEmployee.created_at.toISOString() : null,
          updated_at: currentEmployee.updated_at ? currentEmployee.updated_at.toISOString() : null
        } : null,
        allEmployees: serializedEmployees,
        hasExistingSubmission: hasExistingSubmission,
        existingSubmission: serializedExistingSubmission
      }
    };
  } catch (error) {
    console.error('Error fetching form:', error);
    return {
      notFound: true,
    };
  }
}

import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiArrowLeft, FiSend, FiSave, FiUser, FiCalendar, FiFileText, FiCheckCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Input } from '../../../components/Input';
import { Textarea } from '../../../components/Textarea';
import { Label } from '../../../components/Label';
import { Select } from '../../../components/Select';
import { EmployeeSelector } from '../../../components/EmployeeSelector';
import { StarRating } from '../../../components/StarRating';
import { BulkSubmissionGrid } from '../../../components/BulkSubmissionGrid';
import { AudioRecorder } from '../../../components/AudioRecorder';

export default function SubmitForm({ form, user, currentEmployee, allEmployees, hasExistingSubmission, existingSubmission }) {
  const router = useRouter();
  const [formData, setFormData] = useState({});
  const [filledBy, setFilledBy] = useState(currentEmployee);
  const [filledFor, setFilledFor] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showBulkSubmission, setShowBulkSubmission] = useState(false);

  // Filter employees based on user role and form audience
  const getFilteredEmployees = () => {
    if (form.audience === 'pm_to_employee' && user.role === 'project_manager') {
      // For PMs, show all employees (existing behavior)
      return allEmployees;
    } else if (form.audience === 'tl_to_members' && user.role === 'team_lead') {
      // For team leads, show only their team members
      const teamLeadEmployee = allEmployees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
      
      // Debug logging
      console.log('Team Lead Debug:');
      console.log('- Team Lead Employee:', teamLeadEmployee);
      console.log('- Team Lead Department ID:', teamLeadEmployee?.department_id);
      console.log('- Team Lead Department Name:', teamLeadEmployee?.department_name);
      
      // Get all employees and their departments for debugging
      console.log('- All Employees with Departments:');
      allEmployees.forEach(emp => {
        console.log(`  - ${emp.name} (${emp.email}): dept_id=${emp.department_id}, dept_name=${emp.department_name}`);
      });
      
      if (teamLeadEmployee && teamLeadEmployee.department_id) {
        // Filter by department_id (exact match)
        const teamMembersByDept = allEmployees.filter(emp => emp.department_id === teamLeadEmployee.department_id);
        
        // Also filter by AI Engineer designation (regardless of department)
        const teamMembersByDesignation = allEmployees.filter(emp => 
          emp.designation?.toLowerCase().includes('ai engineer') || 
          emp.designation?.toLowerCase().includes('ai engineer')
        );
        
        // Also try filtering by department name as fallback
        const teamMembersByName = allEmployees.filter(emp => 
          emp.department_name?.toLowerCase() === teamLeadEmployee.department_name?.toLowerCase()
        );
        
        console.log('- Filtered by department_id:', teamMembersByDept.length, 'members');
        console.log('- Filtered by department name:', teamMembersByName.length, 'members');
        console.log('- Filtered by AI Engineer designation:', teamMembersByDesignation.length, 'members');
        
        console.log('- Team Members (by Dept):', teamMembersByDept.map(emp => ({ 
          name: emp.name, 
          email: emp.email, 
          dept_id: emp.department_id, 
          dept_name: emp.department_name,
          designation: emp.designation
        })));
        
        console.log('- Team Members (by Designation):', teamMembersByDesignation.map(emp => ({ 
          name: emp.name, 
          email: emp.email, 
          dept_id: emp.department_id, 
          dept_name: emp.department_name,
          designation: emp.designation
        })));
        
        // Combine all AI Engineers (remove duplicates)
        const allTeamMembers = [...teamMembersByDept, ...teamMembersByDesignation];
        const uniqueTeamMembers = allTeamMembers.filter((emp, index, self) => 
          index === self.findIndex(e => e.id === emp.id)
        );
        
        console.log('- Final Team Members (combined):', uniqueTeamMembers.length, 'members');
        
        return uniqueTeamMembers;
      }
      return [];
    }
    return allEmployees;
  };

  const filteredEmployees = getFilteredEmployees();

  // Debug logging to check employees data
  useEffect(() => {
    console.log('Form Submit Page Debug:');
    console.log('- All Employees Count:', allEmployees?.length || 0);
    console.log('- Sample Employees:', allEmployees?.slice(0, 3));
    console.log('- Current Employee:', currentEmployee);
    console.log('- User Role:', user?.role);
  }, [allEmployees, currentEmployee, user]);

  // Set default values based on form audience
  useEffect(() => {
    if (form.audience === 'employee_to_pm' || form.audience === 'pm_to_employee') {
      // For directional forms, set appropriate defaults
      setFilledBy(currentEmployee);
      // Don't set filledFor automatically - let user select
    } else if (form.audience === 'from_to') {
      // For from_to forms, the "from" person fills about the "to" person
      setFilledBy(currentEmployee);
      // Find the "to" person from the form data
      const toPerson = allEmployees.find(emp => emp.id === form.to_person_id);
      setFilledFor(toPerson || null);
    } else {
      // For general forms, set both to current employee by default
      setFilledBy(currentEmployee);
      setFilledFor(currentEmployee);
    }
  }, [form.audience, currentEmployee, form.to_person_id, allEmployees]);

  // Check if bulk submission should be shown
  const shouldShowBulkSubmission = () => {
    return form.form_type === 'monthly_project_review' && 
           form.audience !== 'from_to' &&
           ((form.audience === 'pm_to_employee' && user.role === 'project_manager') ||
            (form.audience === 'tl_to_members' && user.role === 'team_lead'));
  };

  const handleInputChange = (questionId, value) => {
    setFormData(prev => ({
      ...prev,
      [questionId]: value
    }));
  };

  const validateForm = () => {
    // Validate employee selection
    if (!filledBy) {
      toast.error('Please select who is filling this form');
      return false;
    }
    
    if (!filledFor) {
      toast.error('Please select for whom this form is being filled');
      return false;
    }

    // Validate questions
    const questions = form.questions || [];
    const requiredQuestions = questions.filter(q => q.required);
    
    for (const question of requiredQuestions) {
      if (!formData[question.id] || formData[question.id].toString().trim() === '') {
        toast.error(`Please answer: ${question.question || question.title}`);
        return false;
      }
    }
    return true;
  };

  const calculateScore = () => {
    const questions = form.questions || [];
    let totalScore = 0;
    let maxScore = 0;

    questions.forEach(question => {
      if (question.type === 'rating' || question.type === 'scale' || question.type === 'star_rating') {
        const answer = parseInt(formData[question.id]) || 0;
        const questionMaxScore = question.type === 'star_rating' ? 10 : (question.max_score || 5);
        
        totalScore += answer;
        maxScore += questionMaxScore;
      }
    });

    return { totalScore, maxScore };
  };

  const handleBulkSubmit = async (submissions) => {
    try {
      const response = await fetch('/api/forms/submit-bulk', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ submissions }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.message || 'Failed to submit bulk reviews');
      }

      const result = await response.json();
      console.log('Bulk submission result:', result);
      
      // Redirect to forms page after successful submission
      router.push('/forms');
    } catch (error) {
      console.error('Bulk submission error:', error);
      throw error;
    }
  };

  const handleSubmit = async () => {
    if (!validateForm()) {
      return;
    }

    setIsSubmitting(true);

    try {
      const { totalScore, maxScore } = calculateScore();
      
      const submissionData = {
        form_id: form.id,
        user_id: user.id,
        user_email: user.email,
        employee_id: filledFor.id,
        employee_name: filledFor.name,
        department_id: filledFor.department_id || null,
        department_name: filledFor.departments?.[0]?.name || null,
        answers: formData,
        total_score: totalScore,
        max_possible_score: maxScore,
        status: 'completed',
        submission_month: new Date().getMonth() + 1,
        submission_year: new Date().getFullYear(),
        form_frequency: form.frequency,
        // New fields
        filled_by_id: filledBy.id,
        filled_by_email: filledBy.email,
        filled_by_name: filledBy.name,
        filled_for_id: filledFor.id,
        filled_for_email: filledFor.email,
        filled_for_name: filledFor.name
      };

      const response = await fetch('/api/forms/submit', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(submissionData),
      });

      if (response.ok) {
        toast.success('Form submitted successfully!');
        
        // Trigger real-time updates
        try {
          // Check for due forms update
          await fetch('/api/forms/check-due', { method: 'POST' });
          
          // Trigger dashboard refresh if possible
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage({ type: 'FORM_SUBMITTED' }, '*');
          }
        } catch (error) {
          console.log('Could not trigger real-time updates:', error);
        }
        
        router.push('/forms/submissions');
      } else {
        const errorData = await response.json();
        toast.error(errorData.message || 'Failed to submit form');
      }
    } catch (error) {
      console.error('Error submitting form:', error);
      toast.error('Failed to submit form');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getOptionText = (option) => {
    if (typeof option === 'string') {
      return option;
    }
    if (typeof option === 'object' && option !== null) {
      return option.label || option.text || option.value || '';
    }
    return '';
  };

  const getOptionValue = (option) => {
    if (typeof option === 'string') {
      return option;
    }
    if (typeof option === 'object' && option !== null) {
      return option.value || option.label || option.text || '';
    }
    return '';
  };

  const renderQuestion = (question, index) => {
    const questionId = question.id || `question_${index}`;
    const value = formData[questionId] || '';

    switch (question.type) {
      case 'text':
      case 'short_text':
        return (
          <Input
            key={questionId}
            value={value}
            onChange={(e) => handleInputChange(questionId, e.target.value)}
            placeholder="Your answer..."
            required={question.required}
          />
        );

      case 'textarea':
      case 'long_text':
        return (
          <Textarea
            key={questionId}
            value={value}
            onChange={(e) => handleInputChange(questionId, e.target.value)}
            placeholder="Your answer..."
            rows={4}
            required={question.required}
          />
        );

      case 'rating':
      case 'scale':
        const maxRating = question.max_score || 5;
        return (
          <div key={questionId} className="flex items-center space-x-2">
            <span className="text-sm text-gray-500">1</span>
            <div className="flex space-x-1">
              {[...Array(maxRating)].map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => handleInputChange(questionId, i + 1)}
                  className={`w-8 h-8 rounded-full border-2 flex items-center justify-center text-sm font-medium transition-colors ${
                    parseInt(value) > i
                      ? 'bg-blue-500 border-blue-500 text-white'
                      : 'border-gray-300 text-gray-400 hover:border-blue-300'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>
            <span className="text-sm text-gray-500">{maxRating}</span>
            {value && (
              <span className="text-sm font-medium text-blue-600 ml-2">
                Score: {value}/{maxRating}
              </span>
            )}
          </div>
        );

      case 'star_rating':
        return (
          <div key={questionId} className="mt-2">
            <StarRating
              value={parseInt(value) || 0}
              maxStars={10}
              onChange={(starValue) => handleInputChange(questionId, starValue)}
              size="lg"
              showValue={true}
            />
          </div>
        );

      case 'select':
      case 'dropdown':
        return (
          <Select
            key={questionId}
            value={value}
            onChange={(e) => handleInputChange(questionId, e.target.value)}
            required={question.required}
          >
            <option value="">Select an option...</option>
            {question.options?.map((option, optionIndex) => (
              <option key={optionIndex} value={getOptionValue(option)}>
                {getOptionText(option)}
              </option>
            ))}
          </Select>
        );

      case 'radio':
        return (
          <div key={questionId} className="space-y-2">
            {question.options?.map((option, optionIndex) => {
              const optionValue = getOptionValue(option);
              const optionText = getOptionText(option);
              
              return (
                <label key={optionIndex} className="flex items-center">
                  <input
                    type="radio"
                    name={questionId}
                    value={optionValue}
                    checked={value === optionValue}
                    onChange={(e) => handleInputChange(questionId, e.target.value)}
                    className="mr-2"
                    required={question.required}
                  />
                  <span className="text-sm">{optionText}</span>
                </label>
              );
            })}
          </div>
        );

      case 'checkbox':
        return (
          <div key={questionId} className="space-y-2">
            {question.options?.map((option, optionIndex) => {
              const optionValue = getOptionValue(option);
              const optionText = getOptionText(option);
              const currentValues = Array.isArray(value) ? value : (value ? [value] : []);
              
              return (
                <label key={optionIndex} className="flex items-center">
                  <input
                    type="checkbox"
                    checked={currentValues.includes(optionValue)}
                    onChange={(e) => {
                      let newValues;
                      if (e.target.checked) {
                        newValues = [...currentValues, optionValue];
                      } else {
                        newValues = currentValues.filter(v => v !== optionValue);
                      }
                      handleInputChange(questionId, newValues);
                    }}
                    className="mr-2"
                  />
                  <span className="text-sm">{optionText}</span>
                </label>
              );
            })}
          </div>
        );

      case 'time':
        return (
          <Input
            key={questionId}
            type="time"
            value={value}
            onChange={(e) => handleInputChange(questionId, e.target.value)}
            required={question.required}
          />
        );

      case 'audio':
        return (
          <AudioRecorder
            key={questionId}
            value={value}
            onChange={(audioData) => handleInputChange(questionId, audioData)}
            required={question.required}
          />
        );

      default:
        return (
          <Input
            key={questionId}
            value={value}
            onChange={(e) => handleInputChange(questionId, e.target.value)}
            placeholder="Your answer..."
            required={question.required}
          />
        );
    }
  };

  const questions = form.questions || [];

  return (
    <div className="max-w-4xl mx-auto space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => router.back()}
            className="mb-2"
          >
            <FiArrowLeft className="mr-2" />
            Back to Forms
          </Button>
          <h1 className="text-2xl font-bold">{form.title}</h1>
          <p className="text-gray-500">Complete and submit this form</p>
        </div>
        <div className="flex items-center space-x-2 text-sm text-gray-500">
          <FiFileText />
          <span>{questions.length} questions</span>
        </div>
      </div>

      {/* Form Info */}
      <Card>
        <Card.Content className="p-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="flex items-center">
              <FiUser className="mr-2 text-gray-400" />
              <div>
                <p className="text-sm text-gray-500">Submitting as</p>
                <p className="font-medium">{filledBy?.name || user.name}</p>
              </div>
            </div>
            <div className="flex items-center">
              <FiCalendar className="mr-2 text-gray-400" />
              <div>
                <p className="text-sm text-gray-500">Submission Date</p>
                <p className="font-medium">{new Date().toLocaleDateString()}</p>
              </div>
            </div>
            <div className="flex items-center">
              <FiCheckCircle className="mr-2 text-gray-400" />
              <div>
                <p className="text-sm text-gray-500">Audience</p>
                <p className="font-medium capitalize">{form.audience?.replace('_', ' ')}</p>
              </div>
            </div>
          </div>
          {form.description && (
            <div className="mt-4 pt-4 border-t">
              <p className="text-gray-700">{form.description}</p>
            </div>
          )}
        </Card.Content>
      </Card>

      {/* Bulk Submission Interface for PM to Employees */}
      {shouldShowBulkSubmission() && (
        <Card>
          <Card.Content className="p-6">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="text-lg font-semibold text-gray-900">Bulk Employee Review</h3>
                <p className="text-sm text-gray-600">
                  Review all employees at once using the Excel-like interface below
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant={showBulkSubmission ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowBulkSubmission(true)}
                >
                  Excel View
                </Button>
                <Button
                  variant={!showBulkSubmission ? "default" : "outline"}
                  size="sm"
                  onClick={() => setShowBulkSubmission(false)}
                >
                  Single View
                </Button>
              </div>
            </div>
            
            {showBulkSubmission ? (
              <BulkSubmissionGrid
                form={form}
                employees={filteredEmployees}
                currentUser={user}
                onSubmit={handleBulkSubmit}
                onCancel={() => setShowBulkSubmission(false)}
                existingSubmissions={existingSubmission ? [existingSubmission] : []}
              />
            ) : (
              <div className="text-center py-8">
                <p className="text-gray-500 mb-4">
                  Use the Excel View to review multiple employees at once, or continue with the single employee review below.
                </p>
                <Button
                  onClick={() => setShowBulkSubmission(true)}
                  size="sm"
                >
                  Switch to Excel View
                </Button>
              </div>
            )}
          </Card.Content>
        </Card>
      )}

      {/* Employee Selection - Required for all forms (hidden when bulk submission is active) */}
      {(!shouldShowBulkSubmission() || !showBulkSubmission) && (
        <Card allowDropdown={true}>
          <Card.Header>
            <Card.Title>Form Submission Details</Card.Title>
            <Card.Description>
              Please specify who is filling this form and for whom it is being filled.
            </Card.Description>
          </Card.Header>
          <Card.Content className="p-6" allowDropdown={true}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <EmployeeSelector
                value={filledBy}
                onChange={setFilledBy}
                label="Who is filling this form?"
                placeholder="Search and select employee who is filling..."
                required={true}
                employees={allEmployees || []}
              />
              <EmployeeSelector
                value={filledFor}
                onChange={setFilledFor}
                label="For whom is this form being filled?"
                placeholder="Search and select employee for whom this is filled..."
                required={true}
                employees={allEmployees || []}
              />
            </div>
            
            {/* Debug information for development */}
            {process.env.NODE_ENV === 'development' && (
              <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <p className="text-xs text-yellow-800">
                  Debug: {allEmployees?.length || 0} employees loaded | Current user: {user?.email} | Role: {user?.role}
                </p>
              </div>
            )}
            
            {/* Show helpful text based on form audience */}
            {form.audience === 'employee_to_pm' && (
              <div className="mt-4 p-4 bg-blue-50 border border-blue-200 rounded-md">
                <p className="text-sm text-blue-700">
                  <strong>Note:</strong> This form is designed for employees to evaluate project managers. 
                  Please ensure you&apos;re filling it for the appropriate PM.
                </p>
              </div>
            )}
            
            {form.audience === 'pm_to_employee' && (
              <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-md">
                <p className="text-sm text-green-700">
                  <strong>Note:</strong> This form is designed for project managers to evaluate employees. 
                  Please ensure you&apos;re filling it for the appropriate employee.
                </p>
              </div>
            )}
          </Card.Content>
        </Card>
      )}

      {/* Questions (hidden when bulk submission is active) */}
      {(!shouldShowBulkSubmission() || !showBulkSubmission) && (
        questions.length === 0 ? (
          <Card>
            <Card.Content className="p-6 text-center">
              <FiFileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No Questions Available</h3>
              <p className="text-gray-500">This form doesn&apos;t have any questions yet.</p>
            </Card.Content>
          </Card>
        ) : (
          <Card>
            <Card.Header>
              <Card.Title>Form Questions</Card.Title>
              <Card.Description>
                Please answer all required questions marked with *
              </Card.Description>
            </Card.Header>
            <Card.Content className="p-6">
              <div className="space-y-6">
                {questions.map((question, index) => (
                  <div key={question.id || index} className="space-y-2">
                    <Label className="text-base font-medium">
                      {index + 1}. {question.question || question.title}
                      {question.required && <span className="text-red-500 ml-1">*</span>}
                    </Label>
                    {question.description && (
                      <p className="text-sm text-gray-600">{question.description}</p>
                    )}
                    {renderQuestion(question, index)}
                  </div>
                ))}
              </div>
            </Card.Content>
          </Card>
        )
      )}

      {/* Submit Section (hidden when bulk submission is active) */}
      {(!shouldShowBulkSubmission() || !showBulkSubmission) && (
        <Card>
          <Card.Content className="p-6">
            {hasExistingSubmission ? (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-gray-900 flex items-center">
                      <FiCheckCircle className="mr-2 text-green-500" />
                      Form Already Submitted
                    </h3>
                    <p className="text-sm text-gray-500">
                      {form.frequency === 'once' 
                        ? 'You can submit this form for multiple people. Each submission will be tracked separately.'
                        : `You have already submitted this form for ${new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}.`
                      }
                    </p>
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      onClick={() => router.push('/forms/submissions')}
                    >
                      View Submissions
                    </Button>
                    <Button
                      variant="outline"
                      onClick={() => router.back()}
                    >
                      Back to Forms
                    </Button>
                  </div>
                </div>
                
                {existingSubmission && (
                  <div className="mt-4 p-4 bg-green-50 border border-green-200 rounded-md">
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
                      <div>
                        <p className="font-medium text-green-800">Submission Details:</p>
                        <p className="text-green-700">Status: <span className="capitalize">{existingSubmission.status}</span></p>
                        <p className="text-green-700">Submitted: {new Date(existingSubmission.submitted_at).toLocaleDateString()}</p>
                      </div>
                      <div>
                        <p className="font-medium text-green-800">Form Details:</p>
                        <p className="text-green-700">Filled by: {existingSubmission.filled_by_name}</p>
                        <p className="text-green-700">For: {existingSubmission.filled_for_name}</p>
                        {existingSubmission.total_score !== null && (
                          <p className="text-green-700">Score: {existingSubmission.total_score}/{existingSubmission.max_possible_score}</p>
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-medium text-gray-900">Ready to Submit?</h3>
                  <p className="text-sm text-gray-500">
                    Please review your answers before submitting. You cannot edit after submission.
                    {form.frequency !== 'once' && (
                      <span className="block mt-1 text-blue-600">
                        Note: This form can be submitted {form.frequency === 'monthly' ? 'once per month' : `${form.frequency}ly`}.
                      </span>
                    )}
                  </p>
                </div>
                <div className="flex space-x-2">
                  <Button
                    variant="outline"
                    onClick={() => router.back()}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={handleSubmit}
                    disabled={isSubmitting || questions.length === 0}
                    className="min-w-[120px]"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2"></div>
                        Submitting...
                      </>
                    ) : (
                      <>
                        <FiSend className="mr-2" />
                        Submit Form
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}
          </Card.Content>
        </Card>
      )}
    </div>
  );
} 