import { query } from '../../../lib/postgres';

export default async function handler(req, res) {
  if (req.method === 'POST') {
    try {
      // Mark overdue forms as due
      const currentDate = new Date();
      
      await query(
        'UPDATE form_submissions SET is_due = true WHERE next_due_date <= $1 AND is_due = false',
        [currentDate]
      );

      // Get all due forms
      const dueFormsResult = await query(
        `SELECT fs.*, sf.title as form_title, sf.frequency 
         FROM form_submissions fs 
         JOIN score_forms sf ON fs.form_id = sf.id 
         WHERE fs.is_due = true AND sf.frequency != 'once'`
      );

      res.status(200).json({
        message: 'Due dates updated successfully',
        dueSubmissions: dueFormsResult.rows
      });
    } catch (error) {
      console.error('Error checking due dates:', error);
      res.status(500).json({ 
        message: 'Failed to check due dates',
        error: error.message 
      });
    }
  } else if (req.method === 'GET') {
    try {
      // Get all forms that are currently due
      const dueFormsResult = await query(
        `SELECT fs.*, sf.title as form_title, sf.frequency 
         FROM form_submissions fs 
         JOIN score_forms sf ON fs.form_id = sf.id 
         WHERE fs.is_due = true`
      );

      res.status(200).json(dueFormsResult.rows);
    } catch (error) {
      console.error('Error fetching due forms:', error);
      res.status(500).json({ 
        message: 'Failed to fetch due forms',
        error: error.message 
      });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).json({ message: 'Method not allowed' });
  }
} 