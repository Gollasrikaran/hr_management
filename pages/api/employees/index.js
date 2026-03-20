// Load environment variables
require('dotenv').config({ path: '.env.local' });

import { getEmployees, addEmployee, getDepartmentById } from '../../../lib/data';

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
      console.log('API: Fetching employees...');
      console.log('DATABASE_URL exists:', !!process.env.DATABASE_URL);
      const employees = await getEmployees();
      
      // Enrich employees with department data
      const enrichedEmployees = await Promise.all(
        employees.map(async (emp) => {
          let department = null;
          if (emp.department_id) {
            try {
              const deptData = await getDepartmentById(emp.department_id);
              if (deptData) {
                // Serialize department dates for JSON response
                department = {
                  ...deptData,
                  created_at: deptData.created_at ? deptData.created_at.toISOString() : null,
                  updated_at: deptData.updated_at ? deptData.updated_at.toISOString() : null
                };
              }
            } catch (error) {
              console.error(`Error fetching department for employee ${emp.name}:`, error);
            }
          }
          
          return {
            ...emp,
            department: department,
            // Serialize all employee dates including joining_date
            created_at: emp.created_at ? emp.created_at.toISOString() : null,
            updated_at: emp.updated_at ? emp.updated_at.toISOString() : null,
            joining_date: emp.joining_date && emp.joining_date !== 'null' && emp.joining_date instanceof Date ? emp.joining_date.toISOString() : emp.joining_date,
          };
        })
      );
      
      console.log('API: Employees fetched:', enrichedEmployees.length);
      res.status(200).json(enrichedEmployees);
    } catch (error) {
      console.error('API Error fetching employees:', error);
      res.status(500).json({ error: 'Failed to fetch employees', details: error.message });
    }
  } else if (req.method === 'POST') {
    try {
      // Check authentication and authorization
      const user = getUserFromCookies(req);
      if (!user) {
        return res.status(401).json({ error: 'Authentication required' });
      }

      if (user.role !== 'admin') {
        return res.status(403).json({ error: 'Access denied. Only administrators can add employees.' });
      }

      console.log('API: Creating employee...');
      const employeeData = req.body;
      console.log('Employee data received:', JSON.stringify(employeeData, null, 2));
      
      // Validate required fields
      if (!employeeData.name || !employeeData.email) {
        console.log('Validation failed: Missing name or email');
        return res.status(400).json({ error: 'Name and email are required' });
      }

      if (!employeeData.phoneNumber) {
        console.log('Validation failed: Missing phone number');
        return res.status(400).json({ error: 'Phone number is required' });
      }

      if (!employeeData.designation) {
        console.log('Validation failed: Missing designation');
        return res.status(400).json({ error: 'Designation is required' });
      }

      // Ensure departmentIds is an array
      if (employeeData.departmentIds && !Array.isArray(employeeData.departmentIds)) {
        console.log('Converting departmentIds to array');
        employeeData.departmentIds = [employeeData.departmentIds];
      }

      // Check if employee with same email already exists
      const existingEmployees = await getEmployees();
      const duplicateEmail = existingEmployees.find(emp => emp.email.toLowerCase() === employeeData.email.toLowerCase());
      
      if (duplicateEmail) {
        console.log('Duplicate email found:', employeeData.email);
        return res.status(400).json({ error: 'An employee with this email already exists' });
      }
      
      // Check if employee number is unique (if provided)
      if (employeeData.employeeNumber) {
        const duplicateEmpNumber = existingEmployees.find(emp => emp.employee_number && emp.employee_number.toLowerCase() === employeeData.employeeNumber.toLowerCase());
        
        if (duplicateEmpNumber) {
          console.log('Duplicate employee number found:', employeeData.employeeNumber);
          return res.status(400).json({ error: 'An employee with this employee number already exists' });
        }
      }

      console.log('Creating employee with data:', {
        name: employeeData.name,
        email: employeeData.email,
        phoneNumber: employeeData.phoneNumber,
        designation: employeeData.designation,
        jobRole: employeeData.jobRole,
        departmentIds: employeeData.departmentIds,
        joiningDate: employeeData.joiningDate,
        employeeNumber: employeeData.employeeNumber
      });

      const newEmployee = await addEmployee(employeeData);
      console.log('API: Employee created successfully:', newEmployee.id);
      res.status(201).json(newEmployee);
    } catch (error) {
      console.error('Error creating employee:', error);
      console.error('Error stack:', error.stack);
      
      // Check for PostgreSQL unique constraint violation
      if (error.code === '23505') {
        return res.status(400).json({ error: 'An employee with this email already exists' });
      }
      
      // Provide more detailed error information
      res.status(500).json({ 
        error: 'Failed to create employee',
        details: error.message,
        code: error.code
      });
    }
  } else {
    res.setHeader('Allow', ['GET', 'POST']);
    res.status(405).end(`Method ${req.method} Not Allowed`);
  }
} 