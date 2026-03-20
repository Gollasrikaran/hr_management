// Import database functions
const db = require('./database');

// ===== DEPARTMENT FUNCTIONS =====
const getDepartments = async () => {
  try {
    return await db.getDepartments();
  } catch (error) {
    console.error('Error fetching departments:', error);
    return [];
  }
};

const getDepartmentById = async (id) => {
  try {
    return await db.getDepartmentById(id);
  } catch (error) {
    console.error('Error fetching department by id:', error);
    return null;
  }
};

const addDepartment = async (departmentData) => {
  try {
    return await db.addDepartment(departmentData);
  } catch (error) {
    console.error('Error adding department:', error);
    throw error;
  }
};

const updateDepartment = async (id, departmentData) => {
  try {
    return await db.updateDepartment(id, departmentData);
  } catch (error) {
    console.error('Error updating department:', error);
    throw error;
  }
};

const deleteDepartment = async (id) => {
  try {
    return await db.deleteDepartment(id);
  } catch (error) {
    console.error('Error deleting department:', error);
    throw error;
  }
};

const getDepartmentMembers = async (departmentId) => {
  try {
    return await db.getDepartmentMembers(departmentId);
  } catch (error) {
    console.error('Error fetching department members:', error);
    return [];
  }
};

const getDepartmentTeamLeads = async (departmentId) => {
  try {
    return await db.getDepartmentTeamLeads(departmentId);
  } catch (error) {
    console.error('Error fetching department team leads:', error);
    return [];
  }
};

const getDepartmentTeamLead = async (departmentId) => {
  try {
    return await db.getDepartmentTeamLead(departmentId);
  } catch (error) {
    console.error('Error fetching department team lead:', error);
    return null;
  }
};

const addDepartmentMember = async (departmentId, employeeId) => {
  try {
    return await db.addDepartmentMember(departmentId, employeeId);
  } catch (error) {
    console.error('Error adding department member:', error);
    throw error;
  }
};

const removeDepartmentMember = async (departmentId, employeeId) => {
  try {
    return await db.removeDepartmentMember(departmentId, employeeId);
  } catch (error) {
    console.error('Error removing department member:', error);
    throw error;
  }
};

const addDepartmentTeamLead = async (departmentId, employeeId) => {
  try {
    return await db.addDepartmentTeamLead(departmentId, employeeId);
  } catch (error) {
    console.error('Error adding department team lead:', error);
    throw error;
  }
};

const removeDepartmentTeamLead = async (departmentId, employeeId) => {
  try {
    return await db.removeDepartmentTeamLead(departmentId, employeeId);
  } catch (error) {
    console.error('Error removing department team lead:', error);
    throw error;
  }
};

const getDepartmentsForTeamLead = async (employeeId) => {
  try {
    return await db.getDepartmentsForTeamLead(employeeId);
  } catch (error) {
    console.error('Error fetching departments for team lead:', error);
    return [];
  }
};

// ===== EMPLOYEE FUNCTIONS =====
const getEmployees = async () => {
  try {
    return await db.getEmployees();
  } catch (error) {
    console.error('Error fetching employees:', error);
    return [];
  }
};

const getEmployeeById = async (id) => {
  try {
    return await db.getEmployeeById(id);
  } catch (error) {
    console.error('Error fetching employee by id:', error);
    return null;
  }
};

const addEmployee = async (employeeData) => {
  try {
    return await db.addEmployee(employeeData);
  } catch (error) {
    console.error('Error adding employee:', error);
    throw error;
  }
};

const updateEmployee = async (id, employeeData) => {
  try {
    return await db.updateEmployee(id, employeeData);
  } catch (error) {
    console.error('Error updating employee:', error);
    throw error;
  }
};

const deleteEmployee = async (id) => {
  try {
    return await db.deleteEmployee(id);
  } catch (error) {
    console.error('Error deleting employee:', error);
    throw error;
  }
};

// ===== PROJECT FUNCTIONS =====
const getProjects = async () => {
  try {
    return await db.getProjects();
  } catch (error) {
    console.error('Error fetching projects:', error);
    return [];
  }
};

const getProjectById = async (id) => {
  try {
    return await db.getProjectById(id);
  } catch (error) {
    console.error('Error fetching project by id:', error);
    return null;
  }
};

const addProject = async (projectData) => {
  try {
    return await db.addProject(projectData);
  } catch (error) {
    console.error('Error adding project:', error);
    throw error;
  }
};

const updateProject = async (id, projectData) => {
  try {
    return await db.updateProject(id, projectData);
  } catch (error) {
    console.error('Error updating project:', error);
    throw error;
  }
};

const deleteProject = async (id) => {
  try {
    return await db.deleteProject(id);
  } catch (error) {
    console.error('Error deleting project:', error);
    throw error;
  }
};

const getProjectMembers = async (projectId) => {
  try {
    return await db.getProjectMembers(projectId);
  } catch (error) {
    console.error('Error fetching project members:', error);
    return [];
  }
};

const getProjectManagers = async () => {
  try {
    return await db.getProjectManagers();
  } catch (error) {
    console.error('Error fetching project managers:', error);
    return [];
  }
};

const getProjectManager = async (projectId) => {
  try {
    return await db.getProjectManager(projectId);
  } catch (error) {
    console.error('Error fetching project manager:', error);
    return null;
  }
};

const addProjectMember = async (projectId, employeeId) => {
  try {
    return await db.addProjectMember(projectId, employeeId);
  } catch (error) {
    console.error('Error adding project member:', error);
    throw error;
  }
};

const removeProjectMember = async (projectId, employeeId) => {
  try {
    return await db.removeProjectMember(projectId, employeeId);
  } catch (error) {
    console.error('Error removing project member:', error);
    throw error;
  }
};

