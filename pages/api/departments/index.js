// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getDepartments, addDepartment } from '../../../lib/data';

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
  if (req.method === 'GET') {
    try {
      console.log('API: Fetching departments...');
      console.log('DATABASE_URL exists:', !!process.env.DATABASE_URL);
      const departments = await getDepartments();
      console.log('API: Departments fetched:', departments.length);
      res.status(200).json(departments);
    } catch (error) {
      console.error('API Error fetching departments:', error);
      res.status(500).json({ error: 'Failed to fetch departments', details: error.message });
    }
  } else if (req.method === 'POST') {
    try {
      // Check authentication and authorization
      const user = getUserFromCookies(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Only administrators can add departments.' });
      }

      console.log('API: Creating department...');
      const departmentData = req.body;
      
      // Validate required fields
      if (!departmentData.name) {
        return res.status(400).json({ error: 'Name is required' });
      }

      const newDepartment = await addDepartment(departmentData);
      console.log('API: Department created:', newDepartment.id);
      res.status(201).json(newDepartment);
    } catch (error) {
      console.error('API Error creating department:', error);
      res.status(500).json({ error: 'Failed to create department', details: error.message });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 