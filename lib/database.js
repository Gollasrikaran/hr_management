const { query, getClient } = require('./postgres.js');
const { v4: uuidv4 } = require('uuid');

// ===== DEPARTMENT FUNCTIONS =====
const getDepartments = async () => {
  try {
    const result = await query('SELECT * FROM departments ORDER BY created_at DESC');
    return result.rows;
  } catch (error) {
    console.error('Error fetching departments:', error);
    throw error;
  }
};

const getDepartmentById = async (id) => {
  try {
    const result = await query('SELECT * FROM departments WHERE id = $1', [id]);
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching department by id:', error);
    throw error;
  }
};

const addDepartment = async (departmentData) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    const departmentId = `dept-${Date.now()}`;
    const newDepartment = {
      id: departmentId,
      name: departmentData.name,
      team_lead_id: departmentData.teamLeadId || null,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    const result = await client.query(
      'INSERT INTO departments (id, name, team_lead_id, created_at, updated_at) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [newDepartment.id, newDepartment.name, newDepartment.team_lead_id, newDepartment.created_at, newDepartment.updated_at]
    );
    
    // Add team leads if provided
    if (departmentData.teamLeadIds && Array.isArray(departmentData.teamLeadIds)) {
      for (const leadId of departmentData.teamLeadIds) {
        if (leadId) {
          await client.query(
            'INSERT INTO department_team_leads (department_id, employee_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
            [departmentId, leadId, new Date(), new Date()]
          );
        }
      }
    } else if (departmentData.teamLeadId) {
      await client.query(
        'INSERT INTO department_team_leads (department_id, employee_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
        [departmentId, departmentData.teamLeadId, new Date(), new Date()]
      );
    }
    
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding department:', error);
    throw error;
  } finally {
    client.release();
  }
};

const updateDepartment = async (id, departmentData) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    const result = await client.query(
      'UPDATE departments SET name = $1, team_lead_id = $2, updated_at = $3 WHERE id = $4 RETURNING *',
      [departmentData.name, departmentData.teamLeadId || null, new Date(), id]
    );
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    
    // Update team leads if provided
    if (departmentData.teamLeadIds && Array.isArray(departmentData.teamLeadIds)) {
      // Remove existing team leads
      await client.query('DELETE FROM department_team_leads WHERE department_id = $1', [id]);
      
      // Add new team leads
      for (const leadId of departmentData.teamLeadIds) {
        if (leadId) {
          await client.query(
            'INSERT INTO department_team_leads (department_id, employee_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
            [id, leadId, new Date(), new Date()]
          );
        }
      }
    }
    
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating department:', error);
    throw error;
  } finally {
    client.release();
  }
};

const deleteDepartment = async (id) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Update employees to remove department reference
    await client.query('UPDATE employees SET department_id = NULL WHERE department_id = $1', [id]);
    
    // Remove department team leads
    await client.query('DELETE FROM department_team_leads WHERE department_id = $1', [id]);
    
    // Delete department
    const result = await client.query('DELETE FROM departments WHERE id = $1', [id]);
    
    await client.query('COMMIT');
    return result.rowCount > 0;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting department:', error);
    throw error;
  } finally {
    client.release();
  }
};

const getDepartmentMembers = async (departmentId) => {
  try {
    const result = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, created_at, updated_at FROM employees WHERE department_id = $1', [departmentId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching department members:', error);
    throw error;
  }
};

