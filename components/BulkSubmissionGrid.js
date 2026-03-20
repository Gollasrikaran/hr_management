import { useState, useEffect } from 'react';
import { FiSave, FiDownload, FiUpload, FiX, FiCheck, FiAlertCircle } from 'react-icons/fi';
import { Button } from './Button';
import { Card } from './Card';
import { Input } from './Input';
import { Select } from './Select';
import { Textarea } from './Textarea';
import { StarRating } from './StarRating';
import { toast } from 'react-toastify';

export function BulkSubmissionGrid({ 
  form, 
  employees, 
  currentUser, 
  onSubmit, 
  onCancel,
  existingSubmissions = []
}) {
  const [gridData, setGridData] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [selectedEmployees, setSelectedEmployees] = useState([]);
  const [filters, setFilters] = useState({
    department: '',
    search: ''
  });

  // Get the appropriate title based on form audience
  const getTitle = () => {
    if (form.audience === 'pm_to_employee') {
      return 'Bulk Employee Review';
    } else if (form.audience === 'tl_to_members') {
      return 'Bulk Team Member Review';
    }
    return 'Bulk Employee Review';
  };

  // Initialize grid data when form or employees change
  useEffect(() => {
    if (form && employees) {
      const initialData = {};
      employees.forEach(employee => {
        initialData[employee.id] = {};
        form.questions?.forEach(question => {
          initialData[employee.id][question.id] = '';
        });
      });
      setGridData(initialData);
      setSelectedEmployees(employees.map(emp => emp.id));
    }
  }, [form, employees]);

  // Filter employees based on search and department
  const filteredEmployees = employees?.filter(employee => {
    const matchesSearch = !filters.search || 
      employee.name.toLowerCase().includes(filters.search.toLowerCase()) ||
      employee.email.toLowerCase().includes(filters.search.toLowerCase());
    
    const matchesDepartment = !filters.department || 
      employee.department_id === filters.department;
    
    return matchesSearch && matchesDepartment;
  }) || [];

  // Get unique departments for filter
  const departmentMap = new Map();
  employees?.forEach(emp => {
    if (emp.department_id && emp.department_name) {
      departmentMap.set(emp.department_id, emp.department_name);
    }
  });
  const departments = Array.from(departmentMap.entries()).map(([id, name]) => ({ id, name }));

  const handleCellChange = (employeeId, questionId, value) => {
    setGridData(prev => ({
      ...prev,
      [employeeId]: {
        ...prev[employeeId],
        [questionId]: value
      }
    }));
  };

  const handleEmployeeToggle = (employeeId) => {
    setSelectedEmployees(prev => 
      prev.includes(employeeId) 
        ? prev.filter(id => id !== employeeId)
        : [...prev, employeeId]
    );
  };

  const handleSelectAll = () => {
    setSelectedEmployees(filteredEmployees.map(emp => emp.id));
  };

  const handleDeselectAll = () => {
    setSelectedEmployees([]);
  };

  const renderQuestionInput = (question, value, employeeId, questionId) => {
    const handleChange = (newValue) => {
      handleCellChange(employeeId, questionId, newValue);
    };

    switch (question.type) {
      case 'short_text':
      case 'text':
        return (
          <Input
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Enter text..."
            className="text-xs p-1 h-8"
          />
        );

      case 'long_text':
      case 'textarea':
        return (
          <Textarea
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Enter text..."
            className="text-xs p-1 h-8 resize-none"
            rows={1}
          />
        );

      case 'star_rating':
        return (
          <div className="flex justify-center">
            <StarRating
              value={parseInt(value) || 0}
              maxStars={10}
              onChange={handleChange}
              size="sm"
              showValue={false}
            />
          </div>
        );

      case 'dropdown':
      case 'select':
        return (
          <Select
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            className="text-xs p-1 h-8"
          >
            <option value="">Select...</option>
            {question.options?.map((option, idx) => (
              <option key={idx} value={option.value || option}>
                {option.label || option}
              </option>
            ))}
          </Select>
        );

      case 'multiple_choice':
      case 'radio':
        return (
          <Select
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            className="text-xs p-1 h-8"
          >
            <option value="">Select...</option>
            {question.options?.map((option, idx) => (
              <option key={idx} value={option.value || option}>
                {option.label || option}
              </option>
            ))}
          </Select>
        );

      case 'checkbox':
        return (
          <div className="flex flex-wrap gap-1">
            {question.options?.slice(0, 3).map((option, idx) => {
              const optionValue = option.value || option;
              const currentValues = Array.isArray(value) ? value : (value ? [value] : []);
              const isChecked = currentValues.includes(optionValue);
              
              return (
                <label key={idx} className="flex items-center text-xs">
                  <input
                    type="checkbox"
                    checked={isChecked}
                    onChange={(e) => {
                      let newValues;
                      if (e.target.checked) {
                        newValues = [...currentValues, optionValue];
                      } else {
                        newValues = currentValues.filter(v => v !== optionValue);
                      }
                      handleChange(newValues);
                    }}
                    className="mr-1 w-3 h-3"
                  />
                  {option.label || option}
                </label>
              );
            })}
            {question.options?.length > 3 && (
              <span className="text-xs text-gray-500">+{question.options.length - 3} more</span>
            )}
          </div>
        );

      case 'linear_scale':
        return (
          <Select
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            className="text-xs p-1 h-8"
          >
            <option value="">Select...</option>
            {[...Array(question.max_score || 5)].map((_, i) => (
              <option key={i} value={i + 1}>{i + 1}</option>
            ))}
          </Select>
        );

      case 'time':
        return (
          <Input
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            type="time"
            className="text-xs p-1 h-8"
          />
        );

      case 'audio':
        return (
          <div className="text-center">
            <div className="text-xs text-gray-500 p-2 border border-gray-200 rounded bg-gray-50">
              Audio recording not available in bulk view
            </div>
          </div>
        );

      default:
        return (
          <Input
            value={value || ''}
            onChange={(e) => handleChange(e.target.value)}
            placeholder="Enter..."
            className="text-xs p-1 h-8"
          />
        );
    }
  };

  const handleSubmit = async () => {
    if (selectedEmployees.length === 0) {
      toast.error(`Please select at least one ${form.audience === 'tl_to_members' ? 'team member' : 'employee'}`);
      return;
    }

    // Filter employees that have actual data filled in
    const employeesWithData = selectedEmployees.filter(employeeId => {
      const employeeData = gridData[employeeId] || {};
      const questions = form.questions || [];
      
      // Check if at least one question has been answered
      return questions.some(question => {
        const answer = employeeData[question.id];
        return answer !== undefined && answer !== null && answer !== '';
      });
    });

    if (employeesWithData.length === 0) {
      toast.error(`Please fill in at least one answer for the selected ${form.audience === 'tl_to_members' ? 'team members' : 'employees'}`);
      return;
    }

    setIsSubmitting(true);
    try {
      const submissions = employeesWithData.map(employeeId => {
        const employee = employees.find(emp => emp.id === employeeId);
        return {
          form_id: form.id,
          filled_by_id: currentUser.id || currentUser.employee_id,
          filled_by_email: currentUser.email,
          filled_by_name: currentUser.name,
          filled_for_id: employeeId,
          filled_for_email: employee.email,
          filled_for_name: employee.name,
          answers: gridData[employeeId] || {},
          status: 'completed',
          submitted_at: new Date().toISOString()
        };
      });

      await onSubmit(submissions);
      toast.success(`Successfully submitted ${submissions.length} reviews`);
    } catch (error) {
      console.error('Bulk submission error:', error);
      toast.error('Failed to submit reviews');
    } finally {
      setIsSubmitting(false);
    }
  };

  const getSubmissionStatus = (employeeId) => {
    const existing = existingSubmissions.find(sub => 
      sub.filled_for_id === employeeId && sub.form_id === form.id
    );
    return existing ? 'completed' : 'pending';
  };

  // Count employees with data
  const getEmployeesWithDataCount = () => {
    const questions = form.questions || [];
    return selectedEmployees.filter(employeeId => {
      const employeeData = gridData[employeeId] || {};
      return questions.some(question => {
        const answer = employeeData[question.id];
        return answer !== undefined && answer !== null && answer !== '';
      });
    }).length;
  };

  // Check if employee has data
  const hasEmployeeData = (employeeId) => {
    const questions = form.questions || [];
    const employeeData = gridData[employeeId] || {};
    return questions.some(question => {
      const answer = employeeData[question.id];
      return answer !== undefined && answer !== null && answer !== '';
    });
  };

  return (
    <div className="space-y-4">
      {/* Header with filters and actions */}
      <Card>
        <Card.Content className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-4">
              <h3 className="text-lg font-semibold">{getTitle()}</h3>
              <span className="text-sm text-gray-500">
                {selectedEmployees.length} selected, {getEmployeesWithDataCount()} with data
              </span>
            </div>
            
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={handleSelectAll}
              >
                Select All
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleDeselectAll}
              >
                Deselect All
              </Button>
              <Button
                onClick={handleSubmit}
                disabled={isSubmitting || selectedEmployees.length === 0}
                size="sm"
              >
                {isSubmitting ? 'Submitting...' : `Submit ${getEmployeesWithDataCount()} Reviews`}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={onCancel}
              >
                Cancel
              </Button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-4 mt-4">
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Department:</label>
              <Select
                value={filters.department}
                onChange={(e) => setFilters(prev => ({ ...prev, department: e.target.value }))}
                className="w-40"
              >
                <option value="">All Departments</option>
                {departments.map(dept => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </Select>
            </div>
            
            <div className="flex items-center gap-2">
              <label className="text-sm font-medium">Search:</label>
              <Input
                value={filters.search}
                onChange={(e) => setFilters(prev => ({ ...prev, search: e.target.value }))}
                placeholder={`Search ${form.audience === 'tl_to_members' ? 'team members' : 'employees'}...`}
                className="w-48"
              />
            </div>
          </div>
        </Card.Content>
      </Card>

      {/* Excel-like Grid */}
      <div className="overflow-x-auto">
        <div className="min-w-full border border-gray-200 rounded-lg">
          {/* Header Row */}
          <div className="bg-gray-50 border-b border-gray-200 sticky top-0 z-10">
            <div className="flex">
              {/* Employee selection column */}
              <div className="w-48 p-3 border-r border-gray-200 bg-gray-50">
                <div className="flex items-center justify-between">
                  <span className="font-medium text-sm">
                    {form.audience === 'tl_to_members' ? 'Team Member' : 'Employee'}
                  </span>
                  <span className="text-xs text-gray-500">Select</span>
                </div>
              </div>
              
              {/* Question columns */}
              {form.questions?.map((question, qIndex) => (
                <div key={question.id} className="w-48 p-3 border-r border-gray-200 bg-gray-50">
                  <div className="text-xs font-medium text-gray-700">
                    {qIndex + 1}. {question.question || question.title}
                  </div>
                  <div className="text-xs text-gray-500 mt-1">
                    {question.type === 'star_rating' ? '1-10 stars' : question.type}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Data Rows */}
          <div className="max-h-96 overflow-y-auto">
            {filteredEmployees.map((employee, index) => {
              const isSelected = selectedEmployees.includes(employee.id);
              const submissionStatus = getSubmissionStatus(employee.id);
              
              return (
                <div 
                  key={employee.id} 
                  className={`flex border-b border-gray-200 hover:bg-gray-50 ${
                    submissionStatus === 'completed' ? 'bg-green-50' : ''
                  }`}
                >
                                     {/* Employee info and selection */}
                   <div className="w-48 p-3 border-r border-gray-200 flex items-center justify-between">
                     <div className="flex-1">
                       <div className="font-medium text-sm flex items-center gap-2">
                         {employee.name}
                         {hasEmployeeData(employee.id) && (
                           <div className="w-2 h-2 bg-blue-500 rounded-full" title="Has data filled"></div>
                         )}
                       </div>
                       <div className="text-xs text-gray-500">{employee.email}</div>
                       <div className="text-xs text-gray-400">{employee.department_name}</div>
                     </div>
                     <div className="flex items-center gap-2">
                       {submissionStatus === 'completed' && (
                         <FiCheck className="text-green-500 w-4 h-4" />
                       )}
                       <input
                         type="checkbox"
                         checked={isSelected}
                         onChange={() => handleEmployeeToggle(employee.id)}
                         className="w-4 h-4"
                       />
                     </div>
                   </div>
                  
                  {/* Question answers */}
                  {form.questions?.map((question) => (
                    <div key={question.id} className="w-48 p-2 border-r border-gray-200">
                      {renderQuestionInput(
                        question,
                        gridData[employee.id]?.[question.id],
                        employee.id,
                        question.id
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Legend */}
      <div className="flex items-center gap-4 text-sm text-gray-600">
        <div className="flex items-center gap-2">
          <div className="w-4 h-4 bg-green-50 border border-green-200 rounded"></div>
          <span>Already submitted</span>
        </div>
        <div className="flex items-center gap-2">
          <FiCheck className="text-green-500 w-4 h-4" />
          <span>Completed</span>
        </div>
        <div className="flex items-center gap-2">
          <div className="w-2 h-2 bg-blue-500 rounded-full"></div>
          <span>Has data filled</span>
        </div>
      </div>
    </div>
  );
} 