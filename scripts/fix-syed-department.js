const { query } = require('../lib/postgres');

async function fixSyedDepartment() {
  try {
    console.log('Starting department fix for Syed Mustafa...');
    
    // First, let's find the AI department
    const aiDeptResult = await query('SELECT id, name FROM departments WHERE name ILIKE $1', ['%AI%']);
    if (aiDeptResult.rows.length === 0) {
      console.log('AI department not found. Available departments:');
      const allDepts = await query('SELECT id, name FROM departments ORDER BY name');
      allDepts.rows.forEach(dept => console.log(`- ${dept.name} (${dept.id})`));
      return;
    }
    
    const aiDept = aiDeptResult.rows[0];
    console.log('Found AI department:', aiDept);
    
    // Find Syed's current record
    const syedResult = await query('SELECT id, name, email, department_id FROM employees WHERE email = $1', ['syed@tericsoft.com']);
    if (syedResult.rows.length === 0) {
      console.log('Syed Mustafa not found in employees table');
      return;
    }
    
    const syed = syedResult.rows[0];
    console.log('Current Syed record:', syed);
    
    // Update Syed's department to AI
    const updateResult = await query(
      'UPDATE employees SET department_id = $1, updated_at = NOW() WHERE id = $2 RETURNING *',
      [aiDept.id, syed.id]
    );
    
    console.log('Updated Syed record:', updateResult.rows[0]);
    
    // Verify the update
    const verifyResult = await query(`
      SELECT e.id, e.name, e.email, e.department_id, d.name as department_name 
      FROM employees e 
      LEFT JOIN departments d ON e.department_id = d.id 
      WHERE e.email = $1
    `, ['syed@tericsoft.com']);
    
    console.log('Verification - Syed now belongs to:', verifyResult.rows[0]);
    
    console.log('✅ Department fix completed successfully!');
    
  } catch (error) {
    console.error('❌ Error fixing department:', error);
  } finally {
    process.exit(0);
  }
}

// Run the fix
fixSyedDepartment();