const getDepartmentTeamLeads = async (departmentId) => {
  try {
    const result = await query(`
      SELECT e.id, e.name, e.email, e.phone_number, e.designation, e.department_id, e.job_role, e.employee_number, e.created_at, e.updated_at FROM employees e
      JOIN department_team_leads dtl ON e.id = dtl.employee_id
      WHERE dtl.department_id = $1
    `, [departmentId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching department team leads:', error);
    throw error;
  }
};

const getDepartmentTeamLead = async (departmentId) => {
  try {
    const department = await getDepartmentById(departmentId);
    if (department && department.team_lead_id) {
      const result = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, created_at, updated_at FROM employees WHERE id = $1', [department.team_lead_id]);
      return result.rows[0] || null;
    }
    
    // Fallback to first team lead from new structure
    const teamLeads = await getDepartmentTeamLeads(departmentId);
    return teamLeads.length > 0 ? teamLeads[0] : null;
  } catch (error) {
    console.error('Error fetching department team lead:', error);
    throw error;
  }
};

const addDepartmentTeamLead = async (departmentId, employeeId) => {
  try {
    // Check if already a team lead
    const existing = await query(
      'SELECT * FROM department_team_leads WHERE department_id = $1 AND employee_id = $2',
      [departmentId, employeeId]
    );
    
    if (existing.rows.length > 0) return null;
    
    await query(
      'INSERT INTO department_team_leads (department_id, employee_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
      [departmentId, employeeId, new Date(), new Date()]
    );
    
    const result = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, created_at, updated_at FROM employees WHERE id = $1', [employeeId]);
    return result.rows[0];
  } catch (error) {
    console.error('Error adding department team lead:', error);
    throw error;
  }
};

const removeDepartmentTeamLead = async (departmentId, employeeId) => {
  try {
    const result = await query(
      'DELETE FROM department_team_leads WHERE department_id = $1 AND employee_id = $2',
      [departmentId, employeeId]
    );
    return result.rowCount > 0;
  } catch (error) {
    console.error('Error removing department team lead:', error);
    throw error;
  }
};

const removeDepartmentTeamLeads = async (departmentId) => {
  try {
    await query('DELETE FROM department_team_leads WHERE department_id = $1', [departmentId]);
    return true;
  } catch (error) {
    console.error('Error removing department team leads:', error);
    throw error;
  }
};

const isEmployeeTeamLead = async (employeeId) => {
  try {
    const result = await query('SELECT * FROM department_team_leads WHERE employee_id = $1', [employeeId]);
    return result.rows.length > 0;
  } catch (error) {
    console.error('Error checking if employee is team lead:', error);
    throw error;
  }
};

const getDepartmentsForTeamLead = async (employeeId) => {
  try {
    const result = await query(`
      SELECT d.* FROM departments d
      JOIN department_team_leads dtl ON d.id = dtl.department_id
      WHERE dtl.employee_id = $1
    `, [employeeId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching departments for team lead:', error);
    throw error;
  }
};

const addDepartmentMember = async (departmentId, employeeId) => {
  try {
    const result = await query(
      'UPDATE employees SET department_id = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [departmentId, employeeId]
    );
    
    if (result.rowCount === 0) {
      throw new Error('Employee not found');
    }
    
    return result.rows[0];
  } catch (error) {
    console.error('Error adding department member:', error);
    throw error;
  }
};

const removeDepartmentMember = async (departmentId, employeeId) => {
  try {
    const result = await query(
      'UPDATE employees SET department_id = NULL, updated_at = NOW() WHERE id = $1 AND department_id = $2 RETURNING *',
      [employeeId, departmentId]
    );
    
    if (result.rowCount === 0) {
      throw new Error('Employee not found in this department');
    }
    
    return result.rows[0];
  } catch (error) {
    console.error('Error removing department member:', error);
    throw error;
  }
};

// ===== EMPLOYEE FUNCTIONS =====
const getEmployees = async () => {
  try {
    const result = await query(`
      SELECT 
        e.id,
        e.name,
        e.email,
        e.phone_number,
        e.designation,
        e.department_id,
        e.job_role,
        e.employee_number,
        e.joining_date,
        e.created_at,
        e.updated_at,
        d.id as department_id,
        d.name as department_name
      FROM employees e
      LEFT JOIN departments d ON e.department_id = d.id
      ORDER BY e.created_at DESC
    `);
    
    // Process the results to normalize field names and department data
    return result.rows.map(emp => ({
      ...emp,
      // Normalize field names for consistency
      departmentId: emp.department_id,
      phoneNumber: emp.phone_number,
      jobRole: emp.job_role,
      // Add department info
      department: emp.department_id ? {
        id: emp.department_id,
        name: emp.department_name
      } : null,
      // Ensure joining_date is properly formatted
      joining_date: emp.joining_date instanceof Date ? emp.joining_date.toISOString() : (emp.joining_date || null)
    }));
  } catch (error) {
    console.error('Error fetching employees:', error);
    throw error;
  }
};

const getEmployeeById = async (id) => {
  try {
    // Get employee basic info
    const employeeResult = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, joining_date, created_at, updated_at FROM employees WHERE id = $1', [id]);
    
    if (employeeResult.rows.length === 0) return null;
    
    const emp = employeeResult.rows[0];
    
    // Get multiple departments for this employee
    const departmentsResult = await query(`
      SELECT d.id, d.name 
      FROM departments d
      JOIN employee_departments ed ON d.id = ed.department_id
      WHERE ed.employee_id = $1
      ORDER BY d.name
    `, [id]);
    
    return {
      ...emp,
      departments: departmentsResult.rows, // Array of departments
      // Keep backward compatibility
      department: departmentsResult.rows.length > 0 ? departmentsResult.rows[0] : null,
      // Normalize field names for consistency
      departmentId: emp.department_id,
      phoneNumber: emp.phone_number,
      jobRole: emp.job_role
    };
  } catch (error) {
    console.error('Error fetching employee by id:', error);
    throw error;
  }
};

const addEmployee = async (employeeData) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    
    const employeeId = `emp-${Date.now()}`;
    
    console.log('Database addEmployee - Input data:', {
      joiningDate: employeeData.joiningDate,
      joiningDateType: typeof employeeData.joiningDate,
      employeeNumber: employeeData.employeeNumber
    });
    
    const newEmployee = {
      id: employeeId,
      name: employeeData.name,
      email: employeeData.email,
      phone_number: employeeData.phoneNumber,
      designation: employeeData.designation,
      department_id: employeeData.departmentId || null, // Set department_id if provided
      job_role: employeeData.jobRole || 'employee',
      employee_number: employeeData.employeeNumber || null,
      joining_date: employeeData.joiningDate ? new Date(employeeData.joiningDate) : null,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    console.log('Database addEmployee - Processing joining_date:', {
      rawJoiningDate: employeeData.joiningDate,
      processedJoiningDate: newEmployee.joining_date,
      isValidDate: newEmployee.joining_date instanceof Date && !isNaN(newEmployee.joining_date.getTime())
    });
    
    // Insert employee
    const employeeResult = await client.query(
      'INSERT INTO employees (id, name, email, phone_number, designation, department_id, job_role, employee_number, joining_date, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *',
      [newEmployee.id, newEmployee.name, newEmployee.email, newEmployee.phone_number, newEmployee.designation, newEmployee.department_id, newEmployee.job_role, newEmployee.employee_number, newEmployee.joining_date, newEmployee.created_at, newEmployee.updated_at]
    );
    
    // Insert department associations if any departments are selected
    if (employeeData.departmentIds && Array.isArray(employeeData.departmentIds) && employeeData.departmentIds.length > 0) {
      for (const departmentId of employeeData.departmentIds) {
        await client.query(
          'INSERT INTO employee_departments (employee_id, department_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
          [employeeId, departmentId, new Date(), new Date()]
        );
      }
    }
    
    await client.query('COMMIT');
    
    console.log('Database addEmployee - Employee created:', {
      id: employeeResult.rows[0].id,
      joining_date: employeeResult.rows[0].joining_date,
      employee_number: employeeResult.rows[0].employee_number,
      name: employeeResult.rows[0].name
    });
    
    return employeeResult.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding employee:', error);
    throw error;
  } finally {
    client.release();
  }
};

const updateEmployee = async (id, employeeData) => {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    
    // Map frontend field names to database field names
    const mappedData = {
      name: employeeData.name,
      email: employeeData.email,
      phone_number: employeeData.phoneNumber,
      designation: employeeData.designation,
      job_role: employeeData.jobRole || 'employee',
      department_id: employeeData.departmentId || null,
      employee_number: employeeData.employeeId || employeeData.employeeNumber || null, // Handle both frontend field names
      joining_date: employeeData.joinedDate ? new Date(employeeData.joinedDate) : null
    };

    console.log('Database updateEmployee - Input data:', {
      employeeId: id,
      joinedDate: employeeData.joinedDate,
      mappedJoiningDate: mappedData.joining_date,
      employeeNumber: mappedData.employee_number
    });
    

    
    // Update employee basic information including department_id, employee_number, and joining_date
    const result = await client.query(
      'UPDATE employees SET name = $1, email = $2, phone_number = $3, designation = $4, job_role = $5, department_id = $6, employee_number = $7, joining_date = $8, updated_at = $9 WHERE id = $10 RETURNING *',
      [mappedData.name, mappedData.email, mappedData.phone_number, mappedData.designation, mappedData.job_role, mappedData.department_id, mappedData.employee_number, mappedData.joining_date, new Date(), id]
    );
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    
    // Update department associations if departmentIds is provided
    if (employeeData.departmentIds !== undefined) {
      // Remove existing department associations
      await client.query('DELETE FROM employee_departments WHERE employee_id = $1', [id]);
      
      // Add new department associations
      if (Array.isArray(employeeData.departmentIds) && employeeData.departmentIds.length > 0) {
        for (const departmentId of employeeData.departmentIds) {
          await client.query(
            'INSERT INTO employee_departments (employee_id, department_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
            [id, departmentId, new Date(), new Date()]
          );
        }
      }
    }
    
    await client.query('COMMIT');
    
    console.log('Database updateEmployee - Result:', {
      employeeId: result.rows[0].id,
      joining_date: result.rows[0].joining_date,
      employee_number: result.rows[0].employee_number,
      name: result.rows[0].name
    });
    
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating employee:', error);
    throw error;
  } finally {
    client.release();
  }
};

const deleteEmployee = async (id) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Update departments where this employee is team lead
    await client.query('UPDATE departments SET team_lead_id = NULL WHERE team_lead_id = $1', [id]);
    
    // Remove from department team leads
    await client.query('DELETE FROM department_team_leads WHERE employee_id = $1', [id]);
    
    // Remove from project members
    await client.query('DELETE FROM project_members WHERE employee_id = $1', [id]);
    
    // Remove from allocation members
    await client.query('DELETE FROM allocation_members WHERE employee_id = $1', [id]);
    
    // Update projects where this employee is project manager
    await client.query('UPDATE projects SET project_manager_id = NULL WHERE project_manager_id = $1', [id]);
    
    // Update allocations where this employee is project manager
    await client.query('UPDATE project_allocations SET project_manager_id = NULL WHERE project_manager_id = $1', [id]);
    
    // Delete employee
    const result = await client.query('DELETE FROM employees WHERE id = $1', [id]);
    
    await client.query('COMMIT');
    return result.rowCount > 0;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting employee:', error);
    throw error;
  } finally {
    client.release();
  }
};

