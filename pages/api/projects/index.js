// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getProjects, addProject } from '../../../lib/data';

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
      console.log('API: Fetching projects...');
      const projects = await getProjects();
      console.log('API: Projects fetched:', projects.length);
      res.status(200).json(projects);
    } catch (error) {
      console.error('API Error fetching projects:', error);
      res.status(500).json({ error: 'Failed to fetch projects', details: error.message });
    }
  } else if (req.method === 'POST') {
    try {
      // Check authentication and authorization
      const user = getUserFromCookies(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Only administrators can create projects.' });
      }

      console.log('API: Creating project...');
      const projectData = req.body;
      
      // Validate required fields
      if (!projectData.name) {
        return res.status(400).json({ error: 'Project name is required' });
      }

      const newProject = await addProject(projectData);
      console.log('API: Project created:', newProject.id);
      res.status(201).json(newProject);
    } catch (error) {
      console.error('API Error creating project:', error);
      res.status(500).json({ error: 'Failed to create project', details: error.message });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 