// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getProjectMembers, addProjectMember, removeProjectMember } from '../../../../lib/data';

// Authentication helper function
const getUserFromCookies = (req) => {
  try {
    if (req.headers.cookie) {
      const cookies = req.headers.cookie.split(';').reduce((acc, cookie) => {
        const [key, value] = cookie.trim().split('=');
        acc[key] = value;
        return acc;
      }, {});
      
      if (cookies.user) {
        return JSON.parse(decodeURIComponent(cookies.user));
      }
    }
    return null;
  } catch (error) {
    console.error('Error parsing user from cookies:', error);
    return null;
  }
};

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const members = await getProjectMembers(id);
      res.status(200).json(members);
    } catch (error) {
      console.error('Error fetching project members:', error);
      res.status(500).json({ error: 'Failed to fetch project members' });
    }
  } else if (req.method === 'POST') {
    try {
      // Check authentication and authorization
      const user = getUserFromCookies(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Only administrators can manage team members.' });
      }

      const { employeeId } = req.body;
      
      if (!employeeId) {
        return res.status(400).json({ error: 'Employee ID is required' });
      }

      const member = await addProjectMember(id, employeeId);
      
      if (!member) {
        return res.status(400).json({ error: 'Employee is already a member of this project' });
      }

      res.status(201).json(member);
    } catch (error) {
      console.error('Error adding project member:', error);
      res.status(500).json({ error: 'Failed to add project member' });
    }
  } else if (req.method === 'DELETE') {
    try {
      // Check authentication and authorization
      const user = getUserFromCookies(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Only administrators can manage team members.' });
      }

      const { employeeId } = req.body;
      
      if (!employeeId) {
        return res.status(400).json({ error: 'Employee ID is required' });
      }

      const success = await removeProjectMember(id, employeeId);
      
      if (!success) {
        return res.status(404).json({ error: 'Member not found in this project' });
      }

      res.status(200).json({ message: 'Member removed successfully' });
    } catch (error) {
      console.error('Error removing project member:', error);
      res.status(500).json({ error: 'Failed to remove project member' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 