// ===== PROJECT FUNCTIONS =====
const getProjects = async () => {
  try {
    const result = await query('SELECT * FROM projects ORDER BY created_at DESC');
    return result.rows;
  } catch (error) {
    console.error('Error fetching projects:', error);
    throw error;
  }
};

const getProjectById = async (id) => {
  try {
    const result = await query('SELECT * FROM projects WHERE id = $1', [id]);
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching project by id:', error);
    throw error;
  }
};

const addProject = async (projectData) => {
  try {
    const projectId = `proj-${Date.now()}`;
    const newProject = {
      id: projectId,
      name: projectData.name,
      start_month: projectData.startMonth,
      start_year: projectData.startYear,
      status: projectData.status || 'active',
      project_manager_id: projectData.projectManagerId || null,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    const result = await query(
      'INSERT INTO projects (id, name, start_month, start_year, status, project_manager_id, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING *',
      [newProject.id, newProject.name, newProject.start_month, newProject.start_year, newProject.status, newProject.project_manager_id, newProject.created_at, newProject.updated_at]
    );
    
    return result.rows[0];
  } catch (error) {
    console.error('Error adding project:', error);
    throw error;
  }
};

const updateProject = async (id, projectData) => {
  try {
    const result = await query(
      'UPDATE projects SET name = $1, start_month = $2, start_year = $3, status = $4, project_manager_id = $5, updated_at = $6 WHERE id = $7 RETURNING *',
      [projectData.name, projectData.startMonth, projectData.startYear, projectData.status || 'active', projectData.projectManagerId || null, new Date(), id]
    );
    
    if (result.rows.length === 0) return null;
    return result.rows[0];
  } catch (error) {
    console.error('Error updating project:', error);
    throw error;
  }
};

const deleteProject = async (id) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Get allocation IDs for this project
    const allocResult = await client.query('SELECT id FROM project_allocations WHERE project_id = $1', [id]);
    const allocationIds = allocResult.rows.map(row => row.id);
    
    // Remove allocation members
    for (const allocId of allocationIds) {
      await client.query('DELETE FROM allocation_members WHERE allocation_id = $1', [allocId]);
    }
    
    // Remove project allocations
    await client.query('DELETE FROM project_allocations WHERE project_id = $1', [id]);
    
    // Remove project members
    await client.query('DELETE FROM project_members WHERE project_id = $1', [id]);
    
    // Delete project
    const result = await client.query('DELETE FROM projects WHERE id = $1', [id]);
    
    await client.query('COMMIT');
    return result.rowCount > 0;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting project:', error);
    throw error;
  } finally {
    client.release();
  }
};

