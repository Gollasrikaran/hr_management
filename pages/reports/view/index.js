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
    const isAdmin = user.role === 'admin' || user.role === 'co_founder';
    if (!isAdmin) {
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

    // Get all questions for all forms (we'll filter by question type later)
    const allQuestions = [];
    
    // Get questions for all forms that have submissions with scores
    const formsWithScores = forms.filter(f => {
      const hasSubmissions = submissions.some(s => 
        s.form_id === f.id && 
        s.submitted_at && 
        (s.status !== 'pending') &&
        (s.max_possible_score && s.max_possible_score > 0 || s.total_score && s.total_score > 0)
      );
      return hasSubmissions;
    });

    for (const form of formsWithScores) {
      try {
        const questions = await getFormQuestions(form.id);
        // Only include questions that are star rating type
        const starRatingQuestions = questions.filter(q => 
          q.question_type === 'star_rating' || 
          q.type === 'star_rating' || 
          q.type === 'rating'
        );
        allQuestions.push(...starRatingQuestions);
      } catch (error) {
        console.error(`Error fetching questions for form ${form.id}:`, error);
      }
    }

    // Get submission answers for rating-based submissions
    const submissionAnswers = {};
    const ratingSubmissions = submissions.filter(s => 
      s.submitted_at && (s.status !== 'pending') &&
      (s.max_possible_score && s.max_possible_score > 0 || s.total_score && s.total_score > 0)
    );

    for (const submission of ratingSubmissions) {
      try {
        const answers = await getSubmissionAnswers(submission.id);
        submissionAnswers[submission.id] = answers;
      } catch (error) {
        console.error(`Error fetching answers for submission ${submission.id}:`, error);
        submissionAnswers[submission.id] = [];
      }
    }

    // Deep serialize any Date instances to ISO strings
    const serializeDates = (value) => {
      if (!value) return value;
      if (value instanceof Date) return value.toISOString();
      if (Array.isArray(value)) return value.map((v) => serializeDates(v));
      if (typeof value === 'object') {
        const out = {};
        for (const key of Object.keys(value)) {
          const v = value[key];
          out[key] = v instanceof Date ? v.toISOString() : serializeDates(v);
        }
        return out;
      }
      return value;
    };

    const serializedForms = forms.map((f) => ({
      ...serializeDates(f),
    }));

    const serializedEmployees = employees.map((e) => ({
      ...serializeDates(e),
    }));

    const serializedDepartments = (departments || []).map((d) => ({
      ...serializeDates(d),
    }));

    // Enrich submissions with form title so UI can show form name
    const submissionsEnriched = submissions.map((s) => {
      const form = forms.find((f) => f.id === s.form_id);
      return {
        ...s,
        form_title: form?.title || s.form_title || null,
      };
    });

    const serializedSubmissions = submissionsEnriched.map((s) => ({
      ...serializeDates(s),
    }));

    const serializedQuestions = allQuestions.map((q) => ({
      ...serializeDates(q),
    }));

    const serializedSubmissionAnswers = Object.keys(submissionAnswers).reduce((acc, submissionId) => {
      acc[submissionId] = submissionAnswers[submissionId].map((a) => ({
        ...serializeDates(a),
      }));
      return acc;
    }, {});

    return {
      props: {
        initialForms: serializedForms,
        initialEmployees: serializedEmployees,
        initialDepartments: serializedDepartments,
        initialSubmissions: serializedSubmissions,
        initialQuestions: serializedQuestions,
        initialSubmissionAnswers: serializedSubmissionAnswers,
      },
    };
  } catch (error) {
    console.error('Error loading admin view data:', error);
    return {
      props: {
        initialForms: [],
        initialEmployees: [],
        initialDepartments: [],
        initialSubmissions: [],
      },
    };
  }
}

