
import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
import { FiArrowLeft, FiSave, FiList, FiAlertCircle } from 'react-icons/fi';
import { toast } from 'react-toastify';
import { Button } from '../../../components/Button';
import { Input } from '../../../components/Input';
import { Select } from '../../../components/Select';
import { Label } from '../../../components/Label';
import { Card } from '../../../components/Card';
import { isSupabaseConfigured, supabase } from '../../../lib/supabase-client';

export default function FormScoreSettings() {
  const [form, setForm] = useState(null);
  const [questions, setQuestions] = useState([]);
  const [categories, setCategories] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [newCategory, setNewCategory] = useState({ name: '', description: '', weight: 1 });
  
  const router = useRouter();
  const { id } = router.query;

  useEffect(() => {
    if (id) {
      fetchFormData();
    }
  }, [id, fetchFormData]);

  const fetchFormData = useCallback(async () => {
    try {
      setIsLoading(true);
      
      if (isSupabaseConfigured()) {
        // Fetch form data from Supabase
        const { data: formData, error: formError } = await supabase
          .from('score_forms')
          .select('*')
          .eq('id', id)
          .single();
        
        if (formError) throw formError;
        
        // Fetch questions
        const { data: questionsData, error: questionsError } = await supabase
          .from('form_questions')
          .select('*')
          .eq('form_id', id)
          .order('order_number');
        
        if (questionsError) throw questionsError;
        
        // Fetch categories
        const { data: categoriesData, error: categoriesError } = await supabase
          .from('score_categories')
          .select('*')
          .eq('form_id', id);
        
        if (categoriesError) throw categoriesError;
        
        setForm(formData);
        setQuestions(questionsData.map(q => ({
          ...q,
          category_id: q.category_id || '',
          max_score: q.max_score || 5,
          score_weight: q.score_weight || 1
        })));
        setCategories(categoriesData);
      } else {
        // Mock data for demo
        const mockForm = {
          id: id,
          title: 'Employee Performance Review',
          description: 'Quarterly performance evaluation form',
          status: 'published'
        };
        
        const mockQuestions = [
          {
            id: 'q1',
            question_text: 'How would you rate your overall performance?',
            question_type: 'linear_scale',
            is_required: true,
            order_number: 0,
            category_id: '',
            max_score: 5,
            score_weight: 1
          },
          {
            id: 'q2',
            question_text: 'What skills have you improved in the last quarter?',
            question_type: 'multiple_choice',
            is_required: true,
            order_number: 1,
            category_id: '',
            max_score: 5,
            score_weight: 2
          },
          {
            id: 'q3',
            question_text: 'What are your goals for the next quarter?',
            question_type: 'long_text',
            is_required: false,
            order_number: 2,
            category_id: '',
            max_score: 5,
            score_weight: 1
          }
        ];
        
        const mockCategories = [
          {
            id: 'cat1',
            form_id: id,
            name: 'Technical Skills',
            description: 'Assessment of technical abilities and competencies',
            weight: 3
          },
          {
            id: 'cat2',
            form_id: id,
            name: 'Communication',
            description: 'Assessment of communication skills and effectiveness',
            weight: 2
          },
          {
            id: 'cat3',
            form_id: id,
            name: 'Teamwork',
            description: 'Assessment of collaboration and team contributions',
            weight: 2
          }
        ];
        
        setForm(mockForm);
        setQuestions(mockQuestions);
        setCategories(mockCategories);
      }
    } catch (error) {
      console.error('Error fetching form data:', error);
      toast.error('Failed to load form data');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  const handleQuestionChange = (questionId, field, value) => {
    setQuestions(prev => 
      prev.map(q => 
        q.id === questionId 
          ? { ...q, [field]: value } 
          : q
      )
    );
  };

  const handleCategoryChange = (categoryId, field, value) => {
    setCategories(prev => 
      prev.map(c => 
        c.id === categoryId 
          ? { ...c, [field]: value } 
          : c
      )
    );
  };

  const handleAddCategory = async () => {
    if (!newCategory.name.trim()) {
      toast.error('Category name is required');
      return;
    }
    
    try {
      if (isSupabaseConfigured()) {
        const { data, error } = await supabase
          .from('score_categories')
          .insert([
            { 
              form_id: id,
              name: newCategory.name,
              description: newCategory.description,
              weight: parseInt(newCategory.weight) || 1
            }
          ])
          .select()
          .single();
        
        if (error) throw error;
        
        setCategories(prev => [...prev, data]);
      } else {
        // Mock for demo
        const newCat = {
          id: `cat${Math.random().toString(36).substring(2, 9)}`,
          form_id: id,
          name: newCategory.name,
          description: newCategory.description,
          weight: parseInt(newCategory.weight) || 1
        };
        
        setCategories(prev => [...prev, newCat]);
      }
      
      setNewCategory({ name: '', description: '', weight: 1 });
      toast.success('Category added successfully');
    } catch (error) {
      console.error('Error adding category:', error);
      toast.error('Failed to add category');
    }
  };

  const handleSave = async () => {
    setIsSaving(true);
    
    try {
      if (isSupabaseConfigured()) {
        // Update questions with scoring settings
        const updates = questions.map(q => ({
          id: q.id,
          category_id: q.category_id || null,
          max_score: parseInt(q.max_score) || 5,
          score_weight: parseInt(q.score_weight) || 1
        }));
        
        const { error } = await supabase
          .from('form_questions')
          .upsert(updates);
        
        if (error) throw error;
        
        // Update categories
        const categoryUpdates = categories.map(c => ({
          id: c.id,
          name: c.name,
          description: c.description,
          weight: parseInt(c.weight) || 1
        }));
        
        const { error: categoryError } = await supabase
          .from('score_categories')
          .upsert(categoryUpdates);
        
        if (categoryError) throw categoryError;
      }
      
      toast.success('Score settings saved successfully');
      router.push(`/forms/${id}`);
    } catch (error) {
      console.error('Error saving score settings:', error);
      toast.error('Failed to save score settings');
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-primary-600"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto fade-in pb-12">
      <div className="mb-6">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => router.push(`/forms/${id}`)}
          className="mb-2"
        >
          <FiArrowLeft className="mr-2" />
          Back to Form
        </Button>
        <h1 className="text-2xl font-bold">Score Settings: {form?.title}</h1>
        <p className="text-gray-500">Configure how questions are scored and categorized for reports</p>
      </div>

      <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4 mb-6">
        <div className="flex items-start">
          <FiAlertCircle className="text-yellow-500 mt-1 mr-3 flex-shrink-0" />
          <div>
            <h3 className="font-medium text-yellow-800">Scoring Configuration</h3>
            <p className="text-sm text-yellow-700 mt-1">
              Assign scoring weights and categories to questions to generate meaningful reports.
              Each question can have a maximum score and a weight that determines its importance.
            </p>
          </div>
        </div>
      </div>

      {/* Categories Section */}
      <Card className="mb-6">
        <Card.Header>
          <Card.Title>Score Categories</Card.Title>
          <Card.Description>
            Create categories to group questions for reporting
          </Card.Description>
        </Card.Header>
        <Card.Content className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="categoryName">Category Name</Label>
              <Input
                id="categoryName"
                value={newCategory.name}
                onChange={(e) => setNewCategory({...newCategory, name: e.target.value})}
                placeholder="e.g. Technical Skills"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="categoryDescription">Description</Label>
              <Input
                id="categoryDescription"
                value={newCategory.description}
                onChange={(e) => setNewCategory({...newCategory, description: e.target.value})}
                placeholder="Brief description"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="categoryWeight">Weight</Label>
              <div className="flex space-x-2">
                <Input
                  id="categoryWeight"
                  type="number"
                  min="1"
                  max="5"
                  value={newCategory.weight}
                  onChange={(e) => setNewCategory({...newCategory, weight: e.target.value})}
                  className="flex-1"
                />
                <Button onClick={handleAddCategory}>Add</Button>
              </div>
            </div>
          </div>

          {categories.length > 0 ? (
            <div className="mt-4 border rounded-md overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Category Name
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Description
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Weight
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {categories.map((category) => (
                    <tr key={category.id}>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          value={category.name}
                          onChange={(e) => handleCategoryChange(category.id, 'name', e.target.value)}
                          className="border-none hover:border hover:border-gray-300 focus:border-primary-500"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <Input
                          value={category.description}
                          onChange={(e) => handleCategoryChange(category.id, 'description', e.target.value)}
                          className="border-none hover:border hover:border-gray-300 focus:border-primary-500"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="number"
                          min="1"
                          max="5"
                          value={category.weight}
                          onChange={(e) => handleCategoryChange(category.id, 'weight', e.target.value)}
                          className="w-20 border-none hover:border hover:border-gray-300 focus:border-primary-500"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-4 text-gray-500">No categories defined yet.</div>
          )}
        </Card.Content>
      </Card>

      {/* Questions Scoring Section */}
      <Card>
        <Card.Header>
          <Card.Title>Question Scoring</Card.Title>
          <Card.Description>
            Configure how each question contributes to the overall score
          </Card.Description>
        </Card.Header>
        <Card.Content>
          {questions.length > 0 ? (
            <div className="border rounded-md overflow-hidden">
              <table className="min-w-full divide-y divide-gray-200">
                <thead className="bg-gray-50">
                  <tr>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Question
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Category
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Max Score
                    </th>
                    <th scope="col" className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Weight
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {questions.map((question) => (
                    <tr key={question.id}>
                      <td className="px-6 py-4">
                        <div className="font-medium text-gray-900">{question.question_text}</div>
                        <div className="text-xs text-gray-500">{question.question_type}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Select
                          value={question.category_id}
                          onChange={(e) => handleQuestionChange(question.id, 'category_id', e.target.value)}
                        >
                          <option value="">No Category</option>
                          {categories.map(cat => (
                            <option key={cat.id} value={cat.id}>
                              {cat.name}
                            </option>
                          ))}
                        </Select>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="number"
                          min="1"
                          max="10"
                          value={question.max_score}
                          onChange={(e) => handleQuestionChange(question.id, 'max_score', e.target.value)}
                          className="w-20"
                        />
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <Input
                          type="number"
                          min="1"
                          max="5"
                          value={question.score_weight}
                          onChange={(e) => handleQuestionChange(question.id, 'score_weight', e.target.value)}
                          className="w-20"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-gray-500">
              <p>This form has no questions yet.</p>
              <Link href={`/forms/${id}/edit`}>
                <a className="mt-4 inline-flex items-center text-primary-600 hover:text-primary-700">
                  <FiList className="mr-2" />
                  Add questions to your form
                </a>
              </Link>
            </div>
          )}
        </Card.Content>
        <Card.Footer className="flex justify-end space-x-2 border-t pt-6">
          <Button
            variant="outline"
            onClick={() => router.push(`/forms/${id}`)}
            disabled={isSaving}
          >
            Cancel
          </Button>
          <Button
            onClick={handleSave}
            disabled={isSaving || questions.length === 0}
            className="flex items-center"
          >
            <FiSave className="mr-2" />
            {isSaving ? 'Saving...' : 'Save Score Settings'}
          </Button>
        </Card.Footer>
      </Card>
    </div>
  );
}
