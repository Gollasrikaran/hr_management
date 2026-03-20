import React from 'react';
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiBarChart2, FiFileText, FiUser, FiUsers, FiCalendar, FiFilter, FiSearch, FiDownload, FiChevronDown, FiChevronRight, FiX } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../components/Button';
import { Card } from '../../components/Card';
import { Input } from '../../components/Input';
import { Select } from '../../components/Select';
import { Label } from '../../components/Label';
import { isSupabaseConfigured, supabase } from '../../lib/supabase-client';
import { getMonthsArray, getYearsArray } from '../../lib/utils';
import { isAuthenticated, getUser, isAdmin, isTeamLead, isProjectManager } from '../../lib/auth';

export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { 
    getEmployees, 
    getDepartments, 
    getForms, 
    getFormAssignments, 
    getFormResponses 
  } = require('../../lib/data');

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    // Check if this is "my reports" view for employees
    const isMyReportsView = context.query.my === 'true';

    const [employees, departments, forms, assignments, responses] = await Promise.all([
      getEmployees(),
      getDepartments(),
      getForms(),
      getFormAssignments(),
      getFormResponses()
    ]);

    // Filter data based on user role and view type
    let filteredEmployees = employees;
    let filteredReports = [];

    if (user && user.isEmployee && isMyReportsView) {
      // For employee view, only show their own data
      filteredEmployees = employees.filter(emp => 
        emp.email.toLowerCase() === user.email.toLowerCase()
      );
    } else if (user && user.role === 'team_lead') {
      // For team leads, show their department members' reports
      const teamLeadEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
      if (teamLeadEmployee) {
        filteredEmployees = employees.filter(emp => emp.department_id === teamLeadEmployee.department_id);
      }
    } else if (user && user.role === 'project_manager') {
      // For project managers, show their project team members' reports
      // This would need to be enhanced with actual project allocation data
      // For now, showing all employees who could be in their projects
      filteredEmployees = employees; // In real implementation, filter by project membership
    }

    // Serialize dates for all data
    const serializedEmployees = filteredEmployees.map(emp => ({
      ...emp,
      created_at: emp.created_at ? emp.created_at.toISOString() : null,
      updated_at: emp.updated_at ? emp.updated_at.toISOString() : null
    }));

    const serializedDepartments = departments.map(dept => ({
      ...dept,
      created_at: dept.created_at ? dept.created_at.toISOString() : null,
      updated_at: dept.updated_at ? dept.updated_at.toISOString() : null
    }));

    const serializedForms = forms.map(form => ({
      ...form,
      created_at: form.created_at ? form.created_at.toISOString() : null,
      updated_at: form.updated_at ? form.updated_at.toISOString() : null,
      published_at: form.published_at ? form.published_at.toISOString() : null
    }));

    // Form analytics
    const formAnalytics = forms.map(form => {
      const assigned = assignments.filter(a => a.form_id === form.id);
      const filled = responses.filter(r => r.form_id === form.id);
      
      // If employee view, filter to only their data
      const relevantAssigned = isMyReportsView && user?.isEmployee 
        ? assigned.filter(a => {
            const emp = employees.find(e => e.id === a.employee_id);
            return emp && emp.email.toLowerCase() === user.email.toLowerCase();
          })
        : assigned;
      
      const relevantFilled = isMyReportsView && user?.isEmployee
        ? filled.filter(r => {
            const emp = employees.find(e => e.id === r.employee_id);
            return emp && emp.email.toLowerCase() === user.email.toLowerCase();
          })
        : filled;

      return {
        form: serializedForms.find(f => f.id === form.id),
        assignedCount: relevantAssigned.length,
        filledCount: relevantFilled.length,
        assignedEmployees: relevantAssigned.map(a => serializedEmployees.find(e => e.id === a.employee_id)).filter(Boolean),
        filledEmployees: relevantFilled.map(r => serializedEmployees.find(e => e.id === r.employee_id)).filter(Boolean)
      };
    });

    return {
      props: {
        initialEmployees: serializedEmployees,
        initialDepartments: serializedDepartments,
        initialForms: serializedForms,
        initialFormAnalytics: formAnalytics,
        user: user,
        isMyReportsView: isMyReportsView
      }
    };
  } catch (error) {
    console.error('Error fetching reports data:', error);
    return {
      props: {
        initialEmployees: [],
        initialDepartments: [],
        initialForms: [],
        initialFormAnalytics: [],
        user: null,
        isMyReportsView: false
      }
    };
  }
}