export default function AdminSubmissionsView({ initialForms, initialEmployees, initialDepartments, initialSubmissions, initialQuestions, initialSubmissionAnswers }) {
  const router = useRouter();
  const [forms, setForms] = useState(initialForms || []);
  const [employees, setEmployees] = useState(initialEmployees || []);
  const [departments, setDepartments] = useState(initialDepartments || []);
  const [submissions, setSubmissions] = useState(initialSubmissions || []);
  const [questions, setQuestions] = useState(initialQuestions || []);
  const [submissionAnswers, setSubmissionAnswers] = useState(initialSubmissionAnswers || {});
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
    filledBy: '',
    filledFor: '',
  });

  const onChange = (name, value) => setFilters((prev) => ({ ...prev, [name]: value }));
  const clearFilters = () => setFilters({ search: '', department: '', employee: '', form: '', month: '', year: '', status: '', filledBy: '', filledFor: '' });

  // Clear selected form when filters change, except when form filter is set
  useEffect(() => {
    if (!filters.form) {
      setSelectedForm(null);
    }
  }, [filters]);

  // Auto-select form when form filter is applied
  useEffect(() => {
    if (filters.form && viewMode === 'table') {
      const formGroups = {};
      filtered
        .filter((s) => s.submitted_at && (s.status !== 'pending'))
        .filter((s) => {
          const hasScoring = (s.max_possible_score && s.max_possible_score > 0) || (s.total_score && s.total_score > 0);
          return hasScoring;
        })
        .forEach((s) => {
          if (!formGroups[s.form_id]) {
            formGroups[s.form_id] = {
              formId: s.form_id,
              formTitle: s.form_title || 'Untitled Form',
              submissions: []
            };
          }
          formGroups[s.form_id].submissions.push(s);
        });

      const targetForm = Object.values(formGroups).find(group => group.formId === filters.form);
      if (targetForm) {
        setSelectedForm(targetForm);
      }
    }
  }, [filters.form, filtered, viewMode]);

  // Sync view mode with URL (?mode=list|table)
  useEffect(() => {
    const modeFromQuery = router.query.mode;
    if (modeFromQuery === 'table' || modeFromQuery === 'list') {
      setViewMode(modeFromQuery);
    }
  }, [router.query.mode]);

  const selectView = (mode) => {
    setViewMode(mode);
    const q = { ...router.query, mode };
    router.replace({ pathname: router.pathname, query: q }, undefined, { shallow: true });
  };

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/forms/submissions', { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        // Use the admin payload if present, else fall back
        setSubmissions(data.allSubmissions || []);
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
    const current = new Date().getFullYear();
    const arr = [];
    for (let y = current; y >= 2020; y -= 1) arr.push({ value: String(y), label: String(y) });
    return arr;
  }, []);

  const filtered = useMemo(() => {
    const searchLower = filters.search.trim().toLowerCase();
    return (submissions || []).filter((s) => {
      // search
      if (searchLower) {
        const hay = [
          s.form_title,
          s.employee_name,
          s.filled_by_name,
          s.filled_for_name,
          s.department_name,
          s.user_email,
          s.filled_by_email,
          s.filled_for_email,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(searchLower)) return false;
      }

      if (filters.department && String(s.department_id) !== String(filters.department)) return false;
      if (filters.employee) {
        const matches = String(s.employee_id) === String(filters.employee) || String(s.filled_by_id) === String(filters.employee) || String(s.filled_for_id) === String(filters.employee);
        if (!matches) return false;
      }
      if (filters.filledBy && String(s.filled_by_id) !== String(filters.filledBy)) return false;
      if (filters.filledFor && String(s.filled_for_id) !== String(filters.filledFor)) return false;
      if (filters.form && String(s.form_id) !== String(filters.form)) return false;
      if (filters.status && s.status !== filters.status) return false;

      // derive month/year from submitted_at
      if ((filters.month || filters.year) && s.submitted_at) {
        const d = new Date(s.submitted_at);
        const monthVal = String(d.getMonth() + 1).padStart(2, '0');
        const yearVal = String(d.getFullYear());
        if (filters.month && monthVal !== filters.month) return false;
        if (filters.year && yearVal !== filters.year) return false;
      }

      return true;
    });
  }, [submissions, filters]);

  const totals = useMemo(() => {
    const total = filtered.length;
    const completed = filtered.filter((s) => s.status === 'completed' || s.status === 'reviewed').length;
    const pending = filtered.filter((s) => s.status === 'pending').length;
    const uniqueForms = new Set(filtered.map((s) => s.form_id)).size;
    return { total, completed, pending, uniqueForms };
  }, [filtered]);

  return (
    <div className="space-y-6 fade-in">
      <div className="flex items-center justify-between">
        <div>
          <Link href="/reports">
            <a>
              <Button variant="ghost" size="sm" className="mb-2">
                <FiArrowLeft className="mr-2" />
                Back to Reports
              </Button>
            </a>
          </Link>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-2xl font-bold">All Submitted Forms</h1>
            <div className="inline-flex rounded-lg border border-gray-200 bg-white overflow-hidden">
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
          </div>
          <p className="text-gray-500">Admin view of all members&apos; submissions with filters</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={refreshData} disabled={isRefreshing} className="flex items-center">
            <div className={`mr-2 ${isRefreshing ? 'animate-spin' : ''}`}>
              <FiRefreshCw />
            </div>
            {isRefreshing ? 'Refreshing...' : 'Refresh'}
          </Button>
          <Button variant="outline" onClick={() => window.print()}>
            <FiDownload className="mr-2" />
            Export
          </Button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <Card>
          <Card.Content className="p-6 text-center">
            <div className="text-2xl font-bold text-orange-600">{totals.total}</div>
            <div className="text-sm text-gray-500">Total Submissions</div>
          </Card.Content>
        </Card>
        <Card>
          <Card.Content className="p-6 text-center">
            <div className="text-2xl font-bold text-green-600">{totals.completed}</div>
            <div className="text-sm text-gray-500">Completed/Reviewed</div>
          </Card.Content>
        </Card>
        <Card>
          <Card.Content className="p-6 text-center">
            <div className="text-2xl font-bold text-blue-600">{totals.pending}</div>
            <div className="text-sm text-gray-500">Pending</div>
          </Card.Content>
        </Card>
        <Card>
          <Card.Content className="p-6 text-center">
            <div className="text-2xl font-bold text-purple-600">{totals.uniqueForms}</div>
            <div className="text-sm text-gray-500">Unique Forms</div>
          </Card.Content>
        </Card>
      </div>

      {/* Filters */}
      <Card>
        <Card.Header>
          <Card.Title>Filters</Card.Title>
          <Card.Description>Refine submissions list</Card.Description>
        </Card.Header>
        <Card.Content className="space-y-4 p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="search">Search</Label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                  <FiSearch />
                </div>
                <Input id="search" placeholder="Search by name, email, form..." value={filters.search} onChange={(e) => onChange('search', e.target.value)} className="pl-10" />
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="department">Department</Label>
              <Select id="department" value={filters.department} onChange={(e) => onChange('department', e.target.value)}>
                <option value="">All Departments</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="employee">Employee</Label>
              <Select id="employee" value={filters.employee} onChange={(e) => onChange('employee', e.target.value)}>
                <option value="">All Employees</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="filledBy">Filled by</Label>
              <Select id="filledBy" value={filters.filledBy} onChange={(e) => onChange('filledBy', e.target.value)}>
                <option value="">All Filled by</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="filledFor">To</Label>
              <Select id="filledFor" value={filters.filledFor} onChange={(e) => onChange('filledFor', e.target.value)}>
                <option value="">All To</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>{emp.name}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="form">Form</Label>
              <Select id="form" value={filters.form} onChange={(e) => onChange('form', e.target.value)}>
                <option value="">All Forms</option>
                {forms.map((f) => (
                  <option key={f.id} value={f.id}>{f.title}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="month">Month</Label>
              <Select id="month" value={filters.month} onChange={(e) => onChange('month', e.target.value)}>
                <option value="">All Months</option>
                {months.map((m) => (
                  <option key={m.value} value={m.value}>{m.label}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="year">Year</Label>
              <Select id="year" value={filters.year} onChange={(e) => onChange('year', e.target.value)}>
                <option value="">All Years</option>
                {years.map((y) => (
                  <option key={y.value} value={y.value}>{y.label}</option>
                ))}
              </Select>
            </div>

            <div className="space-y-2">
              <Label htmlFor="status">Status</Label>
              <Select id="status" value={filters.status} onChange={(e) => onChange('status', e.target.value)}>
                <option value="">All Statuses</option>
                <option value="pending">Pending</option>
                <option value="completed">Completed</option>
                <option value="reviewed">Reviewed</option>
              </Select>
            </div>
          </div>

          <div className="flex justify-end">
            <Button variant="outline" size="sm" onClick={clearFilters} className="text-gray-600">
              Clear Filters
            </Button>
          </div>
        </Card.Content>
      </Card>

      {/* Results */}
      {viewMode === 'list' ? (
        <Card>
          <Card.Header>
            <Card.Title>Results</Card.Title>
            <Card.Description>{filtered.length} {filtered.length === 1 ? 'submission' : 'submissions'} found</Card.Description>
          </Card.Header>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Form Name</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Filled By</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">For</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Submitted</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Score</th>
                  <th className="px-6 py-3"></th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">{s.form_title || 'Untitled Form'}</div>
                      <div className="text-xs text-gray-500">{s.form_type}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">{s.filled_by_name || s.employee_name || 'Unknown'}</div>
                      <div className="text-xs text-gray-500">{s.filled_by_email || s.user_email}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-sm text-gray-900">{s.filled_for_name || s.employee_name || '—'}</div>
                      <div className="text-xs text-gray-500">{s.filled_for_email || '—'}</div>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">{s.department_name || '—'}</td>
                    <td className="px-6 py-4 text-sm text-gray-500">{s.submitted_at ? new Date(s.submitted_at).toLocaleDateString() : '—'}</td>
                    <td className="px-6 py-4 text-sm">
                      <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${
                        s.status === 'completed' ? 'bg-green-100 text-green-800' :
                        s.status === 'reviewed' ? 'bg-blue-100 text-blue-800' :
                        'bg-yellow-100 text-yellow-800'
                      }`}>{(s.status || 'pending').replace(/^./, (c) => c.toUpperCase())}</span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {s.total_score !== null && s.total_score !== undefined ? (
                        <span>
                          {s.total_score}/{s.max_possible_score || 'N/A'}
                        </span>
                      ) : (
                        <span className="text-gray-400">—</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right text-sm">
                      <Link href={`/forms/submissions/${s.id}`}>
                        <a className="text-primary-600 hover:text-primary-800">View</a>
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Panel - Forms List */}
          <Card className="lg:col-span-1">
          <Card.Header>
            <Card.Title>Forms with Ratings</Card.Title>
            <Card.Description>
              Click on a form to view detailed ratings
              {Object.values(filters).some(f => f) && (
                <span className="ml-2 text-blue-600 text-xs">(Filtered)</span>
              )}
            </Card.Description>
          </Card.Header>
            <div className="max-h-96 overflow-y-auto">
              {(() => {
                // Group submissions by form
                const formGroups = {};
                filtered
                  .filter((s) => s.submitted_at && (s.status !== 'pending'))
                  .filter((s) => {
                    const hasScoring = (s.max_possible_score && s.max_possible_score > 0) || (s.total_score && s.total_score > 0);
                    return hasScoring;
                  })
                  .forEach((s) => {
                    if (!formGroups[s.form_id]) {
                      formGroups[s.form_id] = {
                        formId: s.form_id,
                        formTitle: s.form_title || 'Untitled Form',
                        submissions: []
                      };
                    }
                    formGroups[s.form_id].submissions.push(s);
                  });

                return Object.values(formGroups).map((group) => (
                  <div
                    key={group.formId}
                    className={`p-4 border-b cursor-pointer hover:bg-gray-50 ${
                      selectedForm?.formId === group.formId ? 'bg-blue-50 border-blue-200' : ''
                    }`}
                    onClick={() => setSelectedForm(group)}
                  >
                    <div className="font-medium text-gray-900">{group.formTitle}</div>
                    <div className="text-sm text-gray-500 mt-1">
                      {group.submissions.length} submission{group.submissions.length !== 1 ? 's' : ''}
                    </div>
                    <div className="text-xs text-gray-400 mt-1">
                      Latest: {group.submissions[0]?.submitted_at ? 
                        new Date(group.submissions[0].submitted_at).toLocaleDateString() : 'N/A'}
                    </div>
                  </div>
                ));
              })()}
            </div>
          </Card>

          {/* Right Panel - Form Details */}
          <Card className="lg:col-span-2">
            <Card.Header>
              <Card.Title>
                {selectedForm ? selectedForm.formTitle : 'Select a Form'}
              </Card.Title>
              <Card.Description>
                {selectedForm ? 'Individual question ratings for this form' : 'Choose a form from the left to view detailed ratings'}
              </Card.Description>
            </Card.Header>
            <div className="overflow-x-auto">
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
                          const answers = submissionAnswers[s.id] || [];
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
                                const rating = answer ? parseInt(answer.answer_text) || 0 : 0;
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
                  );
                })()
              ) : (
                <div className="text-center py-12 text-gray-500">
                  <div className="text-4xl mb-4">📊</div>
                  <div>Select a form from the left to view detailed ratings</div>
                </div>
              )}
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}


