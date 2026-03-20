// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { removeDepartmentTeamLead } from '../../../../../lib/data';

export default async function handler(req, res) {
  const { id, leadId } = req.query;

  if (req.method === 'DELETE') {
    try {
      const result = await removeDepartmentTeamLead(id, leadId);
      
      if (result) {
        res.status(200).json({ message: 'Team lead removed successfully' });
      } else {
        res.status(404).json({ error: 'Team lead not found' });
      }
    } catch (error) {
      console.error('Error removing team lead:', error);
      res.status(500).json({ error: 'Failed to remove team lead' });
    }
  } else {
    res.setHeader('Allow', ['DELETE']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
}