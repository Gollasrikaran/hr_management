// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getEmployees } from '../../../lib/data';

export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  try {
    const { email } = req.body;

    if (!email) {
      return res.status(400).json({ message: 'Email is required' });
    }

    // Get all employees and find the one with matching email
    const employees = await getEmployees();
    const employee = employees.find(emp => 
      emp.email.toLowerCase() === email.toLowerCase()
    );

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }

    // Return employee data (excluding sensitive information)
    const employeeData = {
      id: employee.id,
      name: employee.name,
      email: employee.email,
      designation: employee.designation,
      department_id: employee.department_id || employee.departmentId,
      job_role: employee.job_role || employee.jobRole,
      phone_number: employee.phone_number || employee.phoneNumber,
      created_at: employee.created_at,
      updated_at: employee.updated_at
    };

    res.status(200).json({ employee: employeeData });
  } catch (error) {
    console.error('Error fetching employee data:', error);
    res.status(500).json({ 
      message: 'Failed to fetch employee data',
      error: error.message 
    });
  }
} 