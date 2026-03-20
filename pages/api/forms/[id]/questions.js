import { getFormById, addFormQuestion } from '../../../../lib/data';

export default async function handler(req, res) {
  const { method } = req;
  const { id } = req.query;
  
  try {
    switch (method) {
      case 'POST':
        await handlePost(req, res, id);
        break;
      default:
        res.setHeader('Allow', ['POST']);
        res.status(405).json({ error: `Method ${method} Not Allowed` });
    }
  } catch (error) {
    console.error('Form questions API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

async function handlePost(req, res, formId) {
  const questionData = req.body;
  
  if (!questionData.question && !questionData.title) {
    return res.status(400).json({ error: 'Question text is required' });
  }
  
  if (!questionData.type) {
    return res.status(400).json({ error: 'Question type is required' });
  }
  
  try {
    // Check if form exists
    const form = await getFormById(formId);
    if (!form) {
      return res.status(404).json({ error: 'Form not found' });
    }
    
    // Add question to form
    const question = await addFormQuestion(formId, questionData);
    res.status(201).json(question);
  } catch (error) {
    console.error('Error adding question to form:', error);
    res.status(500).json({ error: 'Failed to add question to form' });
  }
} 