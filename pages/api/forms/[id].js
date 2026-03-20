// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getFormById, updateForm, deleteForm } from '../../../lib/data';

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const form = await getFormById(id);
      if (!form) {
        return res.status(404).json({ error: 'Form not found' });
      }
      res.status(200).json(form);
    } catch (error) {
      console.error('Error fetching form:', error);
      res.status(500).json({ error: 'Failed to fetch form' });
    }
  } else if (req.method === 'PUT') {
    try {
      const formData = req.body;
      
      // Validate required fields
      if (!formData.title) {
        return res.status(400).json({ error: 'Form title is required' });
      }

      const updatedForm = await updateForm(id, formData);
      if (!updatedForm) {
        return res.status(404).json({ error: 'Form not found' });
      }
      res.status(200).json(updatedForm);
    } catch (error) {
      console.error('Error updating form:', error);
      res.status(500).json({ error: 'Failed to update form' });
    }
  } else if (req.method === 'DELETE') {
    try {
      const success = await deleteForm(id);
      if (success) {
        res.status(200).json({ message: 'Form deleted successfully' });
      } else {
        res.status(404).json({ error: 'Form not found' });
      }
    } catch (error) {
      console.error('Error deleting form:', error);
      res.status(500).json({ error: 'Failed to delete form' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 