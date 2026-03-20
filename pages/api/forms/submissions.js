import { getFormSubmissions, getForms, getEmployees } from '../../../lib/data';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      // Get user data from cookie
      const cookies = req.headers.cookie;
      if (!cookies) {
        return res.status(401).json({ message: 'Not authenticated' });
      }

      // Parse cookies to get user data
      const cookieObj = cookies.split(';').reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split('=');
        if (key && value) {
          acc[key] = decodeURIComponent(value);
        }
        return acc;
      }, {});

      if (!cookieObj.user) {
        return res.status(401).json({ message: 'User not found' });
      }

      const user = JSON.parse(cookieObj.user);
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
            form_title: form?.title || 'Unknown Form',
            form_type: form?.form_type || 'feedback'
          };
        });
      };

      res.status(200).json({
        mySubmissions: serializeSubmissions(mySubmissions),
        submissionsForMe: serializeSubmissions(submissionsForMe),
        allSubmissions: serializeSubmissions(allSubmissionsForAdmin),
        isAdmin: user.role === 'admin' || user.role === 'co_founder'
      });
    } catch (error) {
      console.error('Error fetching submissions:', error);
      res.status(500).json({
        message: 'Failed to fetch submissions',
        error: error.message
      });
    }
  } else {
    res.setHeader('Allow', ['GET']);
    res.status(405).json({ message: 'Method not allowed' });
  }
} 