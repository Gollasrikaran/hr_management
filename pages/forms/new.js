import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { FiArrowLeft, FiSave, FiPlus, FiTrash2, FiEye, FiCheck, FiEdit2, FiCalendar } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Label } from '../../components/Label';
import { Card } from '../../components/Card';
import { Modal } from '../../components/Modal';
import { EmployeeSelector } from '../../components/EmployeeSelector';
import { isAdmin } from '../../lib/auth';

// Helper function to generate months from current month onwards
const getUpcomingMonths = (numberOfMonths = 6) => {
  const months = [];
  const currentDate = new Date();
  
  for (let i = 0; i < numberOfMonths; i++) {
    const date = new Date(currentDate.getFullYear(), currentDate.getMonth() + i, 1);
    const monthName = date.toLocaleDateString('en-US', { month: 'long' });
    const year = date.getFullYear();
    const monthKey = `${date.getFullYear()}-${(date.getMonth() + 1).toString().padStart(2, '0')}`;
    
    months.push({
      value: monthKey,
      label: `${monthName} ${year}`,
      month: date.getMonth() + 1,
      year: year
    });
  }
  
  return months;
};

export default function NewForm() {
  const router = useRouter();
  
  // Check if user is admin, redirect if not
  useEffect(() => {
    if (!isAdmin()) {
      router.push('/unauthorized');
    }
  }, [router]);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    frequency: 'once',
    audience: 'all',
    status: 'draft',
    start_date: '',
    form_type: 'feedback',
    allocation_month: ''
  });
  
  const [questions, setQuestions] = useState([]);
  const [currentQuestion, setCurrentQuestion] = useState({
    question_text: '',
    question_type: 'short_text',
    is_required: false,
    options: [],
    attributes: ''
  });
  
  const [isAddingQuestion, setIsAddingQuestion] = useState(false);
  const [editingQuestionIndex, setEditingQuestionIndex] = useState(null);
  const [currentOption, setCurrentOption] = useState('');
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [errors, setErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [suggestedQuestions, setSuggestedQuestions] = useState([]);
  
  // Person selector modal state
  const [isPersonSelectorOpen, setIsPersonSelectorOpen] = useState(false);
  const [selectedFromPerson, setSelectedFromPerson] = useState(null);
  const [selectedToPerson, setSelectedToPerson] = useState(null);
  const [allEmployees, setAllEmployees] = useState([]);
  const [isLoadingEmployees, setIsLoadingEmployees] = useState(false);
  
  const questionTypes = [
    { value: 'short_text', label: 'Short Text' },
    { value: 'long_text', label: 'Long Text' },
    { value: 'multiple_choice', label: 'Multiple Choice' },
    { value: 'checkbox', label: 'Checkboxes' },
    { value: 'dropdown', label: 'Dropdown' },
    { value: 'linear_scale', label: 'Linear Scale' },
    { value: 'star_rating', label: 'Star Rating (1-10)' },
    { value: 'audio', label: 'Audio Response' },
    { value: 'date', label: 'Date' },
    { value: 'time', label: 'Time' }
  ];

  // Updated frequency options - only Once and Monthly
  const frequencies = [
    { value: 'once', label: 'Once' },
    { value: 'monthly', label: 'Monthly' }
  ];

  // Updated form types - simplified to just Feedback Form and Monthly Project Review
  const formTypes = [
    { value: 'feedback', label: 'Feedback Form' },
    { value: 'monthly_project_review', label: 'Monthly Project Review' }
  ];

  // Updated target audience options - conditional based on form type
  const getAudienceOptions = (formType) => {
    if (formType === 'monthly_project_review') {
      return [
        { value: 'employee_to_pm', label: 'Employee to PM' },
        { value: 'pm_to_employee', label: 'PM to Employees' },
        { value: 'tl_to_members', label: 'Team Lead to Members' },
        { value: 'from_to', label: 'From → To' }
      ];
    }
    
    return [
      { value: 'all', label: 'All' },
      { value: 'employee', label: 'Employee' },
      { value: 'project_manager', label: 'Project Manager' },
      { value: 'team_lead', label: 'Team Lead' },
      { value: 'co_founders', label: 'Co-founders' },
      { value: 'from_to', label: 'From → To' }
    ];
  };

  // Get current audience options based on selected form type
  const currentAudienceOptions = getAudienceOptions(formData.form_type);

  // Get upcoming months for allocation
  const upcomingMonths = getUpcomingMonths(6);

  // Load employees for person selector
  const loadEmployees = async () => {
    setIsLoadingEmployees(true);
    try {
      const response = await fetch('/api/employees');
      if (response.ok) {
        const data = await response.json();
        // The API returns employees array directly, not wrapped in an object
        setAllEmployees(Array.isArray(data) ? data : []);
        console.log('Loaded employees:', Array.isArray(data) ? data.length : 0);
      } else {
        console.error('Failed to fetch employees:', response.status);
        toast.error('Failed to load employees');
      }
    } catch (error) {
      console.error('Error loading employees:', error);
      toast.error('Failed to load employees');
    } finally {
      setIsLoadingEmployees(false);
    }
  };

  // Handle audience change
  const handleAudienceChange = (e) => {
    const { value } = e.target;
    
    if (value === 'from_to') {
      // Open person selector modal and load employees
      setIsPersonSelectorOpen(true);
      loadEmployees();
    } else {
      // Regular audience change
      setFormData(prev => ({ ...prev, audience: value }));
    }
  };

  // Handle person selection
  const handlePersonSelect = (person, type) => {
    if (type === 'from') {
      setSelectedFromPerson(person);
    } else {
      setSelectedToPerson(person);
    }
  };

  // Confirm person selection
  const confirmPersonSelection = () => {
    if (!selectedFromPerson || !selectedToPerson) {
      toast.error('Please select both "From" and "To" persons');
      return;
    }
    
    setFormData(prev => ({ 
      ...prev, 
      audience: 'from_to',
      from_person_id: selectedFromPerson.id,
      from_person_name: selectedFromPerson.name,
      from_person_email: selectedFromPerson.email,
      to_person_id: selectedToPerson.id,
      to_person_name: selectedToPerson.name,
      to_person_email: selectedToPerson.email
    }));
    
    setIsPersonSelectorOpen(false);
    toast.success(`Form will be sent to ${selectedFromPerson.name} to fill about ${selectedToPerson.name}`);
  };

  // Cancel person selection
  const cancelPersonSelection = () => {
    setSelectedFromPerson(null);
    setSelectedToPerson(null);
    setIsPersonSelectorOpen(false);
    // Reset audience to previous value
    setFormData(prev => ({ ...prev, audience: 'all' }));
  };

  const validateForm = () => {
    const newErrors = {};
    
    if (!formData.title.trim()) {
      newErrors.title = 'Form title is required';
    }
    
    if (!formData.start_date) {
      newErrors.start_date = 'Start date is required';
    }
    
    // For monthly project review, allocation month is required
    if (formData.form_type === 'monthly_project_review' && !formData.allocation_month) {
      newErrors.allocation_month = 'Project allocation month is required for Monthly Project Review';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateQuestion = () => {
    const newErrors = {};
    
    if (!currentQuestion.question_text.trim()) {
      newErrors.question_text = 'Question text is required';
    }
    
    if (['multiple_choice', 'checkbox', 'dropdown'].includes(currentQuestion.question_type) && 
        currentQuestion.options.length < 2) {
      newErrors.options = 'At least two options are required';
    }
    
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleFormChange = (e) => {
    const { name, value } = e.target;
    
    // If form type changes, reset audience to appropriate default
    if (name === 'form_type') {
      const newAudienceOptions = getAudienceOptions(value);
      const currentAudience = formData.audience;
      
      // Check if current audience is valid for new form type
      const isAudienceValid = newAudienceOptions.some(option => option.value === currentAudience);
      
      setFormData(prev => ({ 
        ...prev, 
        [name]: value,
        // Reset audience if current selection is not valid for new form type
        audience: isAudienceValid ? currentAudience : newAudienceOptions[0]?.value || 'all'
      }));
    } else if (name === 'audience') {
      // Use special handler for audience changes
      handleAudienceChange(e);
    } else {
      setFormData(prev => ({ ...prev, [name]: value }));
    }
    
    // Clear error when field is edited
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleQuestionChange = (e) => {
    const { name, value, type, checked } = e.target;
    const val = type === 'checkbox' ? checked : value;
    
    setCurrentQuestion(prev => ({ 
      ...prev, 
      [name]: val,
      // Reset options if changing from a type with options to one without
      ...(name === 'question_type' && 
        !['multiple_choice', 'checkbox', 'dropdown'].includes(value) && 
        { options: [] })
    }));
    
    // Clear error when field is edited
    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: undefined }));
    }
  };

  const handleOptionChange = (e) => {
    setCurrentOption(e.target.value);
  };

  const addOption = () => {
    if (!currentOption.trim()) return;
    
    setCurrentQuestion(prev => ({
      ...prev,
      options: [...prev.options, currentOption.trim()]
    }));
    
    setCurrentOption('');
    
    // Clear option error if it exists
    if (errors.options) {
      setErrors(prev => ({ ...prev, options: undefined }));
    }
  };

  const removeOption = (index) => {
    setCurrentQuestion(prev => ({
      ...prev,
      options: prev.options.filter((_, i) => i !== index)
    }));
  };

  const addQuestion = () => {
    if (!validateQuestion()) return;
    
    if (editingQuestionIndex !== null) {
      // Update existing question
      setQuestions(prev => prev.map((q, i) => 
        i === editingQuestionIndex ? { ...currentQuestion } : q
      ));
      setEditingQuestionIndex(null);
    } else {
      // Add new question
      setQuestions(prev => [...prev, { ...currentQuestion }]);
    }
    
    // Reset current question
    setCurrentQuestion({
      question_text: '',
      question_type: 'short_text',
      is_required: false,
      options: [],
      attributes: ''
    });
    
    setIsAddingQuestion(false);
  };

  const editQuestion = (index) => {
    setCurrentQuestion({ ...questions[index] });
    setEditingQuestionIndex(index);
    setIsAddingQuestion(true);
  };

  const removeQuestion = (index) => {
    setQuestions(prev => prev.filter((_, i) => i !== index));
  };

  const saveForm = async (status = 'draft') => {
    if (!validateForm()) return;
    
    setIsSubmitting(true);
    
    try {
      const formToSave = {
        ...formData,
        status,
        questions,
        published_at: status === 'published' ? new Date().toISOString() : null
      };

      const response = await fetch('/api/forms', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(formToSave),
      });

      if (response.ok) {
        const newForm = await response.json();
        toast.success(`Form ${status === 'published' ? 'published' : 'saved as draft'} successfully`);
        
        // Trigger refresh on forms page
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage({ type: 'FORM_CREATED' }, '*');
        }
        
        router.push('/forms');
      } else {
        const error = await response.json();
        throw new Error(error.message || 'Failed to save form');
      }
    } catch (error) {
      console.error('Error saving form:', error);
      toast.error(`Failed to ${status === 'published' ? 'publish' : 'save'} form`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddNewQuestion = () => {
    setIsAddingQuestion(true);
    setEditingQuestionIndex(null);
    setCurrentQuestion({
      question_text: '',
      question_type: 'short_text',
      is_required: false,
      options: [],
      attributes: ''
    });
  };

  // UI state: toggle for attributes area in Add Question card
  const [showAttributes, setShowAttributes] = useState(false);

  return (
    <div className="max-w-4xl mx-auto fade-in pb-12">
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push('/forms')}
          className="mb-2"
        >
          <FiArrowLeft className="mr-2" />
          Back to Forms
        </Button>
        <h1 className="text-2xl font-bold">Create New Score Builder Form</h1>
      </div>

      <Card className="mb-6">
        <Card.Header>
          <Card.Title>Form Details</Card.Title>
        </Card.Header>
        <Card.Content className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="title">
              Form Title <span className="text-red-500">*</span>
            </Label>
            <Input
              id="title"
              name="title"
              value={formData.title}
              onChange={handleFormChange}
              placeholder="Enter form title"
              className={errors.title ? 'border-red-500' : ''}
            />
            {errors.title && (
              <p className="text-red-500 text-sm mt-1">{errors.title}</p>
            )}
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description</Label>
            <textarea
              id="description"
              name="description"
              value={formData.description}
              onChange={handleFormChange}
              placeholder="Enter form description (optional)"
              rows={3}
              className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="form_type">Form Type</Label>
              <Select
                id="form_type"
                name="form_type"
                value={formData.form_type}
                onChange={handleFormChange}
              >
                {formTypes.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="start_date">
                Start Date <span className="text-red-500">*</span>
              </Label>
              <div className="relative">
                <Input
                  id="start_date"
                  name="start_date"
                  type="date"
                  value={formData.start_date}
                  onChange={handleFormChange}
                  min={new Date().toISOString().split('T')[0]}
                />
                <FiCalendar className="absolute right-3 top-3 h-4 w-4 text-gray-400 pointer-events-none" />
              </div>
              {errors.start_date && (
                <p className="text-red-500 text-sm mt-1">{errors.start_date}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="frequency">Frequency</Label>
              <Select
                id="frequency"
                name="frequency"
                value={formData.frequency}
                onChange={handleFormChange}
              >
                {frequencies.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="audience">Target Audience</Label>
              <Select
                id="audience"
                name="audience"
                value={formData.audience}
                onChange={handleFormChange}
              >
                {currentAudienceOptions.map(option => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </Select>
              {formData.audience === 'from_to' && formData.from_person_name && formData.to_person_name && (
                <div className="mt-2 p-3 bg-primary-50 border border-primary-200 rounded-md">
                  <div className="text-sm font-medium text-primary-800">Selected Persons:</div>
                  <div className="text-sm text-primary-600 mt-1">
                    <strong>{formData.from_person_name}</strong> will fill the form about <strong>{formData.to_person_name}</strong>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsPersonSelectorOpen(true);
                      loadEmployees();
                    }}
                    className="mt-2"
                  >
                    Change Selection
                  </Button>
                </div>
              )}
            </div>
          </div>

          {/* Project Allocation Month - Only show for Monthly Project Review */}
          {formData.form_type === 'monthly_project_review' && (
            <div className="space-y-2">
              <Label htmlFor="allocation_month">
                Starting Project Allocation Month <span className="text-red-500">*</span>
              </Label>
              <Select
                id="allocation_month"
                name="allocation_month"
                value={formData.allocation_month}
                onChange={handleFormChange}
                className={errors.allocation_month ? 'border-red-500' : ''}
              >
                <option value="">Select allocation month</option>
                {upcomingMonths.map(month => (
                  <option key={month.value} value={month.value}>
                    {month.label}
                  </option>
                ))}
              </Select>
              {errors.allocation_month && (
                <p className="text-red-500 text-sm mt-1">{errors.allocation_month}</p>
              )}
              <p className="text-sm text-gray-500">
                Select the month for which project allocations will be reviewed (current month onwards, up to 6 months ahead)
              </p>
            </div>
          )}
        </Card.Content>
      </Card>

      <div className="flex justify-between items-center mb-6">
        <h2 className="text-xl font-semibold">Form Questions</h2>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setShowAttributes(prev => !prev)}
          >
            Attribute
          </Button>
        </div>
      </div>

      {showAttributes && (
        <Card className="mb-6">
          <Card.Content className="space-y-3">
            <div className="space-y-2">
              <Label htmlFor="attributes_text">Attributes</Label>
              <textarea
                id="attributes_text"
                value={currentQuestion.attributes || ''}
                onChange={(e) => setCurrentQuestion(prev => ({ ...prev, attributes: e.target.value }))}
                placeholder="Enter attributes (one per line or comma-separated)"
                rows={4}
                className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              />
            </div>
            <div>
              <Button
                type="button"
                size="sm"
                onClick={async () => {
                  const text = currentQuestion.attributes || '';
                  if (!text.trim()) {
                    toast.error('Please enter attributes before generating');
                    return;
                  }
                  try {
                    setIsGenerating(true);
                    const res = await fetch('/api/forms/generate-questions', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify({ attributes: text })
                    });
                    const data = await res.json();
                    if (!res.ok) throw new Error(data.message || 'Failed to generate');
                    setSuggestedQuestions(Array.isArray(data.suggestions) ? data.suggestions : []);
                    if (!data.suggestions || data.suggestions.length === 0) {
                      toast.info('No suggestions generated');
                    } else {
                      toast.success('Suggestions generated');
                    }
                  } catch (err) {
                    console.error(err);
                    toast.error('Failed to generate questions');
                  } finally {
                    setIsGenerating(false);
                  }
                }}
              >
                {isGenerating ? 'Generating...' : 'Generate Questions'}
              </Button>
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Suggested Questions (from Attributes via Gemini) */}
      {suggestedQuestions && suggestedQuestions.length > 0 && (
        <Card className="mb-6">
          <Card.Header>
            <Card.Title>Suggested Questions</Card.Title>
            <Card.Description>Generated from attributes. Review and add manually.</Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              {suggestedQuestions.map((q, idx) => (
                <div key={idx} className="p-3 border rounded-md">
                  <div className="text-sm text-gray-500 mb-1">{q.question_type || 'short_text'}</div>
                  <div className="font-medium">{q.question_text || JSON.stringify(q)}</div>
                  {Array.isArray(q.options) && q.options.length > 0 && (
                    <div className="mt-2 text-sm text-gray-600">
                      Options: {q.options.map((o) => (o.label || o)).join(', ')}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Question List */}
      {questions.length === 0 ? (
        <div className="bg-gray-50 border-2 border-dashed border-gray-300 rounded-lg p-8 text-center mb-6">
          <p className="text-gray-500">No questions added yet. Click the &quot;Add Question&quot; button to create your first question.</p>
        </div>
      ) : (
        <div className="space-y-4 mb-6">
          {questions.map((question, index) => (
            (isAddingQuestion && editingQuestionIndex === index) ? (
              <Card key={index} className="mb-6 border-primary-200 shadow-md">
                <Card.Header>
                  <Card.Title>Edit Question</Card.Title>
                </Card.Header>
                <Card.Content className="space-y-6">
                  <div className="space-y-2">
                    <Label htmlFor="question_text">
                      Question Text <span className="text-red-500">*</span>
                    </Label>
                    <Input
                      id="question_text"
                      name="question_text"
                      value={currentQuestion.question_text}
                      onChange={handleQuestionChange}
                      placeholder="Enter your question"
                      className={errors.question_text ? 'border-red-500' : ''}
                    />
                    {errors.question_text && (
                      <p className="text-red-500 text-sm mt-1">{errors.question_text}</p>
                    )}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div className="space-y-2">
                      <Label htmlFor="question_type">Question Type</Label>
                      <Select
                        id="question_type"
                        name="question_type"
                        value={currentQuestion.question_type}
                        onChange={handleQuestionChange}
                      >
                        {questionTypes.map(option => (
                          <option key={option.value} value={option.value}>
                            {option.label}
                          </option>
                        ))}
                      </Select>
                    </div>

                    <div className="flex items-end space-x-2">
                      <div className="flex items-center h-10">
                        <input
                          type="checkbox"
                          id="is_required"
                          name="is_required"
                          checked={currentQuestion.is_required}
                          onChange={handleQuestionChange}
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                        />
                        <Label htmlFor="is_required" className="ml-2">
                          Required Question
                        </Label>
                      </div>
                    </div>
                  </div>

                  {/* Options for multiple choice, checkbox, and dropdown */}
                  {['multiple_choice', 'checkbox', 'dropdown'].includes(currentQuestion.question_type) && (
                    <div className="space-y-4">
                      <Label>
                        Options <span className="text-red-500">*</span>
                      </Label>
                      <div className="flex space-x-2">
                        <Input
                          value={currentOption}
                          onChange={handleOptionChange}
                          placeholder="Enter an option"
                          className="flex-1"
                          onKeyPress={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              addOption();
                            }
                          }}
                        />
                        <Button
                          onClick={addOption}
                          disabled={!currentOption.trim()}
                          className="flex-shrink-0"
                        >
                          Add
                        </Button>
                      </div>
                      {errors.options && (
                        <p className="text-red-500 text-sm">{errors.options}</p>
                      )}
                      {currentQuestion.options.length > 0 ? (
                        <div className="space-y-2">
                          {currentQuestion.options.map((option, optIndex) => (
                            <div key={optIndex} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                              <span>{option}</span>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => removeOption(optIndex)}
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                              >
                                <FiTrash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-sm text-gray-500">No options added yet.</p>
                      )}
                    </div>
                  )}
                </Card.Content>
                <Card.Footer className="flex justify-end space-x-2 border-t pt-6">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setIsAddingQuestion(false);
                      setEditingQuestionIndex(null);
                      setCurrentQuestion({
                        question_text: '',
                        question_type: 'short_text',
                        is_required: false,
                        options: []
                      });
                      setErrors({});
                    }}
                  >
                    Cancel
                  </Button>
                  <Button onClick={addQuestion}>
                    Update Question
                  </Button>
                </Card.Footer>
              </Card>
            ) : (
              <Card key={index} className="transition-all duration-300 hover:shadow-sm">
                <Card.Content className="flex justify-between items-start">
                  <div className="flex-1">
                    <div className="flex items-center mb-1">
                      <h3 className="font-medium mr-2">{question.question_text}</h3>
                      {question.is_required && (
                        <span className="text-red-500 text-sm">*</span>
                      )}
                    </div>
                    <div className="flex items-center text-sm text-gray-500">
                      <span className="bg-gray-100 px-2 py-0.5 rounded-full text-xs">
                        {questionTypes.find(t => t.value === question.question_type)?.label || question.question_type}
                      </span>
                    </div>
                    {['multiple_choice', 'checkbox', 'dropdown'].includes(question.question_type) && question.options.length > 0 && (
                      <div className="mt-3">
                        <p className="text-xs text-gray-500 mb-1">Options:</p>
                        <div className="flex flex-wrap gap-1">
                          {question.options.map((option, optIndex) => (
                            <span key={optIndex} className="bg-gray-100 text-gray-700 text-xs px-2 py-1 rounded">
                              {option}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  <div className="flex space-x-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => editQuestion(index)}
                      className="flex items-center"
                    >
                      <FiEdit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => removeQuestion(index)}
                      className="flex items-center text-red-600 border-red-200 hover:bg-red-50"
                    >
                      <FiTrash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </Card.Content>
              </Card>
            )
          ))}
        </div>
      )}

      {/* Add Question form at the bottom only when adding a new question */}
      {isAddingQuestion && editingQuestionIndex === null && (
        <Card className="mb-6 border-primary-200 shadow-md">
          <Card.Header>
            <div className="flex items-center justify-between w-full">
              <Card.Title>Add New Question</Card.Title>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setShowAttributes(prev => !prev)}
              >
                Attribute
              </Button>
            </div>
          </Card.Header>
          <Card.Content className="space-y-6">
            {showAttributes && (
              <div className="space-y-2">
                <Label htmlFor="question_attributes">Attributes</Label>
                <textarea
                  id="question_attributes"
                  name="attributes"
                  value={currentQuestion.attributes || ''}
                  onChange={(e) => setCurrentQuestion(prev => ({ ...prev, attributes: e.target.value }))}
                  placeholder="Enter attributes (plain text)"
                  rows={3}
                  className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
                />
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    size="sm"
                    onClick={async () => {
                      if (!currentQuestion.attributes || currentQuestion.attributes.trim().length === 0) {
                        toast.error('Please enter attributes before generating');
                        return;
                      }
                      try {
                        setIsGenerating(true);
                        const res = await fetch('/api/forms/generate-questions', {
                          method: 'POST',
                          headers: { 'Content-Type': 'application/json' },
                          body: JSON.stringify({ attributes: currentQuestion.attributes })
                        });
                        const data = await res.json();
                        if (!res.ok) throw new Error(data.message || 'Failed to generate');
                        setSuggestedQuestions(Array.isArray(data.suggestions) ? data.suggestions : []);
                        if (!data.suggestions || data.suggestions.length === 0) {
                          toast.info('No suggestions generated');
                        } else {
                          toast.success('Suggestions generated');
                        }
                      } catch (err) {
                        console.error(err);
                        toast.error('Failed to generate questions');
                      } finally {
                        setIsGenerating(false);
                      }
                    }}
                  >
                    {isGenerating ? 'Generating...' : 'Generate Questions'}
                  </Button>
                </div>
              </div>
            )}
            <div className="space-y-2">
              <Label htmlFor="question_text">
                Question Text <span className="text-red-500">*</span>
              </Label>
              <Input
                id="question_text"
                name="question_text"
                value={currentQuestion.question_text}
                onChange={handleQuestionChange}
                placeholder="Enter your question"
                className={errors.question_text ? 'border-red-500' : ''}
              />
              {errors.question_text && (
                <p className="text-red-500 text-sm mt-1">{errors.question_text}</p>
              )}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-2">
                <Label htmlFor="question_type">Question Type</Label>
                <Select
                  id="question_type"
                  name="question_type"
                  value={currentQuestion.question_type}
                  onChange={handleQuestionChange}
                >
                  {questionTypes.map(option => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="flex items-end space-x-2">
                <div className="flex items-center h-10">
                  <input
                    type="checkbox"
                    id="is_required"
                    name="is_required"
                    checked={currentQuestion.is_required}
                    onChange={handleQuestionChange}
                    className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                  />
                  <Label htmlFor="is_required" className="ml-2">
                    Required Question
                  </Label>
                </div>
              </div>
            </div>
            {/* Options for multiple choice, checkbox, and dropdown */}
            {['multiple_choice', 'checkbox', 'dropdown'].includes(currentQuestion.question_type) && (
              <div className="space-y-4">
                <Label>
                  Options <span className="text-red-500">*</span>
                </Label>
                <div className="flex space-x-2">
                  <Input
                    value={currentOption}
                    onChange={handleOptionChange}
                    placeholder="Enter an option"
                    className="flex-1"
                    onKeyPress={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addOption();
                      }
                    }}
                  />
                  <Button
                    onClick={addOption}
                    disabled={!currentOption.trim()}
                    className="flex-shrink-0"
                  >
                    Add
                  </Button>
                </div>
                {errors.options && (
                  <p className="text-red-500 text-sm">{errors.options}</p>
                )}
                {currentQuestion.options.length > 0 ? (
                  <div className="space-y-2">
                    {currentQuestion.options.map((option, index) => (
                      <div key={index} className="flex items-center justify-between bg-gray-50 p-2 rounded">
                        <span>{option}</span>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOption(index)}
                          className="text-red-500 hover:text-red-700 hover:bg-red-50 h-8 w-8 p-0"
                        >
                          <FiTrash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No options added yet.</p>
                )}
              </div>
            )}
          </Card.Content>
          <Card.Footer className="flex justify-end space-x-2 border-t pt-6">
            <Button
              variant="outline"
              onClick={() => {
                setIsAddingQuestion(false);
                setEditingQuestionIndex(null);
                setCurrentQuestion({
                  question_text: '',
                  question_type: 'short_text',
                  is_required: false,
                  options: []
                });
                setErrors({});
              }}
            >
              Cancel
            </Button>
            <Button onClick={addQuestion}>
              Add Question
            </Button>
          </Card.Footer>
        </Card>
      )}

      {/* Always show Add Question button at the bottom unless adding/editing */}
      {!isAddingQuestion && editingQuestionIndex === null && (
        <div className="flex justify-center mt-6">
          <Button
            onClick={handleAddNewQuestion}
            className="flex items-center"
          >
            <FiPlus className="mr-2" />
            Add Question
          </Button>
        </div>
      )}

      <div className="flex justify-between mt-8">
        <Button
          variant="outline"
          onClick={() => setIsPreviewModalOpen(true)}
          className="flex items-center"
          disabled={questions.length === 0}
        >
          <FiEye className="mr-2" />
          Preview Form
        </Button>
        
        <div className="space-x-2">
          <Button
            variant="outline"
            onClick={() => router.push('/forms')}
            disabled={isSubmitting}
          >
            Cancel
          </Button>
          <Button
            variant="outline"
            onClick={() => saveForm('draft')}
            disabled={isSubmitting}
            className="flex items-center"
          >
            <FiSave className="mr-2" />
            {isSubmitting && formData.status === 'draft' ? 'Saving...' : 'Save Draft'}
          </Button>
          <Button
            onClick={() => saveForm('published')}
            disabled={isSubmitting || questions.length === 0}
            className="flex items-center"
          >
            <FiCheck className="mr-2" />
            {isSubmitting && formData.status === 'published' ? 'Publishing...' : 'Publish Form'}
          </Button>
        </div>
      </div>

      {/* Preview Modal */}
      <Modal
        isOpen={isPreviewModalOpen}
        onClose={() => setIsPreviewModalOpen(false)}
        title={formData.title || 'Form Preview'}
        description={formData.description}
        size="2xl"
        footer={
          <Button 
            onClick={() => setIsPreviewModalOpen(false)}
          >
            Close Preview
          </Button>
        }
      >
        <div className="space-y-6">
          {questions.length === 0 ? (
            <p className="text-center text-gray-500">No questions to preview.</p>
          ) : (
            questions.map((question, index) => (
              <div key={index} className="space-y-2">
                <div className="flex items-center">
                  <Label className="text-md font-medium">{question.question_text}</Label>
                  {question.is_required && <span className="text-red-500 ml-1">*</span>}
                </div>
                
                {question.question_type === 'short_text' && (
                  <Input disabled placeholder="Short text answer" />
                )}
                
                {question.question_type === 'long_text' && (
                  <textarea 
                    disabled 
                    placeholder="Long text answer" 
                    className="flex w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
                    rows={3}
                  />
                )}
                
                {question.question_type === 'multiple_choice' && (
                  <div className="space-y-2">
                    {question.options.map((option, optIndex) => (
                      <div key={optIndex} className="flex items-center">
                        <input 
                          type="radio" 
                          name={`question-${index}`} 
                          id={`option-${index}-${optIndex}`} 
                          disabled 
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                        />
                        <label htmlFor={`option-${index}-${optIndex}`} className="ml-2 text-sm text-gray-700">
                          {option}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
                
                {question.question_type === 'checkbox' && (
                  <div className="space-y-2">
                    {question.options.map((option, optIndex) => (
                      <div key={optIndex} className="flex items-center">
                        <input 
                          type="checkbox" 
                          id={`option-${index}-${optIndex}`} 
                          disabled 
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
                        />
                        <label htmlFor={`option-${index}-${optIndex}`} className="ml-2 text-sm text-gray-700">
                          {option}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
                
                {question.question_type === 'dropdown' && (
                  <Select disabled>
                    <option>Select an option</option>
                    {question.options.map((option, optIndex) => (
                      <option key={optIndex}>{option}</option>
                    ))}
                  </Select>
                )}
                
                {question.question_type === 'linear_scale' && (
                  <div className="flex items-center space-x-4">
                    {[1, 2, 3, 4, 5].map(num => (
                      <div key={num} className="flex flex-col items-center">
                        <input 
                          type="radio" 
                          name={`question-${index}`} 
                          id={`scale-${index}-${num}`} 
                          disabled 
                          className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300"
                        />
                        <label htmlFor={`scale-${index}-${num}`} className="mt-1 text-sm text-gray-700">
                          {num}
                        </label>
                      </div>
                    ))}
                  </div>
                )}
                
                {question.question_type === 'date' && (
                  <Input type="date" disabled />
                )}
                
                {question.question_type === 'time' && (
                  <Input type="time" disabled />
                )}
                
                {question.question_type === 'audio' && (
                  <div className="space-y-2">
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        disabled
                        className="inline-flex items-center px-3 py-2 border border-gray-300 shadow-sm text-sm leading-4 font-medium rounded-md text-gray-700 bg-white hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <svg className="w-4 h-4 mr-2" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                        </svg>
                        Record Audio
                      </button>
                      <span className="text-sm text-gray-500">(Audio recording will be available during form submission)</span>
                    </div>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </Modal>

      {/* Person Selector Modal */}
      <Modal
        isOpen={isPersonSelectorOpen}
        onClose={cancelPersonSelection}
        title="Select From and To Persons"
        description="Choose who will fill the form and who the form is about"
        size="2xl"
        footer={
          <div className="flex justify-end space-x-2">
            <Button variant="outline" onClick={cancelPersonSelection}>
              Cancel
            </Button>
            <Button onClick={confirmPersonSelection}>
              Confirm Selection
            </Button>
          </div>
        }
      >
        <div className="space-y-6">
          {/* From Person Selection */}
          <div className="space-y-3">
            <EmployeeSelector
              value={selectedFromPerson}
              onChange={(person) => handlePersonSelect(person, 'from')}
              label="From Person (Who will fill the form)"
              placeholder="Search and select employee who will fill the form..."
              required={true}
              employees={allEmployees || []}
            />
          </div>

          {/* To Person Selection */}
          <div className="space-y-3">
            <EmployeeSelector
              value={selectedToPerson}
              onChange={(person) => handlePersonSelect(person, 'to')}
              label="To Person (Who the form is about)"
              placeholder="Search and select employee who the form is about..."
              required={true}
              employees={allEmployees || []}
            />
          </div>

          {/* Summary */}
          {selectedFromPerson && selectedToPerson && (
            <div className="p-4 bg-gray-50 border rounded-md">
              <div className="text-sm font-medium text-gray-800 mb-2">Form Assignment Summary:</div>
              <div className="text-sm text-gray-600">
                <strong>{selectedFromPerson.name}</strong> will fill the form about <strong>{selectedToPerson.name}</strong>
              </div>
            </div>
          )}
        </div>
      </Modal>
    </div>
  );
}
