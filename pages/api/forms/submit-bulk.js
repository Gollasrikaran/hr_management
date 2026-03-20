import { addFormSubmission, getFormSubmissions } from '../../../lib/data';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', ['POST']);
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    // Get user from cookie
    const cookies = req.headers.cookie;
    if (!cookies) return res.status(401).json({ message: 'Not authenticated' });
    
    const cookieObj = cookies.split(';').reduce((acc, cookie) => {
      const [key, value] = cookie.trim().split('=');
      if (key && value) acc[key] = decodeURIComponent(value);
      return acc;
    }, {});
    
    if (!cookieObj.user) return res.status(401).json({ message: 'User not found' });
    const user = JSON.parse(cookieObj.user);

    // Check if user is authorized for bulk submissions
    if (user.role !== 'project_manager' && user.role !== 'admin' && user.role !== 'team_lead') {
      return res.status(403).json({ message: 'Only project managers and team leads can submit bulk reviews' });
    }

    const { submissions } = req.body;

    if (!Array.isArray(submissions) || submissions.length === 0) {
      return res.status(400).json({ message: 'Submissions array is required' });
    }

    // Validate each submission
    for (const submission of submissions) {
      if (!submission.form_id || !submission.filled_for_id || !submission.answers) {
        return res.status(400).json({ message: 'Invalid submission data' });
      }
    }

    // Check for existing submissions to avoid duplicates
    const existingSubmissions = await getFormSubmissions();
    const existingSubmissionIds = new Set(
      existingSubmissions
        .filter(sub => sub.filled_by_email === user.email)
        .map(sub => `${sub.form_id}-${sub.filled_for_id}`)
    );

    const newSubmissions = [];
    const skippedSubmissions = [];

    for (const submission of submissions) {
      const submissionKey = `${submission.form_id}-${submission.filled_for_id}`;
      
      if (existingSubmissionIds.has(submissionKey)) {
        skippedSubmissions.push({
          employee_id: submission.filled_for_id,
          reason: 'Already submitted'
        });
        continue;
      }

      // Prepare submission data
      // Compute aggregate scores for rating-based answers (assume 10-star max when numeric)
      let totalScore = 0;
      let maxPossible = 0;
      if (submission.answers && typeof submission.answers === 'object') {
        for (const val of Object.values(submission.answers)) {
          const n = parseInt(val, 10);
          if (!isNaN(n)) {
            totalScore += n;
            maxPossible += 10; // star ratings out of 10
          }
        }
      }

      const now = new Date();
      const submissionData = {
        form_id: submission.form_id,
        filled_by_id: submission.filled_by_id,
        filled_by_email: submission.filled_by_email,
        filled_by_name: submission.filled_by_name,
        filled_for_id: submission.filled_for_id,
        filled_for_email: submission.filled_for_email,
        filled_for_name: submission.filled_for_name,
        answers: submission.answers,
        status: 'completed',
        submitted_at: submission.submitted_at || now.toISOString(),
        total_score: totalScore > 0 ? totalScore : null,
        max_possible_score: maxPossible > 0 ? maxPossible : null,
        submission_month: String((now.getMonth() + 1)).padStart(2, '0'),
        submission_year: String(now.getFullYear())
      };

      try {
        const newSubmission = await addFormSubmission(submissionData);
        newSubmissions.push(newSubmission);
        existingSubmissionIds.add(submissionKey); // Add to set to prevent duplicates in same request
      } catch (error) {
        console.error('Error adding submission:', error);
        skippedSubmissions.push({
          employee_id: submission.filled_for_id,
          reason: 'Database error'
        });
      }
    }

    res.status(200).json({
      message: 'Bulk submission completed',
      submitted: newSubmissions.length,
      skipped: skippedSubmissions.length,
      newSubmissions,
      skippedSubmissions
    });

  } catch (error) {
    console.error('Bulk submission API error:', error);
    res.status(500).json({ message: 'Failed to submit bulk reviews', error: error.message });
  }
} 