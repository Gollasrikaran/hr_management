import { getDepartmentTeamLeads, addDepartmentTeamLead } from '../../../../lib/data';

export default async function handler(req, res) {
  const { id } = req.query;

  if (req.method === 'GET') {
    try {
      const teamLeads = await getDepartmentTeamLeads(id);
      res.status(200).json(teamLeads);
    } catch (error) {
      console.error('Error fetching department team leads:', error);
      res.status(500).json({ error: 'Failed to fetch department team leads' });
    }
  } else if (req.method === 'POST') {
    try {
      const { employeeId } = req.body;
      
      if (!employeeId) {
        return res.status(400).json({ error: 'Employee ID is required' });
      }

      const teamLead = await addDepartmentTeamLead(id, employeeId);
      
      if (!teamLead) {
        return res.status(400).json({ error: 'Employee is already a team lead for this department' });
      }

      res.status(201).json(teamLead);
    } catch (error) {
      console.error('Error adding department team lead:', error);
      res.status(500).json({ error: 'Failed to add department team lead' });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 