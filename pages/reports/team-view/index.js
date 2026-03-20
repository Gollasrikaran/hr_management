import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { FiArrowLeft, FiDownload, FiFilter, FiFileText, FiRefreshCw, FiSearch } from 'react-icons/fi';
import { Button } from '../../../components/Button';
import { Card } from '../../../components/Card';
import { Input } from '../../../components/Input';
import { Select } from '../../../components/Select';
import { Label } from '../../../components/Label';
import { StarRating } from '../../../components/StarRating';

export async function getServerSideProps(context) {
  try {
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
    const isTeamLead = user.role === 'team_lead';
    if (!isTeamLead) {
      return {
        redirect: {
          destination: '/unauthorized',
          permanent: false,
        },
      };
    }

    // Import data helpers server-side
    const { getForms, getEmployees, getDepartments, getFormSubmissions, getFormQuestions, getSubmissionAnswers } = require('../../../lib/data');

    const [forms, employees, departments, submissions] = await Promise.all([
      getForms(),
      getEmployees(),
      getDepartments ? getDepartments() : Promise.resolve([]),
      getFormSubmissions(),
    ]);

    // Get team lead's department
    const teamLeadEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
    const teamLeadDepartment = teamLeadEmployee ? departments.find(dept => dept.id === teamLeadEmployee.department_id) : null;
    
    // Filter employees to only team members
    const teamMembers = teamLeadDepartment ? employees.filter(emp => emp.department_id === teamLeadDepartment.id) : [];
    
    // Filter submissions to only team members
    const teamSubmissions = submissions.filter(s => 
      teamMembers.some(member => member.id === s.employee_id || member.email === s.filled_by_email)
    ).map(submission => {
      // Add form title to each submission
      const form = forms.find(f => f.id === submission.form_id);
      return {
        ...submission,
        form_title: form?.title || 'Unknown Form',
        form_type: form?.form_type || 'feedback'
      };
    });

    // Get all questions for forms that have team submissions with scores
    const allQuestions = [];
    
    const formsWithScores = forms.filter(f => {
      const hasTeamSubmissions = teamSubmissions.some(s => 
        s.form_id === f.id && s.total_score !== null && s.total_score !== undefined
      );
      return hasTeamSubmissions;
    });
    
    for (const form of formsWithScores) {
      try {
        const questions = await getFormQuestions(form.id);
        allQuestions.push(...questions.map(q => ({ ...q, form_id: form.id, form_title: form.title })));
      } catch (error) {
        console.error(`Error fetching questions for form ${form.id}:`, error);
      }
    }

    // Get submission answers for team submissions
    const allSubmissionAnswers = [];
    for (const submission of teamSubmissions) {
      try {
        const answers = await getSubmissionAnswers(submission.id);
        allSubmissionAnswers.push(...answers.map(a => ({ ...a, submission_id: submission.id })));
      } catch (error) {
        console.error(`Error fetching answers for submission ${submission.id}:`, error);
      }
    }

    // Serialize dates
    const serializeDates = (obj) => {
      if (!obj) return obj;
      if (obj instanceof Date) return obj.toISOString();
      if (Array.isArray(obj)) return obj.map(serializeDates);
      if (typeof obj === 'object') {
        const serialized = {};
        for (const [key, value] of Object.entries(obj)) {
          if (value instanceof Date) {
            serialized[key] = value.toISOString();
          } else if (Array.isArray(value)) {
            serialized[key] = value.map(serializeDates);
          } else if (typeof value === 'object' && value !== null) {
            serialized[key] = serializeDates(value);
          } else {
            serialized[key] = value;
          }
        }
        return serialized;
      }
      return obj;
    };

    const serializedForms = forms.map(serializeDates);
    const serializedEmployees = teamMembers.map(serializeDates);
    const serializedDepartments = departments.map(serializeDates);
    const serializedSubmissions = teamSubmissions.map(serializeDates);
    const serializedQuestions = allQuestions.map(serializeDates);
    const serializedSubmissionAnswers = allSubmissionAnswers.map(serializeDates);

    return {
      props: {
        initialForms: serializedForms,
        initialEmployees: serializedEmployees,
        initialDepartments: serializedDepartments,
        initialSubmissions: serializedSubmissions,
        initialQuestions: serializedQuestions,
        initialSubmissionAnswers: serializedSubmissionAnswers,
        teamLeadDepartment: teamLeadDepartment ? serializeDates(teamLeadDepartment) : null,
        user,
      },
    };
  } catch (error) {
    console.error('Error loading team lead view data:', error);
    return {
      props: {
        initialForms: [],
        initialEmployees: [],
        initialDepartments: [],
        initialSubmissions: [],
        initialQuestions: [],
        initialSubmissionAnswers: [],
        teamLeadDepartment: null,
        user: null,
      },
    };
  }
}

