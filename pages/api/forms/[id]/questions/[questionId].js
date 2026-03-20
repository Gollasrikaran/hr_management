import { getFormById, updateFormQuestion, deleteFormQuestion } from '../../../../../lib/data';

export default async function handler(req, res) {
  const { method } = req;
  const { id: formId, questionId } = req.query;
  
  try {
    switch (method) {
      case 'PUT':
        await handlePut(req, res, formId, questionId);
        break;
      case 'DELETE':
        await handleDelete(req, res, formId, questionId);
        break;
      default:
        res.setHeader('Allow', ['PUT', 'DELETE']);
        res.status(405).json({ error: `Method ${method} Not Allowed` });
    }
  } catch (error) {
    console.error('Form question API error:', error);
    res.status(500).json({ error: 'Internal server error' });
  }
}

async function handlePut(req, res, formId, questionId) {
  const questionData = req.body;
  
  try {
    // Check if form exists
    const form = await getFormById(formId);
    if (!form) {
      return res.status(404).json({ error: 'Form not found' });
    }
    
    // Update question using data layer
    const updatedQuestion = await updateFormQuestion(questionId, formId, questionData);
    
    if (!updatedQuestion) {
      return res.status(404).json({ error: 'Question not found' });
    }
    
    res.status(200).json(updatedQuestion);
  } catch (error) {
    console.error('Error updating question:', error);
    res.status(500).json({ error: 'Failed to update question' });
  }
}

async function handleDelete(req, res, formId, questionId) {
  try {
    // Check if form exists
    const form = await getFormById(formId);
    if (!form) {
      return res.status(404).json({ error: 'Form not found' });
    }
    
    // Delete question using data layer
    const success = await deleteFormQuestion(questionId, formId);
    
    if (!success) {
      return res.status(404).json({ error: 'Question not found' });
    }
    
    res.status(200).json({ message: 'Question deleted successfully' });
  } catch (error) {
    console.error('Error deleting question:', error);
    res.status(500).json({ error: 'Failed to delete question' });
  }
} 