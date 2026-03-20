// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getDepartmentMembers, addDepartmentMember, removeDepartmentMember } from '../../../../lib/data';

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const members = await getDepartmentMembers(id);
      res.status(200).json(members);
    } catch (error) {
      console.error('Error fetching department members:', error);
      res.status(500).json({ error: 'Failed to fetch department members' });
    }
  } else if (req.method === 'POST') {
    try {
      const { employeeId } = req.body;
      
      if (!employeeId) {
        return res.status(400).json({ error: 'Employee ID is required' });
      }

      const result = await addDepartmentMember(id, employeeId);
      res.status(201).json(result);
    } catch (error) {
      console.error('Error adding department member:', error);
      res.status(500).json({ error: 'Failed to add department member' });
    }
  } else if (req.method === 'DELETE') {
    try {
      const { employeeId } = req.body;
      
      if (!employeeId) {
        return res.status(400).json({ error: 'Employee ID is required' });
      }

      const result = await removeDepartmentMember(id, employeeId);
      res.status(200).json(result);
    } catch (error) {
      console.error('Error removing department member:', error);
      res.status(500).json({ error: 'Failed to remove department member' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}