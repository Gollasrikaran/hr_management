import { useState, useEffect } from 'react';
import Link from 'next/link';
import { FiArrowLeft, FiRefreshCw } from 'react-icons/fi';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { serializeArray, COMMON_DATE_FIELDS } from '../lib/utils';

export async function getServerSideProps(context) {
  // Import database functions only on server-side
  const { getEmployees, getFormSubmissions } = require('../lib/data');

  try {
    // Get user data from cookie
    const cookies = context.req.cookies;
    let user = null;
    if (cookies.user) {
      user = JSON.parse(cookies.user);
    }

    if (!user) {
      return {
        redirect: {
          destination: '/login',
          permanent: false,
        },
      };
    }

    const [employees, formSubmissions] = await Promise.all([
      getEmployees(),
      getFormSubmissions()
    ]);

    // Serialize dates
    const serializedEmployees = serializeArray(employees, COMMON_DATE_FIELDS.employee);
    const serializedSubmissions = serializeArray(formSubmissions, COMMON_DATE_FIELDS.submission);

    return {
      props: {
        initialEmployees: serializedEmployees,
        initialSubmissions: serializedSubmissions,
        user,
      },
    };
  } catch (error) {
    console.error('Error loading my score data:', error);
    return {
      props: {
        initialEmployees: [],
        initialSubmissions: [],
        user: null,
      },
    };
  }
}

