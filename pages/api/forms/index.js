// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getForms, addForm } from '../../../lib/data';

export default async function handler(req, res) {
  if (req.method === 'GET') {
    try {
      console.log('API: Fetching forms...');
      const forms = await getForms();
      console.log('API: Forms fetched:', forms.length);
      res.status(200).json(forms);
    } catch (error) {
      console.error('Error fetching forms:', error);
      res.status(500).json({ error: 'Failed to fetch forms' });
    }
  } else if (req.method === 'POST') {
    try {
      console.log('API: Creating form...');
      const formData = req.body;
      
      // Validate required fields
      if (!formData.title) {
        return res.status(400).json({ error: 'Form title is required' });
      }
      
      if (!formData.start_date) {
        return res.status(400).json({ error: 'Start date is required' });
      }
      
      // For monthly project review, allocation month is required
      if (formData.form_type === 'monthly_project_review' && !formData.allocation_month) {
        return res.status(400).json({ error: 'Project allocation month is required for Monthly Project Review' });
      }

      // Validate audience value
      const validAudiences = ['all', 'employee', 'project_manager', 'team_lead', 'co_founders', 'employee_to_pm', 'pm_to_employee', 'tl_to_members', 'from_to'];
      if (formData.audience && !validAudiences.includes(formData.audience)) {
        return res.status(400).json({ error: 'Invalid audience value' });
      }

      const newForm = await addForm(formData);
      console.log('API: Form created:', newForm.id);
      res.status(201).json(newForm);
    } catch (error) {
      console.error('Error creating form:', error);
      res.status(500).json({ error: 'Failed to create form' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 