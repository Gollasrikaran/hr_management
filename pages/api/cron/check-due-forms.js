import { query } from '../../../lib/postgres';

export default async function handler(req, res) {
  // This endpoint should be called by a cron job (e.g., daily)
  if (req.method === 'POST') {
    try {
      const currentDate = new Date();
      
      // Mark overdue forms as due
      const updateResult = await query(
        'UPDATE form_submissions SET is_due = true WHERE next_due_date <= $1 AND is_due = false',
        [currentDate]
      );

      // Get newly due forms
      const dueFormsResult = await query(
        `SELECT fs.*, sf.title as form_title, sf.frequency, e.email as employee_email
         FROM form_submissions fs 
         JOIN score_forms sf ON fs.form_id = sf.id 
         LEFT JOIN employees e ON fs.filled_for_id = e.id
         WHERE fs.is_due = true AND fs.next_due_date <= $1`,
        [currentDate]
      );

      console.log(`Cron job: Marked ${updateResult.rowCount} forms as due`);
      console.log(`Found ${dueFormsResult.rows.length} due forms`);

      // Here you could add email notifications or other alerts
      // For now, we'll just log the due forms
      dueFormsResult.rows.forEach(submission => {
        console.log(`Due form: ${submission.form_title} for ${submission.filled_for_name} (${submission.filled_for_email})`);
      });

      res.status(200).json({
        message: 'Due forms check completed',
        formsMarkedDue: updateResult.rowCount,
        dueSubmissions: dueFormsResult.rows.length
      });
    } catch (error) {
      console.error('Error in cron job:', error);
      res.status(500).json({ 
        message: 'Failed to check due forms',
        error: error.message 
      });
    }
  } else {
    res.setHeader('Allow', ['POST']);
    res.status(405).json({ message: 'Method not allowed' });
  }
} 