export default function TeamLeadView({ 
  initialForms, 
  initialEmployees, 
  initialDepartments, 
  initialSubmissions, 
  initialQuestions, 
  initialSubmissionAnswers,
  teamLeadDepartment,
  user 
}) {
  const router = useRouter();
  const [forms, setForms] = useState(initialForms);
  const [employees, setEmployees] = useState(initialEmployees);
  const [departments, setDepartments] = useState(initialDepartments);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [questions, setQuestions] = useState(initialQuestions);
  const [submissionAnswers, setSubmissionAnswers] = useState(initialSubmissionAnswers);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState('list'); // 'list' | 'table'
  const [selectedForm, setSelectedForm] = useState(null);
  const [filters, setFilters] = useState({
    search: '',
    department: '',
    employee: '',
    form: '',
    month: '',
    year: '',
    status: '',
  });

  const clearFilters = () => setFilters({ search: '', department: '', employee: '', form: '', month: '', year: '', status: '' });

  // Filter submissions based on current filters
  const filtered = useMemo(() => {
    return submissions.filter((s) => {
      const matchesSearch = !filters.search || 
        (s.form_title || '').toLowerCase().includes(filters.search.toLowerCase()) ||
        (s.filled_by_name || s.employee_name || '').toLowerCase().includes(filters.search.toLowerCase()) ||
        (s.filled_for_name || '').toLowerCase().includes(filters.search.toLowerCase()) ||
        (s.filled_by_email || '').toLowerCase().includes(filters.search.toLowerCase());
      
      const matchesDepartment = !filters.department || s.department_id === filters.department;
      const matchesEmployee = !filters.employee || s.employee_id === filters.employee;
      const matchesForm = !filters.form || s.form_id === filters.form;
      const matchesStatus = !filters.status || s.status === filters.status;
      
      const submissionDate = s.submitted_at ? new Date(s.submitted_at) : null;
      const matchesMonth = !filters.month || (submissionDate && String(submissionDate.getMonth() + 1).padStart(2, '0') === filters.month);
      const matchesYear = !filters.year || (submissionDate && String(submissionDate.getFullYear()) === filters.year);
      
      return matchesSearch && matchesDepartment && matchesEmployee && matchesForm && matchesStatus && matchesMonth && matchesYear;
    });
  }, [submissions, filters]);

  // Group submissions by form for tabular view
  const groupedSubmissions = useMemo(() => {
    if (viewMode !== 'table') return [];
    
    return filtered
      .filter((s) => s.submitted_at && (s.status !== 'pending'))
      .reduce((groups, s) => {
        const key = s.form_id;
        if (!groups[key]) {
          groups[key] = {
            formId: s.form_id,
            formTitle: s.form_title || 'Untitled Form',
            submissions: []
          };
        }
        groups[key].submissions.push(s);
        return groups;
      }, {});
  }, [filtered, viewMode]);

  // Auto-select form when form filter is applied
  useEffect(() => {
    if (filters.form && viewMode === 'table') {
      const formSubmissions = Object.values(groupedSubmissions).find(group => group.formId === filters.form);
      if (formSubmissions) {
        setSelectedForm(formSubmissions);
      }
    } else if (!filters.form) {
      setSelectedForm(null);
    }
  }, [filters.form, viewMode, groupedSubmissions]);

  // Clear selected form when filters change
  useEffect(() => {
    if (viewMode === 'table' && !filters.form) {
      setSelectedForm(null);
    }
  }, [filters, viewMode]);

  const selectView = (mode) => {
    setViewMode(mode);
    setSelectedForm(null);
    router.push(`/reports/team-view?mode=${mode}`, undefined, { shallow: true });
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/forms/submissions', { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        // Filter to only team members' submissions
        const teamSubmissions = data.allSubmissions.filter(s => 
          employees.some(member => member.id === s.employee_id || member.email === s.filled_by_email)
        );
        setSubmissions(teamSubmissions);
      }
    } catch (e) {
      console.error('Failed to refresh submissions', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  const months = [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' },
  ];

  const years = useMemo(() => {
    const yearSet = new Set();
    submissions.forEach(s => {
      if (s.submitted_at) {
        yearSet.add(new Date(s.submitted_at).getFullYear());
      }
    });
    return Array.from(yearSet).sort((a, b) => b - a).map(year => ({ value: String(year), label: String(year) }));
  }, [submissions]);

  const onChange = (field, value) => {
    setFilters(prev => ({ ...prev, [field]: value }));
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'bg-green-100 text-green-800';
      case 'reviewed': return 'bg-blue-100 text-blue-800';
      case 'pending': return 'bg-yellow-100 text-yellow-800';
      default: return 'bg-gray-100 text-gray-800';
    }
  };

  const completed = filtered.filter((s) => s.status === 'completed' || s.status === 'reviewed').length;
  const pending = filtered.filter((s) => s.status === 'pending').length;

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-4">
                <Link href="/reports">
                  <a className="text-gray-500 hover:text-gray-700">
                    <FiArrowLeft className="h-5 w-5" />
                  </a>
                </Link>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Team Reports</h1>
                  <p className="text-gray-500">
                    View reports and ratings for your team members in {teamLeadDepartment?.name || 'Department'}
                  </p>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={refreshData} disabled={isRefreshing} className="flex items-center">
                <div className={`mr-2 ${isRefreshing ? 'animate-spin' : ''}`}>
                  <FiRefreshCw />
                </div>
                {isRefreshing ? 'Refreshing...' : 'Refresh'}
              </Button>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <Card>
            <Card.Header>
              <Card.Title className="text-sm font-medium text-gray-500">Total Submissions</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold text-gray-900">{filtered.length}</div>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title className="text-sm font-medium text-gray-500">Completed</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold text-green-600">{completed}</div>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title className="text-sm font-medium text-gray-500">Pending</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold text-yellow-600">{pending}</div>
            </Card.Content>
          </Card>
          <Card>
            <Card.Header>
              <Card.Title className="text-sm font-medium text-gray-500">Team Members</Card.Title>
            </Card.Header>
            <Card.Content>
              <div className="text-2xl font-bold text-blue-600">{employees.length}</div>
            </Card.Content>
          </Card>
        </div>

        {/* Filters */}
        <Card className="mb-8">
          <Card.Header>
            <Card.Title className="flex items-center">
              <FiFilter className="mr-2" />
              Filters
            </Card.Title>
          </Card.Header>
          <Card.Content>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <FiSearch className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
                  <Input id="search" placeholder="Search by name, email, form..." value={filters.search} onChange={(e) => onChange('search', e.target.value)} className="pl-10" />
                </div>
              </div>
              <div>
                <Label htmlFor="employee">Team Member</Label>
                <Select id="employee" value={filters.employee} onChange={(e) => onChange('employee', e.target.value)}>
                  <option value="">All Team Members</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name || emp.email}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="form">Form</Label>
                <Select id="form" value={filters.form} onChange={(e) => onChange('form', e.target.value)}>
                  <option value="">All Forms</option>
                  {forms.map((form) => (
                    <option key={form.id} value={form.id}>
                      {form.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="status">Status</Label>
                <Select id="status" value={filters.status} onChange={(e) => onChange('status', e.target.value)}>
                  <option value="">All Status</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="reviewed">Reviewed</option>
                </Select>
              </div>
              <div>
                <Label htmlFor="month">Month</Label>
                <Select id="month" value={filters.month} onChange={(e) => onChange('month', e.target.value)}>
                  <option value="">All Months</option>
                  {months.map((month) => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </Select>
              </div>
              <div>
                <Label htmlFor="year">Year</Label>
                <Select id="year" value={filters.year} onChange={(e) => onChange('year', e.target.value)}>
                  <option value="">All Years</option>
                  {years.map((year) => (
                    <option key={year.value} value={year.value}>
                      {year.label}
                    </option>
                  ))}
                </Select>
              </div>
            </div>
            <div className="mt-4 flex justify-end">
              <Button variant="outline" onClick={clearFilters}>
                Clear Filters
              </Button>
            </div>
          </Card.Content>
        </Card>

        {/* View Mode Toggle */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-4">
              <div className="flex bg-gray-100 rounded-lg p-1">
                <button
                  onClick={() => selectView('list')}
                  className={`px-3 py-1.5 text-sm ${viewMode === 'list' ? 'bg-primary-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
                >
                  Summary
                </button>
                <button
                  onClick={() => selectView('table')}
                  className={`px-3 py-1.5 text-sm ${viewMode === 'table' ? 'bg-primary-600 text-white' : 'text-gray-700 hover:bg-gray-50'}`}
                >
                  Tabular
                </button>
              </div>
              <div className="text-sm text-gray-500">
                {filtered.length} {filtered.length === 1 ? 'submission' : 'submissions'} found
                {Object.values(filters).some(f => f) && ' (Filtered)'}
              </div>
            </div>
          </div>
        </div>

        {/* Content */}
        {viewMode === 'list' ? (
          <Card>
            <Card.Header>
              <Card.Title>Team Submissions</Card.Title>
              <Card.Description>{filtered.length} {filtered.length === 1 ? 'submission' : 'submissions'} found</Card.Description>
            </Card.Header>
            <Card.Content>
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Form</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">From</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">To</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Score</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {filtered.map((s) => (
                      <tr key={s.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm font-medium text-gray-900">{s.form_title || 'Untitled Form'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{s.filled_by_name || s.employee_name || 'Unknown'}</div>
                          <div className="text-xs text-gray-500">{s.filled_by_email || '—'}</div>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <div className="text-sm text-gray-900">{s.filled_for_name || s.employee_name || '—'}</div>
                          <div className="text-xs text-gray-500">{s.filled_for_email || '—'}</div>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-500">{s.department_name || '—'}</td>
                        <td className="px-6 py-4 text-sm text-gray-500">{s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : '—'}</td>
                        <td className="px-6 py-4 whitespace-nowrap">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            s.status === 'completed' ? 'bg-green-100 text-green-800' :
                            s.status === 'reviewed' ? 'bg-blue-100 text-blue-800' :
                            'bg-yellow-100 text-yellow-800'
                          }`}>{(s.status || 'pending').replace(/^./, (c) => c.toUpperCase())}</span>
                        </td>
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                          {s.total_score !== null && s.total_score !== undefined ? (
                            <span className="font-medium">
                              {s.total_score}/{s.max_possible_score || 'N/A'}
                            </span>
                          ) : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Card.Content>
          </Card>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left Panel - Forms List */}
            <div className="lg:col-span-1">
              <Card>
                <Card.Header>
                  <Card.Title>Forms with Ratings</Card.Title>
                  <Card.Description>Click a form to view detailed ratings</Card.Description>
                </Card.Header>
                <Card.Content>
                  <div className="space-y-2">
                    {Object.values(groupedSubmissions).map((group) => (
                      <div
                        key={group.formId}
                        onClick={() => setSelectedForm(group)}
                        className={`p-3 rounded-lg border cursor-pointer transition-colors ${
                          selectedForm?.formId === group.formId ? 'bg-blue-50 border-blue-200' : 'hover:bg-gray-50'
                        }`}
                      >
                        <div className="font-medium text-sm">{group.formTitle}</div>
                        <div className="text-xs text-gray-500 mt-1">
                          {group.submissions.length} submission{group.submissions.length !== 1 ? 's' : ''}
                          {group.submissions[0]?.submitted_at && 
                            ` • ${new Date(group.submissions[0].submitted_at).toLocaleDateString()}`}
                        </div>
                      </div>
                    ))}
                  </div>
                </Card.Content>
              </Card>
            </div>

            {/* Right Panel - Detailed Ratings */}
            <div className="lg:col-span-2">
              <Card>
                <Card.Header>
                  <Card.Title>
                    {selectedForm ? selectedForm.formTitle : 'Select a Form'}
                  </Card.Title>
                  <Card.Description>
                    {selectedForm ? 'Individual question ratings for this form' : 'Choose a form from the left to view detailed ratings'}
                  </Card.Description>
                </Card.Header>
                <Card.Content>
                  {selectedForm ? (
                    (() => {
                      const formQuestions = questions.filter(q => 
                        q.form_id === selectedForm.formId && 
                        (q.question_type === 'star_rating' || q.type === 'star_rating' || q.type === 'rating')
                      );
                      
                      if (formQuestions.length === 0) {
                        return (
                          <div className="text-center py-8 text-gray-500">
                            No star rating questions found for this form
                          </div>
                        );
                      }

                      return (
                        <div className="overflow-x-auto">
                          <table className="min-w-full divide-y divide-gray-200">
                            <thead className="bg-gray-50">
                              <tr>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">From</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">To</th>
                                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted</th>
                                {formQuestions.map(q => (
                                  <th key={q.id} className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                                    {q.question_text || q.question || `Q${q.order_number || ''}`}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="bg-white divide-y divide-gray-200">
                              {selectedForm.submissions.map((s) => {
                                const answers = submissionAnswers.filter(a => a.submission_id === s.id);
                                return (
                                  <tr key={s.id} className="hover:bg-gray-50">
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                      {s.filled_by_name || s.employee_name || s.filled_by_email || 'Unknown'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-900">
                                      {s.filled_for_name || s.employee_name || s.filled_for_email || 'Unknown'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500">
                                      {s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : '—'}
                                    </td>
                                    {formQuestions.map(q => {
                                      const answer = answers.find(a => a.question_id === q.id);
                                      const rating = answer ? parseInt(answer.answer_text || answer.answer_value) || 0 : 0;
                                      return (
                                        <td key={q.id} className="px-6 py-4">
                                          <StarRating value={rating} maxStars={10} readonly={true} size="sm" showValue={false} />
                                        </td>
                                      );
                                    })}
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()
                  ) : (
                    <div className="text-center py-8 text-gray-500">
                      <FiFileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
                      <p>Select a form from the left to view detailed ratings</p>
                    </div>
                  )}
                </Card.Content>
              </Card>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