// ===== PROJECT ALLOCATION FUNCTIONS =====
const getProjectAllocations = async () => {
  try {
    return await db.getProjectAllocations();
  } catch (error) {
    console.error('Error fetching project allocations:', error);
    return [];
  }
};

const getProjectAllocationById = async (id) => {
  try {
    return await db.getProjectAllocationById(id);
  } catch (error) {
    console.error('Error fetching project allocation by id:', error);
    return null;
  }
};

const getProjectAllocationsByProject = async (projectId) => {
  try {
    return await db.getProjectAllocationsByProject(projectId);
  } catch (error) {
    console.error('Error fetching project allocations by project:', error);
    return [];
  }
};

const getProjectAllocation = async (projectId, month, year) => {
  try {
    return await db.getProjectAllocation(projectId, month, year);
  } catch (error) {
    console.error('Error fetching project allocation:', error);
    return null;
  }
};

const addProjectAllocation = async (allocationData) => {
  try {
    return await db.addProjectAllocation(allocationData);
  } catch (error) {
    console.error('Error adding project allocation:', error);
    throw error;
  }
};

const updateProjectAllocation = async (id, allocationData) => {
  try {
    return await db.updateProjectAllocation(id, allocationData);
  } catch (error) {
    console.error('Error updating project allocation:', error);
    throw error;
  }
};

const deleteProjectAllocation = async (id) => {
  try {
    return await db.deleteProjectAllocation(id);
  } catch (error) {
    console.error('Error deleting project allocation:', error);
    throw error;
  }
};

const getAllocationMembers = async (allocationId) => {
  try {
    return await db.getAllocationMembers(allocationId);
  } catch (error) {
    console.error('Error fetching allocation members:', error);
    return [];
  }
};

const addAllocationMember = async (allocationId, employeeId) => {
  try {
    return await db.addAllocationMember(allocationId, employeeId);
  } catch (error) {
    console.error('Error adding allocation member:', error);
    throw error;
  }
};

const removeAllocationMember = async (allocationId, employeeId) => {
  try {
    return await db.removeAllocationMember(allocationId, employeeId);
  } catch (error) {
    console.error('Error removing allocation member:', error);
    throw error;
  }
};

// ===== FORM FUNCTIONS =====
const getForms = async () => {
  try {
    return await db.getForms();
  } catch (error) {
    console.error('Error fetching forms:', error);
    return [];
  }
};

const getFormById = async (id) => {
  try {
    return await db.getFormById(id);
  } catch (error) {
    console.error('Error fetching form by id:', error);
    return null;
  }
};

const addForm = async (formData) => {
  try {
    return await db.addForm(formData);
  } catch (error) {
    console.error('Error adding form:', error);
    throw error;
  }
};

const updateForm = async (id, formData) => {
  try {
    return await db.updateForm(id, formData);
  } catch (error) {
    console.error('Error updating form:', error);
    throw error;
  }
};

const deleteForm = async (id) => {
  try {
    return await db.deleteForm(id);
  } catch (error) {
    console.error('Error deleting form:', error);
    throw error;
  }
};

const getFormSubmissions = async () => {
  try {
    return await db.getFormSubmissions();
  } catch (error) {
    console.error('Error fetching form submissions:', error);
    return [];
  }
};

const getFormSubmissionById = async (id) => {
  try {
    return await db.getFormSubmissionById(id);
  } catch (error) {
    console.error('Error fetching form submission by id:', error);
    return null;
  }
};

const addFormSubmission = async (submissionData) => {
  try {
    return await db.addFormSubmission(submissionData);
  } catch (error) {
    console.error('Error adding form submission:', error);
    throw error;
  }
};

const getFormAssignments = async () => {
  try {
    return await db.getFormAssignments();
  } catch (error) {
    console.error('Error fetching form assignments:', error);
    return [];
  }
};

const getFormResponses = async () => {
  try {
    return await db.getFormResponses();
  } catch (error) {
    console.error('Error fetching form responses:', error);
    return [];
  }
};

const addFormQuestion = async (formId, questionData) => {
  try {
    return await db.addFormQuestion(formId, questionData);
  } catch (error) {
    console.error('Error adding form question:', error);
    throw error;
  }
};

const updateFormQuestion = async (questionId, formId, questionData) => {
  try {
    return await db.updateFormQuestion(questionId, formId, questionData);
  } catch (error) {
    console.error('Error updating form question:', error);
    throw error;
  }
};

const deleteFormQuestion = async (questionId, formId) => {
  try {
    return await db.deleteFormQuestion(questionId, formId);
  } catch (error) {
    console.error('Error deleting form question:', error);
    throw error;
  }
};

// Submission Insights
const getSubmissionInsightBySubmissionId = async (submissionId) => {
  const db = require('./database');
  return await db.getSubmissionInsightBySubmissionId(submissionId);
};

const createSubmissionInsight = async ({ submission_id, insight_text }) => {
  const db = require('./database');
  return await db.createSubmissionInsight({ submission_id, insight_text });
};

const getFormQuestions = async (formId) => {
  const db = require('./database');
  return await db.getFormQuestions(formId);
};

const getSubmissionAnswers = async (submissionId) => {
  const db = require('./database');
  return await db.getSubmissionAnswers(submissionId);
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
  addDepartmentMember,
  removeDepartmentMember,
  addDepartmentTeamLead,
  removeDepartmentTeamLead,
  getDepartmentsForTeamLead,
  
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
  getProjectManagers,
  getProjectManager,
  addProjectMember,
  removeProjectMember,
  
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
  
  // Form functions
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
  createSubmissionInsight
};