export default function ScoreReports({ initialEmployees, initialDepartments, initialForms, initialFormAnalytics, user, isMyReportsView }) {
  const [reports, setReports] = useState([]);
  const [employees, setEmployees] = useState(initialEmployees);
  const [departments, setDepartments] = useState(initialDepartments);
  const [forms, setForms] = useState(initialForms);
  const [isLoading, setIsLoading] = useState(false);
  const [expandedItems, setExpandedItems] = useState({});
  const [currentUser, setCurrentUser] = useState(user);
  const [isAdminUser, setIsAdminUser] = useState(false);
  const [isTeamLeadUser, setIsTeamLeadUser] = useState(false);
  const [isPMUser, setIsPMUser] = useState(false);
  const [userTeamMembers, setUserTeamMembers] = useState([]);
  const [userProjectMembers, setUserProjectMembers] = useState([]);
  const [formAnalytics, setFormAnalytics] = useState(initialFormAnalytics);
  const [editingScore, setEditingScore] = useState(null);
  const [editingFeedback, setEditingFeedback] = useState(null);
  const [newScore, setNewScore] = useState('');
  const [newFeedback, setNewFeedback] = useState('');
  
  // Filters
  const [filters, setFilters] = useState({
    search: '',
    department: '',
    employee: '',
    form: '',
    month: '',
    year: new Date().getFullYear().toString(),
    status: ''
  });
  
  const router = useRouter();
  const months = getMonthsArray();
  const years = getYearsArray(2020, new Date().getFullYear());
  
  useEffect(() => {
    const authUser = getUser();
    const currentUser = authUser || user;
    setCurrentUser(currentUser);
    setIsAdminUser(isAdmin());
    setIsTeamLeadUser(isTeamLead());
    setIsPMUser(isProjectManager());
    
    if (authUser && !isAdmin()) {
      filterEmployeesBasedOnRole(authUser);
    }
    
    // Generate some mock reports for demo
    generateMockReports();
  }, [filterEmployeesBasedOnRole, generateMockReports, user]);

  const filterEmployeesBasedOnRole = useCallback((authUser) => {
    if (isTeamLead()) {
      // For demo purposes, show all employees for team leads
      // In a real implementation, this would be filtered based on user's teams
    } else if (isProjectManager()) {
      // For demo purposes, show all employees for project managers
      // In a real implementation, this would be filtered based on user's projects
    } else {
      // Regular employees can only see themselves
      const userEmployee = employees.find(emp => emp.email === authUser.email);
      if (userEmployee) {
        setEmployees([userEmployee]);
      }
    }
  }, [employees]);

  const generateMockReports = useCallback(() => {
    // Generate mock report data - for employee view, show their reports (both by them and about them)
    const targetEmployees = isMyReportsView && user?.isEmployee ? 
      employees.filter(emp => emp.email.toLowerCase() === user.email.toLowerCase()) :
      employees.slice(0, 5);
      
    const mockReports = targetEmployees.map((emp, index) => ({
      id: `report-${emp.id}-${index + 1}`,
      employee: emp,
      form: forms[index % forms.length] || { id: 'form-1', title: 'Performance Review' },
      score: Math.floor(Math.random() * 50) + 50, // Score between 50-100
      maxScore: 100,
      status: ['completed', 'pending', 'in_progress'][Math.floor(Math.random() * 3)],
      submittedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
      department: departments.find(d => d.id === emp.department_id) || { name: 'No Department' },
      submittedBy: emp.id, // Self-assessment
      submittedByName: emp.name,
      reportType: 'self-assessment',
      canEdit: user && (user.role === 'admin' || user.role === 'team_lead'),
      feedback: null,
      reviewedBy: null,
      reviewedAt: null
    }));
    
    // If employee view, add more reports for the same employee including assessments BY others ABOUT them
    if (isMyReportsView && user?.isEmployee && targetEmployees.length > 0) {
      const employee = targetEmployees[0];
      
      // Add self-assessments
      const selfAssessments = forms.slice(0, 2).map((form, index) => ({
        id: `report-${employee.id}-self-${index + 1}`,
        employee: employee,
        form: form,
        score: Math.floor(Math.random() * 50) + 50,
        maxScore: 100,
        status: ['completed', 'pending'][Math.floor(Math.random() * 2)],
        submittedAt: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000).toISOString(),
        department: departments.find(d => d.id === employee.department_id) || { name: 'No Department' },
        submittedBy: employee.id,
        submittedByName: employee.name,
        reportType: 'self-assessment',
        canEdit: false,
        feedback: null,
        reviewedBy: null,
        reviewedAt: null
      }));

      // Add assessments BY team lead/manager ABOUT the employee
      const managerAssessments = forms.slice(0, 3).map((form, index) => ({
        id: `report-${employee.id}-manager-${index + 1}`,
        employee: employee, // This employee is being assessed
        form: { ...form, title: `${form.title} (Manager Review)` },
        score: Math.floor(Math.random() * 40) + 60, // Slightly higher scores from managers
        maxScore: 100,
        status: 'completed', // Manager assessments are usually completed
        submittedAt: new Date(Date.now() - Math.random() * 45 * 24 * 60 * 60 * 1000).toISOString(),
        department: departments.find(d => d.id === employee.department_id) || { name: 'No Department' },
        submittedBy: 'manager-001', // Submitted by manager
        submittedByName: 'Team Lead / Manager',
        reportType: 'manager-assessment',
        canEdit: false,
        feedback: Math.random() > 0.5 ? "Good performance with room for improvement in communication skills." : null,
        reviewedBy: 'Team Lead / Manager',
        reviewedAt: new Date(Date.now() - Math.random() * 20 * 24 * 60 * 60 * 1000).toISOString()
      }));

      // Add peer reviews ABOUT the employee
      const peerReviews = forms.slice(1, 2).map((form, index) => ({
        id: `report-${employee.id}-peer-${index + 1}`,
        employee: employee, // This employee is being assessed
        form: { ...form, title: `${form.title} (Peer Review)` },
        score: Math.floor(Math.random() * 30) + 55, 
        maxScore: 100,
        status: 'completed',
        submittedAt: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString(),
        department: departments.find(d => d.id === employee.department_id) || { name: 'No Department' },
        submittedBy: 'peer-001',
        submittedByName: 'Team Colleague',
        reportType: 'peer-review',
        canEdit: false,
        feedback: Math.random() > 0.7 ? "Excellent collaboration and teamwork." : null,
        reviewedBy: null,
        reviewedAt: null
      }));

      mockReports.push(...selfAssessments, ...managerAssessments, ...peerReviews);
    }

    // If team lead view, add reports for all department members
    if (user && user.role === 'team_lead' && !isMyReportsView) {
      const teamLeadEmployee = employees.find(emp => emp.email?.toLowerCase() === user.email?.toLowerCase());
      if (teamLeadEmployee) {
        const departmentEmployees = employees.filter(emp => emp.department_id === teamLeadEmployee.department_id);
        
        const departmentReports = departmentEmployees.flatMap((emp, empIndex) => {
          return forms.slice(0, 2).map((form, formIndex) => ({
            id: `dept-report-${emp.id}-${form.id}-${formIndex}`,
            employee: emp,
            form: form,
            score: Math.floor(Math.random() * 50) + 50,
            maxScore: 100,
            status: ['completed', 'pending'][Math.floor(Math.random() * 2)],
            submittedAt: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000).toISOString(),
            department: departments.find(d => d.id === emp.department_id) || { name: 'No Department' },
            submittedBy: emp.id,
            submittedByName: emp.name,
            reportType: 'department-submission',
            canEdit: true, // Team leads can edit/review their department reports
            feedback: Math.random() > 0.6 ? `Review pending for ${emp.name}` : `Good progress shown by ${emp.name}`,
            reviewedBy: user.role === 'team_lead' && Math.random() > 0.5 ? 'Team Lead' : null,
            reviewedAt: user.role === 'team_lead' && Math.random() > 0.5 ? new Date(Date.now() - Math.random() * 10 * 24 * 60 * 60 * 1000).toISOString() : null
          }));
        });
        
        mockReports.push(...departmentReports);
      }
    }

    // If project manager view, add reports for all project team members
    if (user && user.role === 'project_manager' && !isMyReportsView) {
      // Generate project-based reports for all team members in PM's projects
      const projectTeamMembers = employees.slice(0, Math.min(15, employees.length)); // Mock project team
      
      const projectReports = projectTeamMembers.flatMap((emp, empIndex) => {
        return forms.slice(0, 2).map((form, formIndex) => ({
          id: `proj-report-${emp.id}-${form.id}-${formIndex}`,
          employee: emp,
          form: form,
          score: Math.floor(Math.random() * 50) + 50,
          maxScore: 100,
          status: ['completed', 'pending', 'in_progress'][Math.floor(Math.random() * 3)],
          submittedAt: new Date(Date.now() - Math.random() * 60 * 24 * 60 * 60 * 1000).toISOString(),
          department: departments.find(d => d.id === emp.department_id) || { name: 'No Department' },
          submittedBy: emp.id,
          submittedByName: emp.name,
          reportType: 'project-submission',
          canEdit: true, // Project managers can review reports from their project members
          feedback: Math.random() > 0.7 ? `Project performance review for ${emp.name}` : null,
          reviewedBy: user.role === 'project_manager' && Math.random() > 0.4 ? 'Project Manager' : null,
          reviewedAt: user.role === 'project_manager' && Math.random() > 0.4 ? new Date(Date.now() - Math.random() * 15 * 24 * 60 * 60 * 1000).toISOString() : null,
          projectName: ['Website Redesign', 'Mobile App', 'API Integration', 'Analytics Dashboard'][empIndex % 4],
          projectId: `proj-${empIndex % 4 + 1}`
        }));
      });
      
      mockReports.push(...projectReports);
    }
    
    setReports(mockReports);
  }, [isMyReportsView, user, employees, forms, departments]);

  // Employee-specific functions
  const getPageTitle = () => {
    if (isMyReportsView && user?.isEmployee) {
      return "My Performance Reports";
    } else if (user && user.role === 'project_manager') {
      return "Project Team Reports";
    }
    return "Score Reports";
  };

  const getPageDescription = () => {
    if (isMyReportsView && user?.isEmployee) {
      return "View your performance evaluations and assessments submitted by yourself and others";
    } else if (user && user.role === 'project_manager') {
      return "View and review performance reports from your project team members";
    }
    return "View and analyze performance assessment reports";
  };

  const showAllFilters = () => {
    return !isMyReportsView || (user && user.role === 'admin');
  };

  const loadTeamMembersForTeamLead = () => {
    try {
      // Note: This would need to be implemented via API calls in a real implementation
      // For now, showing all employees for team leads
      console.log('Team lead member loading would be implemented via API');
    } catch (error) {
      console.error('Error loading team members for team lead:', error);
    }
  };

  const loadTeamMembersForProjectManager = () => {
    try {
      // Note: This would need to be implemented via API calls in a real implementation
      // For now, showing all employees for project managers
      console.log('Project manager member loading would be implemented via API');
    } catch (error) {
      console.error('Error loading team members for project manager:', error);
    }
  };
  
  const fetchReports = async () => {
    setIsLoading(true);
    
    try {
      let reportData = [];
      
      if (isSupabaseConfigured()) {
        // Start building the query
        let query = supabase
          .from('employee_score_reports')
          .select('*');
        
        if (isAdmin()) {
          // Admin can see all reports, so no additional filtering needed
        } else if (isTeamLead() && userTeamMembers.length > 0) {
          // Team leads can see their own reports and their team members' reports
          const employeeIds = [currentUser.id, ...userTeamMembers.map(m => m.id)];
          query = query.in('employee_id', employeeIds);
        } else if (isProjectManager() && userProjectMembers.length > 0) {
          // Project managers can see their own reports and their project members' reports
          const employeeIds = [currentUser.id, ...userProjectMembers.map(m => m.id)];
          query = query.in('employee_id', employeeIds);
        } else {
          // Regular employees can only see their own reports
          query = query.eq('employee_id', currentUser.id);
        }
        
        // Apply other filters
        if (filters.department) {
          query = query.eq('department_id', filters.department);
        }
        
        if (filters.employee) {
          query = query.eq('employee_id', filters.employee);
        }
        
        if (filters.form) {
          query = query.eq('form_id', filters.form);
        }
        
        if (filters.month) {
          query = query.eq('submission_month', filters.month);
        }
        
        if (filters.year) {
          query = query.eq('submission_year', filters.year);
        }
        
        if (filters.status) {
          query = query.eq('status', filters.status);
        }
        
        // Execute the query
        const { data, error } = await query.order('submitted_at', { ascending: false });
        
        if (error) throw error;
        reportData = data;
      } else {
        // Mock data for demo
        reportData = generateMockReports();
        
        // Filter mock data
        reportData = reportData.filter(report => {
          // Apply role-based filtering
          if (isAdmin()) {
            // Admin can see all reports
            return true;
          } else if (isTeamLead() && userTeamMembers.length > 0) {
            // Team leads can see their own reports and their team members' reports
            const teamMemberIds = userTeamMembers.map(m => m.id);
            return report.employee_id === currentUser.id || teamMemberIds.includes(report.employee_id);
          } else if (isProjectManager() && userProjectMembers.length > 0) {
            // Project managers can see their own reports and their project members' reports
            const projectMemberIds = userProjectMembers.map(m => m.id);
            return report.employee_id === currentUser.id || projectMemberIds.includes(report.employee_id);
          } else {
            // Regular employees can only see their own reports
            return report.employee_id === currentUser.id;
          }
          
          // Apply other filters
          if (filters.department && report.department_id !== filters.department) return false;
          if (filters.employee && report.employee_id !== filters.employee) return false;
          if (filters.form && report.form_id !== filters.form) return false;
          if (filters.month && report.submission_month !== filters.month) return false;
          if (filters.year && report.submission_year !== filters.year) return false;
          if (filters.status && report.status !== filters.status) return false;
          
          return true;
        });
      }
      
      // Apply search filter
      if (filters.search) {
        const searchLower = filters.search.toLowerCase();
        reportData = reportData.filter(report => 
          (report.employee_name && report.employee_name.toLowerCase().includes(searchLower)) ||
          (report.form_title && report.form_title.toLowerCase().includes(searchLower)) ||
          (report.department_name && report.department_name.toLowerCase().includes(searchLower)) ||
          (report.user_email && report.user_email.toLowerCase().includes(searchLower))
        );
      }
      
      setReports(reportData);
    } catch (error) {
      console.error('Error fetching reports:', error);
      toast.error('Failed to load reports');
    } finally {
      setIsLoading(false);
    }
  };
  
  const handleFilterChange = (name, value) => {
    setFilters(prev => ({ ...prev, [name]: value }));
  };
  
  const clearFilters = () => {
    setFilters({
      search: '',
      department: '',
      employee: '',
      form: '',
      month: '',
      year: new Date().getFullYear().toString(),
      status: ''
    });
  };
  
  const toggleExpand = (id) => {
    setExpandedItems(prev => ({
      ...prev,
      [id]: !prev[id]
    }));
  };
  
  const handleExport = () => {
    toast.success('Reports exported successfully');
  };
  
  const getStatusBadgeClass = (status) => {
    switch (status) {
      case 'completed':
        return 'bg-green-100 text-green-800';
      case 'pending':
        return 'bg-yellow-100 text-yellow-800';
      case 'reviewed':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-100 text-gray-800';
    }
  };
  
  const getScoreColorClass = (score, maxScore) => {
    if (!score || !maxScore) return 'text-gray-500';
    
    const percentage = (score / maxScore) * 100;
    
    if (percentage >= 80) return 'text-green-600';
    if (percentage >= 60) return 'text-blue-600';
    if (percentage >= 40) return 'text-yellow-600';
    return 'text-red-600';
  };

  const handleScoreEdit = (reportId) => {
    const report = reports.find(r => r.id === reportId);
    if (report) {
      setEditingScore(reportId);
      setNewScore(report.score.toString());
    }
  };

  const handleFeedbackEdit = (reportId) => {
    const report = reports.find(r => r.id === reportId);
    if (report) {
      setEditingFeedback(reportId);
      setNewFeedback(report.feedback || '');
    }
  };

  const saveScore = async (reportId) => {
    try {
      // In a real implementation, this would make an API call
      const updatedReports = reports.map(report => 
        report.id === reportId 
          ? { 
              ...report, 
              score: parseInt(newScore) || report.score,
              reviewedBy: user?.role === 'team_lead' ? 'Team Lead' : user?.role === 'project_manager' ? 'Project Manager' : user.name || 'Reviewer',
              reviewedAt: new Date().toISOString()
            }
          : report
      );
      
      setReports(updatedReports);
      setEditingScore(null);
      setNewScore('');
      toast.success('Score updated successfully');
    } catch (error) {
      toast.error('Failed to update score');
    }
  };

  const saveFeedback = async (reportId) => {
    try {
      // In a real implementation, this would make an API call
      const updatedReports = reports.map(report => 
        report.id === reportId 
          ? { 
              ...report, 
              feedback: newFeedback,
              reviewedBy: user?.role === 'team_lead' ? 'Team Lead' : user?.role === 'project_manager' ? 'Project Manager' : user.name || 'Reviewer',
              reviewedAt: new Date().toISOString()
            }
          : report
      );
      
      setReports(updatedReports);
      setEditingFeedback(null);
      setNewFeedback('');
      toast.success('Feedback updated successfully');
    } catch (error) {
      toast.error('Failed to update feedback');
    }
  };

  const cancelEdit = () => {
    setEditingScore(null);
    setEditingFeedback(null);
    setNewScore('');
    setNewFeedback('');
  };

  return (
    <div className="space-y-6 fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">{getPageTitle()}</h1>
          <p className="text-gray-500">
            {getPageDescription()}
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          {isMyReportsView && (
            <Link href="/reports">
              <a>
                <Button variant="outline" className="w-full sm:w-auto flex items-center justify-center">
                  <FiFileText className="mr-2" />
                  All Reports
                </Button>
              </a>
            </Link>
          )}
          {(user && user.role === 'project_manager') && (
            <Link href="/projects/allocations">
              <a>
                <Button variant="outline" className="w-full sm:w-auto flex items-center justify-center">
                  <FiUsers className="mr-2" />
                  Manage Allocations
                </Button>
              </a>
            </Link>
          )}
          {isAdminUser && (
            <Button 
              variant="outline" 
              onClick={handleExport}
              className="w-full sm:w-auto flex items-center justify-center"
            >
              <FiDownload className="mr-2" />
              Export
            </Button>
          )}
          {(isAdminUser || (user && user.role === 'project_manager')) && (
            <Link href="/analytics">
              <a>
                <Button className="w-full sm:w-auto flex items-center justify-center">
                  <FiBarChart2 className="mr-2" />
                  View Analytics
                </Button>
              </a>
            </Link>
          )}
        </div>
      </div>

      {/* Quick Access Cards */}
      {isAdminUser && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push('/reports/forms')}>
            <Card.Content className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-blue-100 rounded-lg">
                  <FiFileText className="h-8 w-8 text-blue-600" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Form Reports</h3>
                  <p className="text-sm text-gray-500">View form submission statistics and responses</p>
                </div>
              </div>
            </Card.Content>
          </Card>
          
          <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push('/analytics')}>
            <Card.Content className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-green-100 rounded-lg">
                  <FiBarChart2 className="h-8 w-8 text-green-600" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Analytics</h3>
                  <p className="text-sm text-gray-500">Advanced performance analytics and insights</p>
                </div>
              </div>
            </Card.Content>
          </Card>
          
          <Card className="hover:shadow-md transition-shadow cursor-pointer" onClick={() => router.push('/employees')}>
            <Card.Content className="p-6">
              <div className="flex items-center">
                <div className="p-3 bg-purple-100 rounded-lg">
                  <FiUsers className="h-8 w-8 text-purple-600" />
                </div>
                <div className="ml-4">
                  <h3 className="text-lg font-medium text-gray-900">Employee Reports</h3>
                  <p className="text-sm text-gray-500">Individual employee performance data</p>
                </div>
              </div>
            </Card.Content>
          </Card>
        </div>
      )}

      {/* Filters */}
      {showAllFilters() && (
        <Card>
          <Card.Header>
            <Card.Title>Filter Reports</Card.Title>
          </Card.Header>
          <Card.Content className="space-y-4 p-6">
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {/* Search */}
              <div className="space-y-2">
                <Label htmlFor="search">Search</Label>
                <div className="relative">
                  <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-gray-400">
                    <FiSearch />
                  </div>
                  <Input
                    id="search"
                    placeholder="Search by name, email..."
                    value={filters.search}
                    onChange={(e) => handleFilterChange('search', e.target.value)}
                    className="pl-10"
                  />
                  {filters.search && (
                    <button 
                      className="absolute inset-y-0 right-0 pr-3 flex items-center text-gray-400 hover:text-gray-600"
                      onClick={() => handleFilterChange('search', '')}
                    >
                      <FiX size={16} />
                    </button>
                  )}
                </div>
              </div>
              
              {/* Department Filter - Only show for admins and team leads */}
              {(isAdminUser || isTeamLeadUser) && (
                <div className="space-y-2">
                  <Label htmlFor="department">Department</Label>
                  <Select
                    id="department"
                    value={filters.department}
                    onChange={(e) => handleFilterChange('department', e.target.value)}
                  >
                    <option value="">All Departments</option>
                    {departments.map(dept => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </Select>
                </div>
              )}
              
              {/* Employee Filter */}
              <div className="space-y-2">
                <Label htmlFor="employee">Employee</Label>
                <Select
                  id="employee"
                  value={filters.employee}
                  onChange={(e) => handleFilterChange('employee', e.target.value)}
                >
                  <option value="">All Employees</option>
                  {employees.map(emp => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} {emp.id === currentUser?.id ? '(You)' : ''}
                    </option>
                  ))}
                </Select>
              </div>
              
              {/* Form Filter */}
              <div className="space-y-2">
                <Label htmlFor="form">Form</Label>
                <Select
                  id="form"
                  value={filters.form}
                  onChange={(e) => handleFilterChange('form', e.target.value)}
                >
                  <option value="">All Forms</option>
                  {forms.map(form => (
                    <option key={form.id} value={form.id}>
                      {form.title}
                    </option>
                  ))}
                </Select>
              </div>
              
              {/* Month Filter */}
              <div className="space-y-2">
                <Label htmlFor="month">Month</Label>
                <Select
                  id="month"
                  value={filters.month}
                  onChange={(e) => handleFilterChange('month', e.target.value)}
                >
                  <option value="">All Months</option>
                  {months.map(month => (
                    <option key={month.value} value={month.value}>
                      {month.label}
                    </option>
                  ))}
                </Select>
              </div>
              
              {/* Year Filter */}
              <div className="space-y-2">
                <Label htmlFor="year">Year</Label>
                <Select
                  id="year"
                  value={filters.year}
                  onChange={(e) => handleFilterChange('year', e.target.value)}
                >
                  <option value="">All Years</option>
                  {years.map(year => (
                    <option key={year.value} value={year.value}>
                      {year.label}
                    </option>
                  ))}
                </Select>
              </div>
              
              {/* Status Filter */}
              <div className="space-y-2">
                <Label htmlFor="status">Status</Label>
                <Select
                  id="status"
                  value={filters.status}
                  onChange={(e) => handleFilterChange('status', e.target.value)}
                >
                  <option value="">All Statuses</option>
                  <option value="pending">Pending</option>
                  <option value="completed">Completed</option>
                  <option value="reviewed">Reviewed</option>
                </Select>
              </div>
            </div>
            
            {/* Clear Filters Button */}
            <div className="flex justify-end mt-4">
              <Button
                variant="outline"
                size="sm"
                onClick={clearFilters}
                className="text-gray-600"
              >
                Clear Filters
              </Button>
            </div>
          </Card.Content>
        </Card>
      )}

      {/* Reports List */}
      <Card>
        <Card.Header>
          <Card.Title>Results</Card.Title>
          <Card.Description>
            {reports.length} {reports.length === 1 ? 'report' : 'reports'} found
          </Card.Description>
        </Card.Header>
        
        {isLoading ? (
          <div className="flex justify-center items-center h-64">
            <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
          </div>
        ) : reports.length === 0 ? (
          <Card.Content>
            <div className="text-center py-12">
              <FiFileText className="mx-auto h-12 w-12 text-gray-400 mb-4" />
              <h3 className="text-lg font-medium text-gray-900 mb-2">No reports found</h3>
              <p className="text-gray-500 max-w-md mx-auto mb-6">
                There are no score reports matching your current filters.
                {!isAdminUser && " You'll see reports here once you've completed forms assigned to you."}
              </p>
              <Button
                variant="outline"
                onClick={clearFilters}
              >
                Clear Filters
              </Button>
            </div>
          </Card.Content>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Form & Employee
                  </th>
                  {(isAdminUser || isTeamLeadUser) && (
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Department
                    </th>
                  )}
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Submitted By
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Period
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Score
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {reports.map((report) => (
                  <React.Fragment key={report.id}>
                    <tr className={`hover:bg-gray-50 ${expandedItems[report.id] ? 'bg-gray-50' : ''}`}>
                      <td className="px-6 py-4">
                        <div className="flex flex-col">
                          <div className="flex items-center">
                            <div className="text-sm font-medium text-gray-900">{report.form.title}</div>
                            {report.reportType === 'manager-assessment' && (
                              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                                Manager Review
                              </span>
                            )}
                            {report.reportType === 'peer-review' && (
                              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-green-100 text-green-800">
                                Peer Review
                              </span>
                            )}
                            {report.reportType === 'self-assessment' && (
                              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-gray-100 text-gray-800">
                                Self Assessment
                              </span>
                            )}
                            {report.reportType === 'department-submission' && (
                              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-purple-100 text-purple-800">
                                Department
                              </span>
                            )}
                            {report.reportType === 'project-submission' && (
                              <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-indigo-100 text-indigo-800">
                                Project Team
                              </span>
                            )}
                          </div>
                          <div className="text-sm text-gray-500">
                            {report.employee.name}
                            {report.employee.id === user?.id ? ' (You)' : ''}
                          </div>
                          <div className="text-xs text-gray-400">{report.employee.email}</div>
                        </div>
                      </td>
                      {(isAdminUser || isTeamLeadUser) && (
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                          {report.department.name || 'N/A'}
                        </td>
                      )}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                        <div className="flex flex-col">
                          <span className="font-medium">{report.submittedByName}</span>
                          {report.submittedBy === user?.id && (
                            <span className="text-xs text-blue-600">(You)</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-gray-900">
                          {new Date(report.submittedAt).toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
                        </div>
                        <div className="text-xs text-gray-500">
                          {new Date(report.submittedAt).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        {report.score ? (
                          <div className={`text-lg font-bold ${getScoreColorClass(report.score, report.maxScore)}`}>
                            {editingScore === report.id ? (
                              <div className="flex items-center space-x-2">
                                <input
                                  type="number"
                                  value={newScore}
                                  onChange={(e) => setNewScore(e.target.value)}
                                  min="0"
                                  max={report.maxScore}
                                  className="w-16 px-2 py-1 text-sm border rounded"
                                />
                                <span>/{report.maxScore}</span>
                                <button 
                                  onClick={() => saveScore(report.id)}
                                  className="text-green-600 hover:text-green-800 text-sm"
                                >
                                  ✓
                                </button>
                                <button 
                                  onClick={cancelEdit}
                                  className="text-red-600 hover:text-red-800 text-sm"
                                >
                                  ✗
                                </button>
                              </div>
                            ) : (
                              <div className="flex items-center space-x-2">
                                <div>
                                  {report.score}/{report.maxScore}
                                  <div className="text-xs font-normal text-gray-500">
                                    {Math.round((report.score / report.maxScore) * 100)}%
                                  </div>
                                </div>
                                {report.canEdit && (isTeamLeadUser || isPMUser) && (
                                  <button
                                    onClick={() => handleScoreEdit(report.id)}
                                    className="text-blue-600 hover:text-blue-800 text-xs ml-2"
                                  >
                                    Edit
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        ) : (
                          <span className="text-gray-400">Not scored</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 inline-flex text-xs leading-5 font-semibold rounded-full ${getStatusBadgeClass(report.status)}`}>
                          {report.status.charAt(0).toUpperCase() + report.status.slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                        <div className="flex items-center space-x-3">
                          <button
                            onClick={() => toggleExpand(report.id)}
                            className="text-primary-600 hover:text-primary-900"
                          >
                            {expandedItems[report.id] ? (
                              <FiChevronDown className="h-5 w-5" />
                            ) : (
                              <FiChevronRight className="h-5 w-5" />
                            )}
                          </button>
                          <Link href={`/reports/view/${report.id}`}>
                            <a className="text-primary-600 hover:text-primary-800">
                              View
                            </a>
                          </Link>
                          {report.canEdit && (isTeamLeadUser || isPMUser) && (
                            <button
                              onClick={() => handleFeedbackEdit(report.id)}
                              className="text-blue-600 hover:text-blue-800"
                            >
                              Review
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                    {expandedItems[report.id] && (
                      <tr>
                        <td colSpan={(isAdminUser || isTeamLeadUser) ? 7 : 6} className="px-6 py-4 bg-gray-50">
                          <div className="text-sm">
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <h4 className="font-medium mb-2">Assessment Details</h4>
                                <div className="space-y-2 text-gray-600">
                                  <div>
                                    <span className="font-medium text-gray-500">Submitted by:</span>{' '}
                                    {report.submittedByName}
                                    {report.submittedBy === user?.id && ' (You)'}
                                  </div>
                                  <div>
                                    <span className="font-medium text-gray-500">Date:</span>{' '}
                                    {new Date(report.submittedAt).toLocaleString()}
                                  </div>
                                  <div>
                                    <span className="font-medium text-gray-500">Assessment Type:</span>{' '}
                                    {report.reportType === 'manager-assessment' ? 'Manager Review' : 
                                     report.reportType === 'peer-review' ? 'Peer Review' : 
                                     report.reportType === 'department-submission' ? 'Department Submission' : 
                                     report.reportType === 'project-submission' ? 'Project Team Submission' : 'Self Assessment'}
                                  </div>
                                  <div>
                                    <span className="font-medium text-gray-500">Form:</span>{' '}
                                    {report.form.title}
                                  </div>
                                  {report.projectName && (
                                    <div>
                                      <span className="font-medium text-gray-500">Project:</span>{' '}
                                      {report.projectName}
                                    </div>
                                  )}
                                  {report.reviewedBy && (
                                    <div>
                                      <span className="font-medium text-gray-500">Reviewed by:</span>{' '}
                                      {report.reviewedBy}
                                    </div>
                                  )}
                                  {report.reviewedAt && (
                                    <div>
                                      <span className="font-medium text-gray-500">Reviewed at:</span>{' '}
                                      {new Date(report.reviewedAt).toLocaleDateString()}
                                    </div>
                                  )}
                                </div>
                              </div>
                              
                              <div>
                                <h4 className="font-medium mb-2">Performance Summary</h4>
                                <div className="h-2 bg-gray-200 rounded-full mb-2">
                                  <div 
                                    className="h-2 bg-primary-600 rounded-full" 
                                    style={{ width: `${(report.score / report.maxScore) * 100}%` }}
                                  ></div>
                                </div>
                                <div className="flex justify-between text-xs text-gray-600">
                                  <span>0%</span>
                                  <span>50%</span>
                                  <span>100%</span>
                                </div>
                                <div className="mt-2 text-center">
                                  <span className={`text-lg font-bold ${getScoreColorClass(report.score, report.maxScore)}`}>
                                    {Math.round((report.score / report.maxScore) * 100)}% Overall
                                  </span>
                                </div>
                              </div>
                            </div>
                            
                            {/* Feedback Section */}
                            <div className="mt-4 border-t pt-4">
                              <h4 className="font-medium mb-2">Feedback & Comments</h4>
                              {editingFeedback === report.id ? (
                                <div className="space-y-3">
                                  <textarea
                                    value={newFeedback}
                                    onChange={(e) => setNewFeedback(e.target.value)}
                                    placeholder="Add your feedback and comments..."
                                    rows={4}
                                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                                  />
                                  <div className="flex space-x-2">
                                    <Button 
                                      size="sm" 
                                      onClick={() => saveFeedback(report.id)}
                                    >
                                      Save Feedback
                                    </Button>
                                    <Button 
                                      size="sm" 
                                      variant="outline" 
                                      onClick={cancelEdit}
                                    >
                                      Cancel
                                    </Button>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  {report.feedback ? (
                                    <div className="bg-blue-50 p-3 rounded-md">
                                      <p className="text-sm text-blue-800">{report.feedback}</p>
                                      {report.canEdit && (isTeamLeadUser || isPMUser) && (
                                        <button
                                          onClick={() => handleFeedbackEdit(report.id)}
                                          className="text-blue-600 hover:text-blue-800 text-xs mt-2"
                                        >
                                          Edit Feedback
                                        </button>
                                      )}
                                    </div>
                                  ) : (
                                    <div className="text-gray-500 text-sm">
                                      No feedback provided yet.
                                      {report.canEdit && (isTeamLeadUser || isPMUser) && (
                                        <>
                                          {' '}
                                          <button
                                            onClick={() => handleFeedbackEdit(report.id)}
                                            className="text-blue-600 hover:text-blue-800"
                                          >
                                            Add Feedback
                                          </button>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                            
                            <div className="mt-4 flex justify-end">
                              <Link href={`/reports/view/${report.id}`}>
                                <a>
                                  <Button size="sm">
                                    View Full Report
                                  </Button>
                                </a>
                              </Link>
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Form Analytics Section for Admin */}
      {isAdminUser && (
        <div className="mb-8">
          <h2 className="text-xl font-bold mb-4">Form Analytics</h2>
          <div className="overflow-x-auto">
            <table className="min-w-full border text-sm">
              <thead>
                <tr className="bg-gray-100">
                  <th className="px-4 py-2 border">Form</th>
                  <th className="px-4 py-2 border">Filled</th>
                  <th className="px-4 py-2 border">Assigned</th>
                  <th className="px-4 py-2 border">Completion %</th>
                </tr>
              </thead>
              <tbody>
                {formAnalytics.map(a => (
                  <tr key={a.form.id}>
                    <td className="px-4 py-2 border">{a.form.title}</td>
                    <td className="px-4 py-2 border">{a.filledCount}</td>
                    <td className="px-4 py-2 border">{a.assignedCount}</td>
                    <td className="px-4 py-2 border">{a.assignedCount > 0 ? ((a.filledCount / a.assignedCount) * 100).toFixed(0) + '%' : 'N/A'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