export default function MyScore({ initialEmployees, initialSubmissions, user }) {
  const [employees, setEmployees] = useState(initialEmployees);
  const [submissions, setSubmissions] = useState(initialSubmissions);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const refreshData = async () => {
    setIsRefreshing(true);
    try {
      const res = await fetch('/api/forms/submissions', { method: 'GET' });
      if (res.ok) {
        const data = await res.json();
        const relevantSubmissions = [
          ...(data.mySubmissions || []),
          ...(data.submissionsForMe || [])
        ];
        setSubmissions(relevantSubmissions);
      }
    } catch (e) {
      console.error('Failed to refresh submissions', e);
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-8">
          <div className="flex items-center justify-between">
            <div>
              <div className="flex items-center space-x-4">
                <Link href="/">
                  <a className="text-gray-500 hover:text-gray-700">
                    <FiArrowLeft className="h-5 w-5" />
                  </a>
                </Link>
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">My Score</h1>
                  <p className="text-gray-500">
                    Your performance ratings and scores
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

        {/* Performance Scores Card */}
        <Card>
          <Card.Header>
            <Card.Title>Performance Scores</Card.Title>
            <Card.Description>
              {user.role === 'project_manager' && 'Your performance ratings from co-founders and employees'}
              {user.role === 'team_lead' && 'Your performance ratings from employees, project managers, and co-founders'}
              {user.role === 'employee' && 'Your performance ratings from project managers and team leads'}
              {!['project_manager', 'team_lead', 'employee'].includes(user.role) && 'Your performance scores'}
            </Card.Description>
          </Card.Header>
          <Card.Content>
            <div className="space-y-4">
              {(() => {
                // Get performance data for the current user
                const userSubmissions = submissions.filter(s => 
                  s.filled_for_id === user.id || 
                  s.filled_for_email?.toLowerCase() === user.email?.toLowerCase()
                );

                console.log('User submissions for scoring:', userSubmissions.length);
                console.log('User role:', user.role);
                console.log('Sample submission:', userSubmissions[0]);

                // Calculate averages by role
                const roleAverages = {};
                let totalScore = 0;
                let totalCount = 0;

                userSubmissions.forEach(submission => {
                  if (submission.total_score && submission.max_possible_score) {
                    const percentage = (submission.total_score / submission.max_possible_score) * 100;
                    
                    // Determine role based on who filled the form
                    let role = 'Unknown';
                    
                    // First try to get role from filled_by_role
                    if (submission.filled_by_role) {
                      role = submission.filled_by_role;
                    } 
                    // Try to determine from email patterns
                    else if (submission.filled_by_email?.includes('admin') || submission.filled_by_email?.includes('co-founder')) {
                      role = 'co-founder';
                    }
                    // Try to determine from form audience or type
                    else if (submission.form_type === 'monthly_project_review' || submission.audience === 'pm_to_employee') {
                      role = 'project_manager';
                    }
                    else if (submission.audience === 'team_lead_to_employee') {
                      role = 'team_lead';
                    }
                    // Default fallback - try to match with employees data
                    else {
                      // Find the employee who submitted this form
                      const submitterEmployee = employees.find(emp => 
                        emp.email?.toLowerCase() === submission.filled_by_email?.toLowerCase()
                      );
                      if (submitterEmployee) {
                        role = submitterEmployee.job_role || 'employee';
                      } else {
                        role = 'employee'; // default
                      }
                    }

                    // Map role names to match our target types
                    const roleMapping = {
                      'project_manager': 'project_manager',
                      'pm': 'project_manager',
                      'team_lead': 'team_lead',
                      'tl': 'team_lead',
                      'employee': 'employees',
                      'emp': 'employees',
                      'co-founder': 'co-founder',
                      'co_founder': 'co-founder',
                      'admin': 'co-founder'
                    };
                    
                    const mappedRole = roleMapping[role.toLowerCase()] || role.toLowerCase();
                    
                    console.log(`Submission role detection: ${role} -> ${mappedRole}, percentage: ${percentage}`);

                    if (!roleAverages[mappedRole]) {
                      roleAverages[mappedRole] = { total: 0, count: 0 };
                    }
                    roleAverages[mappedRole].total += percentage;
                    roleAverages[mappedRole].count += 1;
                    
                    totalScore += percentage;
                    totalCount += 1;
                  }
                });

                // Get scoring targets based on user role
                let scoringTargets = [];
                
                if (user.role === 'project_manager') {
                  scoringTargets = [
                    { type: 'co-founder', label: 'Co-founders', icon: '👑', color: 'purple' },
                    { type: 'employees', label: 'Employees', icon: '👥', color: 'blue' }
                  ];
                } else if (user.role === 'team_lead') {
                  scoringTargets = [
                    { type: 'employee', label: 'Employees', icon: '👥', color: 'blue' },
                    { type: 'project_manager', label: 'Project Managers', icon: '📊', color: 'green' },
                    { type: 'co-founder', label: 'Co-founders', icon: '👑', color: 'purple' }
                  ];
                } else if (user.role === 'employee') {
                  scoringTargets = [
                    { type: 'project_manager', label: 'Project Managers', icon: '📊', color: 'green' },
                    { type: 'team_lead', label: 'Team Leads', icon: '🎯', color: 'orange' }
                  ];
                }

                if (scoringTargets.length === 0) {
                  return <p className="text-gray-500 text-center py-4">No performance data available</p>;
                }

                return (
                  <>
                    {scoringTargets.map((target, index) => {
                      const average = roleAverages[target.type] 
                        ? (roleAverages[target.type].total / roleAverages[target.type].count).toFixed(1)
                        : 'N/A';
                      const count = roleAverages[target.type]?.count || 0;
                      
                      return (
                        <div key={target.type} className="flex items-center p-3 -mx-3 rounded-md">
                          <div className={`bg-${target.color}-100 p-2 rounded-full mr-3`}>
                            <span className="text-lg">{target.icon}</span>
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium">{target.label}</p>
                            <p className="text-sm text-gray-500">
                              {count > 0 ? `${count} rating${count !== 1 ? 's' : ''}` : 'No ratings yet'}
                            </p>
                          </div>
                          <div className="text-right">
                            <div className="text-lg font-bold text-gray-900">
                              {average === 'N/A' ? '—' : `${average}%`}
                            </div>
                            <div className="text-xs text-gray-500">Average</div>
                          </div>
                        </div>
                      );
                    })}
                    
                    {/* Total Average */}
                    <div className="border-t pt-4 mt-4">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center">
                          <div className="bg-gray-100 p-2 rounded-full mr-3">
                            <span className="text-lg">📊</span>
                          </div>
                          <div>
                            <p className="text-sm font-medium">Overall Average</p>
                            <p className="text-sm text-gray-500">
                              {totalCount > 0 ? `${totalCount} total rating${totalCount !== 1 ? 's' : ''}` : 'No ratings yet'}
                            </p>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-xl font-bold text-primary-600">
                            {totalCount > 0 ? `${(totalScore / totalCount).toFixed(1)}%` : '—'}
                          </div>
                          <div className="text-xs text-gray-500">Total Average</div>
                        </div>
                      </div>
                    </div>
                  </>
                );
              })()}
            </div>
          </Card.Content>
        </Card>
      </div>
    </div>
  );
}
