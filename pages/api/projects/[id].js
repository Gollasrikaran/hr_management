// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getProjectById, deleteProject, updateProject } from '../../../lib/data';

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const project = await getProjectById(id);
      if (!project) {
        return res.status(404).json({ error: 'Project not found' });
      }
      res.status(200).json(project);
    } catch (error) {
      console.error('Error fetching project:', error);
      res.status(500).json({ error: 'Failed to fetch project' });
    }
  } else if (req.method === 'PUT') {
    try {
      const projectData = req.body;
      
      // Validate required fields
      if (!projectData.name) {
        return res.status(400).json({ error: 'Project name is required' });
      }

      const updatedProject = await updateProject(id, projectData);
      if (!updatedProject) {
        return res.status(404).json({ error: 'Project not found' });
      }
      res.status(200).json(updatedProject);
    } catch (error) {
      console.error('Error updating project:', error);
      res.status(500).json({ error: 'Failed to update project' });
    }
  } else if (req.method === 'DELETE') {
    try {
      const success = await deleteProject(id);
      if (success) {
        res.status(200).json({ message: 'Project deleted successfully' });
      } else {
        res.status(404).json({ error: 'Project not found' });
      }
    } catch (error) {
      console.error('Error deleting project:', error);
      res.status(500).json({ error: 'Failed to delete project' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'PUT', 'DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 