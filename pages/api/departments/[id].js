// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getDepartmentById, deleteDepartment, updateDepartment } from '../../../lib/data';

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const department = await getDepartmentById(id);
      if (!department) {
        return res.status(404).json({ error: 'Department not found' });
      }
      res.status(200).json(department);
    } catch (error) {
      console.error('Error fetching department:', error);
      res.status(500).json({ error: 'Failed to fetch department' });
    }
  } else if (req.method === 'PUT') {
    try {
      const departmentData = req.body;
      
      // Validate required fields
      if (!departmentData.name) {
        return res.status(400).json({ error: 'Department name is required' });
      }

      const updatedDepartment = await updateDepartment(id, departmentData);
      if (!updatedDepartment) {
        return res.status(404).json({ error: 'Department not found' });
      }
      res.status(200).json(updatedDepartment);
    } catch (error) {
      console.error('Error updating department:', error);
      res.status(500).json({ error: 'Failed to update department' });
    }
  } else if (req.method === 'DELETE') {
    try {
      const success = await deleteDepartment(id);
      if (success) {
        res.status(200).json({ message: 'Department deleted successfully' });
      } else {
        res.status(404).json({ error: 'Department not found' });
      }
    } catch (error) {
      console.error('Error deleting department:', error);
      res.status(500).json({ error: 'Failed to delete department' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 