const getProjectMembers = async (projectId) => {
  try {
    const result = await query(`
      SELECT e.* FROM employees e
      JOIN project_members pm ON e.id = pm.employee_id
      WHERE pm.project_id = $1
    `, [projectId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching project members:', error);
    throw error;
  }
};

const getProjectManager = async (projectId) => {
  try {
    const project = await getProjectById(projectId);
    if (!project || !project.project_manager_id) return null;
    
    const result = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, created_at, updated_at FROM employees WHERE id = $1', [project.project_manager_id]);
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching project manager:', error);
    throw error;
  }
};

const addProjectMember = async (projectId, employeeId) => {
  try {
    // Check if already a member
    const existing = await query(
      'SELECT * FROM project_members WHERE project_id = $1 AND employee_id = $2',
      [projectId, employeeId]
    );
    
    if (existing.rows.length > 0) return null;
    
    await query(
      'INSERT INTO project_members (project_id, employee_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
      [projectId, employeeId, new Date(), new Date()]
    );
    
    const result = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, created_at, updated_at FROM employees WHERE id = $1', [employeeId]);
    return result.rows[0];
  } catch (error) {
    console.error('Error adding project member:', error);
    throw error;
  }
};

const removeProjectMember = async (projectId, employeeId) => {
  try {
    const result = await query(
      'DELETE FROM project_members WHERE project_id = $1 AND employee_id = $2',
      [projectId, employeeId]
    );
    return result.rowCount > 0;
  } catch (error) {
    console.error('Error removing project member:', error);
    throw error;
  }
};

const getProjectManagers = async () => {
  try {
    const result = await query('SELECT id, name, email, phone_number, designation, department_id, job_role, employee_number, created_at, updated_at FROM employees WHERE job_role = $1', ['project_manager']);
    return result.rows;
  } catch (error) {
    console.error('Error fetching project managers:', error);
    throw error;
  }
};

// ===== PROJECT ALLOCATION FUNCTIONS =====
const getProjectAllocations = async () => {
  try {
    const result = await query(`
      SELECT 
        pa.*,
        p.name as project_name,
        pm.name as manager_name
      FROM project_allocations pa
      LEFT JOIN projects p ON pa.project_id = p.id
      LEFT JOIN employees pm ON pa.project_manager_id = pm.id
      ORDER BY pa.year DESC, pa.month DESC
    `);
    return result.rows;
  } catch (error) {
    console.error('Error fetching project allocations:', error);
    throw error;
  }
};

const getProjectAllocationById = async (id) => {
  try {
    const result = await query(`
      SELECT 
        pa.*,
        p.name as project_name,
        pm.name as manager_name
      FROM project_allocations pa
      LEFT JOIN projects p ON pa.project_id = p.id
      LEFT JOIN employees pm ON pa.project_manager_id = pm.id
      WHERE pa.id = $1
    `, [id]);
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching project allocation by id:', error);
    throw error;
  }
};

const getProjectAllocationsByProject = async (projectId) => {
  try {
    const result = await query('SELECT * FROM project_allocations WHERE project_id = $1', [projectId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching project allocations by project:', error);
    throw error;
  }
};

const getProjectAllocation = async (projectId, month, year) => {
  try {
    const result = await query(
      'SELECT * FROM project_allocations WHERE project_id = $1 AND month = $2 AND year = $3',
      [projectId, month, year]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error fetching project allocation:', error);
    throw error;
  }
};

const addProjectAllocation = async (allocationData) => {
  try {
    const allocationId = uuidv4();
    const result = await query(
      'INSERT INTO project_allocations (id, project_id, month, year, project_manager_id) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [allocationId, allocationData.projectId, allocationData.month, allocationData.year, allocationData.projectManagerId]
    );
    return result.rows[0];
  } catch (error) {
    console.error('Error adding project allocation:', error);
    throw error;
  }
};

const updateProjectAllocation = async (id, allocationData) => {
  try {
    const result = await query(
      'UPDATE project_allocations SET project_id = $1, month = $2, year = $3, project_manager_id = $4, updated_at = NOW() WHERE id = $5 RETURNING *',
      [allocationData.projectId, allocationData.month, allocationData.year, allocationData.projectManagerId, id]
    );
    return result.rows[0] || null;
  } catch (error) {
    console.error('Error updating project allocation:', error);
    throw error;
  }
};

const deleteProjectAllocation = async (id) => {
  try {
    const result = await query('DELETE FROM project_allocations WHERE id = $1 RETURNING *', [id]);
    return result.rowCount > 0;
  } catch (error) {
    console.error('Error deleting project allocation:', error);
    throw error;
  }
};

const getAllocationMembers = async (allocationId) => {
  try {
    const result = await query(`
      SELECT 
        e.id,
        e.name,
        e.email,
        e.phone_number,
        e.designation,
        e.department_id,
        e.job_role,
        e.employee_number,
        e.created_at,
        e.updated_at,
        am.allocation_id,
        d.name as department_name
      FROM allocation_members am
      JOIN employees e ON am.employee_id = e.id
      LEFT JOIN departments d ON e.department_id = d.id
      WHERE am.allocation_id = $1
      ORDER BY e.name
    `, [allocationId]);
    return result.rows;
  } catch (error) {
    console.error('Error fetching allocation members:', error);
    throw error;
  }
};

const addAllocationMember = async (allocationId, employeeId) => {
  try {
    const result = await query(
      'INSERT INTO allocation_members (allocation_id, employee_id) VALUES ($1, $2) RETURNING *',
      [allocationId, employeeId]
    );
    return result.rows[0];
  } catch (error) {
    console.error('Error adding allocation member:', error);
    throw error;
  }
};

const removeAllocationMember = async (allocationId, employeeId) => {
  try {
    const result = await query(
      'DELETE FROM allocation_members WHERE allocation_id = $1 AND employee_id = $2 RETURNING *',
      [allocationId, employeeId]
    );
    return result.rowCount > 0;
  } catch (error) {
    console.error('Error removing allocation member:', error);
    throw error;
  }
};

const copyAllocationFromMonth = async (projectId, sourceMonth, sourceYear, targetMonth, targetYear) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Find source allocation
    const sourceResult = await client.query(
      'SELECT * FROM project_allocations WHERE project_id = $1 AND month = $2 AND year = $3',
      [projectId, sourceMonth, sourceYear]
    );
    
    if (sourceResult.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    
    const sourceAllocation = sourceResult.rows[0];
    
    // Check if target allocation already exists
    const targetResult = await client.query(
      'SELECT * FROM project_allocations WHERE project_id = $1 AND month = $2 AND year = $3',
      [projectId, targetMonth, targetYear]
    );
    
    let targetAllocation;
    
    if (targetResult.rows.length > 0) {
      // Update existing allocation
      const updateResult = await client.query(
        'UPDATE project_allocations SET project_manager_id = $1, updated_at = $2 WHERE id = $3 RETURNING *',
        [sourceAllocation.project_manager_id, new Date(), targetResult.rows[0].id]
      );
      targetAllocation = updateResult.rows[0];
    } else {
      // Create new allocation
      const allocationId = `alloc-${Date.now()}`;
      const insertResult = await client.query(
        'INSERT INTO project_allocations (id, project_id, month, year, project_manager_id, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *',
        [allocationId, projectId, targetMonth, targetYear, sourceAllocation.project_manager_id, new Date(), new Date()]
      );
      targetAllocation = insertResult.rows[0];
    }
    
    // Remove existing members from target if it already existed
    await client.query('DELETE FROM allocation_members WHERE allocation_id = $1', [targetAllocation.id]);
    
    // Copy members from source to target
    const membersResult = await client.query(
      'SELECT employee_id FROM allocation_members WHERE allocation_id = $1',
      [sourceAllocation.id]
    );
    
    for (const member of membersResult.rows) {
      await client.query(
        'INSERT INTO allocation_members (allocation_id, employee_id, created_at, updated_at) VALUES ($1, $2, $3, $4)',
        [targetAllocation.id, member.employee_id, new Date(), new Date()]
      );
    }
    
    await client.query('COMMIT');
    return targetAllocation;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error copying allocation from month:', error);
    throw error;
  } finally {
    client.release();
  }
};

const copyAllAllocationsFromPreviousMonth = async (currentMonth, currentYear) => {
  // Calculate previous month
  let prevMonth = parseInt(currentMonth, 10) - 1;
  let prevYear = parseInt(currentYear, 10);
  
  if (prevMonth === 0) {
    prevMonth = 12;
    prevYear -= 1;
  }
  
  // Format month to have leading zero if needed
  prevMonth = prevMonth < 10 ? `0${prevMonth}` : `${prevMonth}`;
  
  try {
    // Get all projects
    const projects = await getProjects();
    const results = [];
    
    // For each project, copy allocation from previous month if exists
    for (const project of projects) {
      try {
        const result = await copyAllocationFromMonth(
          project.id,
          prevMonth,
          prevYear.toString(),
          currentMonth,
          currentYear
        );
        
        if (result) {
          results.push({
            projectId: project.id,
            projectName: project.name,
            allocationId: result.id,
            success: true
          });
        } else {
          results.push({
            projectId: project.id,
            projectName: project.name,
            success: false
          });
        }
      } catch (error) {
        results.push({
          projectId: project.id,
          projectName: project.name,
          success: false,
          error: error.message
        });
      }
    }
    
    return results;
  } catch (error) {
    console.error('Error copying all allocations from previous month:', error);
    throw error;
  }
};

// ===== FORMS AND SUBMISSIONS FUNCTIONS =====
const getForms = async () => {
  try {
    const result = await query('SELECT * FROM score_forms ORDER BY created_at DESC');
    return result.rows;
  } catch (error) {
    console.error('Error fetching forms:', error);
    throw error;
  }
};

const getFormById = async (id) => {
  try {
    // Get form data
    const formResult = await query('SELECT * FROM score_forms WHERE id = $1', [id]);
    if (formResult.rows.length === 0) return null;
    
    const form = formResult.rows[0];
    
    // Get form questions
    const questionsResult = await query(`
      SELECT 
        fq.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', qo.id,
              'value', qo.option_text,
              'label', qo.option_text
            ) ORDER BY qo.order_number
          ) FILTER (WHERE qo.id IS NOT NULL),
          '[]'::json
        ) as options
      FROM form_questions fq
      LEFT JOIN question_options qo ON fq.id = qo.question_id
      WHERE fq.form_id = $1
      GROUP BY fq.id, fq.order_number
      ORDER BY fq.order_number
    `, [id]);
    
    // Format questions for frontend compatibility
    const questions = questionsResult.rows.map(q => ({
      id: q.id,
      type: q.question_type,
      title: q.question_text,
      question: q.question_text,
      description: q.description || null,
      required: q.is_required || false,
      placeholder: q.placeholder || null,
      options: q.options || [],
      min_value: q.min_value || null,
      max_value: q.max_value || null,
      max_score: q.max_score || null,
      score_weight: q.score_weight || null,
      category_id: q.category_id || null,
      scale: q.min_value && q.max_value ? {
        min: q.min_value,
        max: q.max_value,
        min_label: q.min_label || null,
        max_label: q.max_label || null
      } : null
    }));
    
    return {
      ...form,
      questions: questions
    };
  } catch (error) {
    console.error('Error fetching form by id:', error);
    throw error;
  }
};

const addForm = async (formData) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    const formId = uuidv4();
    const newForm = {
      id: formId,
      title: formData.title,
      description: formData.description,
      frequency: formData.frequency || 'once',
      audience: formData.audience || 'all',
      status: formData.status || 'draft',
      form_type: formData.form_type || 'feedback',
      allocation_month: formData.allocation_month || null,
      created_by: formData.created_by || null,
      published_at: formData.status === 'published' ? new Date() : null,
      start_date: formData.start_date || null,
      from_person_id: formData.from_person_id || null,
      from_person_name: formData.from_person_name || null,
      from_person_email: formData.from_person_email || null,
      to_person_id: formData.to_person_id || null,
      to_person_name: formData.to_person_name || null,
      to_person_email: formData.to_person_email || null,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    const result = await client.query(
      'INSERT INTO score_forms (id, title, description, frequency, audience, status, form_type, allocation_month, created_by, published_at, start_date, from_person_id, from_person_name, from_person_email, to_person_id, to_person_name, to_person_email, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19) RETURNING *',
      [newForm.id, newForm.title, newForm.description, newForm.frequency, newForm.audience, newForm.status, newForm.form_type, newForm.allocation_month, newForm.created_by, newForm.published_at, newForm.start_date, newForm.from_person_id, newForm.from_person_name, newForm.from_person_email, newForm.to_person_id, newForm.to_person_name, newForm.to_person_email, newForm.created_at, newForm.updated_at]
    );
    
    const createdForm = result.rows[0];
    
    // Add questions if they exist
    if (formData.questions && Array.isArray(formData.questions)) {
      for (let i = 0; i < formData.questions.length; i++) {
        const questionData = formData.questions[i];
        const questionId = uuidv4();
        
        const newQuestion = {
          id: questionId,
          form_id: formId,
          question_text: questionData.question_text || questionData.question || questionData.title,
          question_type: questionData.question_type || questionData.type,
          is_required: questionData.is_required || questionData.required || false,
          order_number: i,
          category_id: questionData.category_id || null,
          max_score: questionData.max_score || null,
          score_weight: questionData.score_weight || null,
          created_at: new Date(),
          updated_at: new Date()
        };
        
        await client.query(
          'INSERT INTO form_questions (id, form_id, question_text, question_type, is_required, order_number, category_id, max_score, score_weight, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)',
          [newQuestion.id, newQuestion.form_id, newQuestion.question_text, newQuestion.question_type, newQuestion.is_required, newQuestion.order_number, newQuestion.category_id, newQuestion.max_score, newQuestion.score_weight, newQuestion.created_at, newQuestion.updated_at]
        );
        
        // Add options if they exist
        if (questionData.options && Array.isArray(questionData.options)) {
          for (let j = 0; j < questionData.options.length; j++) {
            const option = questionData.options[j];
            await client.query(
              'INSERT INTO question_options (id, question_id, option_text, order_number, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)',
              [uuidv4(), questionId, option.label || option, j, new Date(), new Date()]
            );
          }
        }
      }
    }
    
    await client.query('COMMIT');
    return createdForm;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding form:', error);
    throw error;
  } finally {
    client.release();
  }
};

const updateForm = async (id, formData) => {
  try {
    const result = await query(
      'UPDATE score_forms SET title = $1, description = $2, frequency = $3, audience = $4, status = $5, form_type = $6, allocation_month = $7, published_at = $8, start_date = $9, updated_at = $10 WHERE id = $11 RETURNING *',
      [formData.title, formData.description, formData.frequency || 'once', formData.audience || 'all', formData.status || 'draft', formData.form_type || 'feedback', formData.allocation_month || null, formData.status === 'published' ? new Date() : null, formData.start_date || null, new Date(), id]
    );
    
    if (result.rows.length === 0) return null;
    return result.rows[0];
  } catch (error) {
    console.error('Error updating form:', error);
    throw error;
  }
};

const deleteForm = async (id) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Get question IDs for this form
    const questionsResult = await client.query('SELECT id FROM form_questions WHERE form_id = $1', [id]);
    const questionIds = questionsResult.rows.map(row => row.id);
    
    // Delete question options
    for (const questionId of questionIds) {
      await client.query('DELETE FROM question_options WHERE question_id = $1', [questionId]);
    }
    
    // Delete submission answers
    if (questionIds.length > 0) {
      await client.query('DELETE FROM submission_answers WHERE question_id = ANY($1)', [questionIds]);
    }
    
    // Delete form questions
    await client.query('DELETE FROM form_questions WHERE form_id = $1', [id]);
    
    // Delete form submissions
    await client.query('DELETE FROM form_submissions WHERE form_id = $1', [id]);
    
    // Delete score categories
    await client.query('DELETE FROM score_categories WHERE form_id = $1', [id]);
    
    // Delete form
    const result = await client.query('DELETE FROM score_forms WHERE id = $1', [id]);
    
    await client.query('COMMIT');
    return result.rowCount > 0;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting form:', error);
    throw error;
  } finally {
    client.release();
  }
};

const getFormSubmissions = async () => {
  try {
    const result = await query('SELECT * FROM form_submissions ORDER BY submitted_at DESC');
    return result.rows;
  } catch (error) {
    console.error('Error fetching form submissions:', error);
    throw error;
  }
};

const getFormSubmissionById = async (id) => {
  try {
    // Get the main submission data
    const submissionResult = await query('SELECT * FROM form_submissions WHERE id = $1', [id]);
    const submission = submissionResult.rows[0];
    
    if (!submission) {
      return null;
    }
    
    // Get the answers for this submission
    const answersResult = await query(
      'SELECT question_id, answer_text FROM submission_answers WHERE submission_id = $1',
      [id]
    );
    
    // Convert answers array to object format
    const answers = {};
    answersResult.rows.forEach(row => {
      try {
        // Try to parse as JSON first, fall back to string
        answers[row.question_id] = JSON.parse(row.answer_text);
      } catch {
        answers[row.question_id] = row.answer_text;
      }
    });
    
    // Add answers to submission
    submission.answers = answers;
    
    return submission;
  } catch (error) {
    console.error('Error fetching form submission by id:', error);
    throw error;
  }
};

const addFormSubmission = async (submissionData) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    const submissionId = uuidv4();
    
    // Ensure status is properly set - don't default to 'pending' if status is provided
    const status = submissionData.status || 'pending';
    console.log('Setting form submission status to:', status);
    
    const newSubmission = {
      id: submissionId,
      form_id: submissionData.form_id,
      user_id: submissionData.user_id || null,
      user_email: submissionData.user_email,
      employee_id: submissionData.employee_id,
      employee_name: submissionData.employee_name,
      department_id: submissionData.department_id,
      department_name: submissionData.department_name,
      status: status, // Use the properly determined status
      submitted_at: new Date(),
      total_score: submissionData.total_score || null,
      max_possible_score: submissionData.max_possible_score || null,
      submission_month: submissionData.submission_month,
      submission_year: submissionData.submission_year,
      // New fields
      filled_by_id: submissionData.filled_by_id || null,
      filled_by_email: submissionData.filled_by_email || null,
      filled_by_name: submissionData.filled_by_name || null,
      filled_for_id: submissionData.filled_for_id || null,
      filled_for_email: submissionData.filled_for_email || null,
      filled_for_name: submissionData.filled_for_name || null,
      next_due_date: submissionData.next_due_date || null,
      is_due: submissionData.is_due || false,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    console.log('Inserting form submission with data:', JSON.stringify(newSubmission, null, 2));
    
    const result = await client.query(
      'INSERT INTO form_submissions (id, form_id, user_id, user_email, employee_id, employee_name, department_id, department_name, status, submitted_at, total_score, max_possible_score, submission_month, submission_year, filled_by_id, filled_by_email, filled_by_name, filled_for_id, filled_for_email, filled_for_name, next_due_date, is_due, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, $19, $20, $21, $22, $23, $24) RETURNING *',
      [newSubmission.id, newSubmission.form_id, newSubmission.user_id, newSubmission.user_email, newSubmission.employee_id, newSubmission.employee_name, newSubmission.department_id, newSubmission.department_name, newSubmission.status, newSubmission.submitted_at, newSubmission.total_score, newSubmission.max_possible_score, newSubmission.submission_month, newSubmission.submission_year, newSubmission.filled_by_id, newSubmission.filled_by_email, newSubmission.filled_by_name, newSubmission.filled_for_id, newSubmission.filled_for_email, newSubmission.filled_for_name, newSubmission.next_due_date, newSubmission.is_due, newSubmission.created_at, newSubmission.updated_at]
    );
    
    const createdSubmission = result.rows[0];
    console.log('Form submission created in database with status:', createdSubmission.status);
    
    // Store individual answers if provided
    if (submissionData.answers && typeof submissionData.answers === 'object') {
      for (const [questionId, answer] of Object.entries(submissionData.answers)) {
        if (answer !== null && answer !== undefined && answer !== '') {
          let storedAnswer = answer;

          // If the answer is a data URL for audio, persist bytes and replace with URL
          if (typeof answer === 'string' && answer.startsWith('data:audio/')) {
            try {
              const match = answer.match(/^data:(.*?);base64,(.*)$/);
              const mimeType = match && match[1] ? match[1] : 'audio/webm';
              const base64 = match && match[2] ? match[2] : '';
              if (base64) {
                const audioId = uuidv4();
                await client.query(
                  'INSERT INTO submission_audio (id, submission_id, question_id, mime_type, bytes, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
                  [audioId, submissionId, questionId, mimeType, Buffer.from(base64, 'base64'), new Date()]
                );
                storedAnswer = `/api/audio/${audioId}`;
              }
            } catch (e) {
              console.error('Failed to persist audio for question', questionId, e);
            }
          }

          await client.query(
            'INSERT INTO submission_answers (id, submission_id, question_id, answer_text, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)',
            [uuidv4(), submissionId, questionId, typeof storedAnswer === 'object' ? JSON.stringify(storedAnswer) : storedAnswer.toString(), new Date(), new Date()]
          );
        }
      }
    }
    
    await client.query('COMMIT');
    return createdSubmission;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding form submission:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Compatibility functions for existing code
const getFormAssignments = async () => {
  // This function can be implemented if form assignments are needed
  // For now, return empty array
  return [];
};

const getFormResponses = async () => {
  // This maps to form submissions
  return await getFormSubmissions();
};

const getFormQuestions = async (formId) => {
  try {
    const result = await query(
      'SELECT * FROM form_questions WHERE form_id = $1 ORDER BY order_number ASC',
      [formId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching form questions:', error);
    throw error;
  }
};

const getSubmissionAnswers = async (submissionId) => {
  try {
    const result = await query(
      'SELECT * FROM submission_answers WHERE submission_id = $1',
      [submissionId]
    );
    return result.rows;
  } catch (error) {
    console.error('Error fetching submission answers:', error);
    throw error;
  }
};

// Helper function to add a question to a form
const addFormQuestion = async (formId, questionData) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    const questionId = uuidv4();
    const newQuestion = {
      id: questionId,
      form_id: formId,
      question_text: questionData.question || questionData.title,
      question_type: questionData.type,
      is_required: questionData.required || false,
      order_number: questionData.order_number || questionData.sort_order || 0,
      category_id: questionData.category_id || null,
      max_score: questionData.max_score || null,
      score_weight: questionData.score_weight || null,
      created_at: new Date(),
      updated_at: new Date()
    };
    
    const questionResult = await client.query(
      'INSERT INTO form_questions (id, form_id, question_text, question_type, is_required, order_number, category_id, max_score, score_weight, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11) RETURNING *',
      [newQuestion.id, newQuestion.form_id, newQuestion.question_text, newQuestion.question_type, newQuestion.is_required, newQuestion.order_number, newQuestion.category_id, newQuestion.max_score, newQuestion.score_weight, newQuestion.created_at, newQuestion.updated_at]
    );
    
    // Add options if they exist
    if (questionData.options && Array.isArray(questionData.options)) {
      for (let i = 0; i < questionData.options.length; i++) {
        const option = questionData.options[i];
        await client.query(
          'INSERT INTO question_options (id, question_id, option_text, order_number, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [uuidv4(), questionId, option.label || option, i, new Date(), new Date()]
        );
      }
    }
    
    await client.query('COMMIT');
    return questionResult.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error adding form question:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Helper function to update a question
const updateFormQuestion = async (questionId, formId, questionData) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Update question
    const result = await client.query(
      'UPDATE form_questions SET question_text = $1, question_type = $2, is_required = $3, order_number = $4, updated_at = $5 WHERE id = $6 AND form_id = $7 RETURNING *',
      [questionData.question, questionData.type, questionData.required, questionData.order_number || 0, new Date(), questionId, formId]
    );
    
    if (result.rows.length === 0) {
      await client.query('ROLLBACK');
      return null;
    }
    
    // Update options if provided
    if (questionData.options && Array.isArray(questionData.options)) {
      // Delete existing options
      await client.query('DELETE FROM question_options WHERE question_id = $1', [questionId]);
      
      // Add new options
      for (let i = 0; i < questionData.options.length; i++) {
        const option = questionData.options[i];
        await client.query(
          'INSERT INTO question_options (id, question_id, option_text, order_number, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [uuidv4(), questionId, option.label || option, i, new Date(), new Date()]
        );
      }
    }
    
    await client.query('COMMIT');
    return result.rows[0];
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error updating form question:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Helper function to delete a question
const deleteFormQuestion = async (questionId, formId) => {
  const client = await getClient();
  
  try {
    await client.query('BEGIN');
    
    // Delete question options first
    await client.query('DELETE FROM question_options WHERE question_id = $1', [questionId]);
    
    // Delete question
    const result = await client.query(
      'DELETE FROM form_questions WHERE id = $1 AND form_id = $2 RETURNING *',
      [questionId, formId]
    );
    
    await client.query('COMMIT');
    return result.rows.length > 0;
  } catch (error) {
    await client.query('ROLLBACK');
    console.error('Error deleting form question:', error);
    throw error;
  } finally {
    client.release();
  }
};

// Submission Insights
const getSubmissionInsightBySubmissionId = async (submissionId) => {
  const client = await getClient();
  const result = await client.query(
    'SELECT * FROM submission_insights WHERE submission_id = $1 LIMIT 1',
    [submissionId]
  );
  return result.rows[0] || null;
};

const createSubmissionInsight = async ({ submission_id, insight_text }) => {
  const client = await getClient();
  const result = await client.query(
    'INSERT INTO submission_insights (submission_id, insight_text) VALUES ($1, $2) RETURNING *',
    [submission_id, insight_text]
  );
  return result.rows[0];
};

module.exports = {
  // Department functions
  getDepartments,
  getDepartmentById,
  addDepartment,
  updateDepartment,
  deleteDepartment,
  getDepartmentMembers,
  getDepartmentTeamLeads,
  getDepartmentTeamLead,
  addDepartmentTeamLead,
  removeDepartmentTeamLead,
  removeDepartmentTeamLeads,
  isEmployeeTeamLead,
  getDepartmentsForTeamLead,
  addDepartmentMember,
  removeDepartmentMember,
  
  // Employee functions
  getEmployees,
  getEmployeeById,
  addEmployee,
  updateEmployee,
  deleteEmployee,
  
  // Project functions
  getProjects,
  getProjectById,
  addProject,
  updateProject,
  deleteProject,
  getProjectMembers,
  getProjectManager,
  addProjectMember,
  removeProjectMember,
  getProjectManagers,
  
  // Project allocation functions
  getProjectAllocations,
  getProjectAllocationById,
  getProjectAllocationsByProject,
  getProjectAllocation,
  addProjectAllocation,
  updateProjectAllocation,
  deleteProjectAllocation,
  getAllocationMembers,
  addAllocationMember,
  removeAllocationMember,
  copyAllocationFromMonth,
  copyAllAllocationsFromPreviousMonth,
  
  // Forms and submissions functions
  getForms,
  getFormById,
  addForm,
  updateForm,
  deleteForm,
  addFormQuestion,
  updateFormQuestion,
  deleteFormQuestion,
  getFormSubmissions,
  getFormSubmissionById,
  addFormSubmission,
  getFormAssignments,
  getFormResponses,
  getFormQuestions,
  getSubmissionAnswers,
  getSubmissionInsightBySubmissionId,
  createSubmissionInsight,
  
  // Database utilities
  query,
  getClient
}; 