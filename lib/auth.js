import Cookies from 'js-cookie';

// Define admin credentials
const ADMIN_EMAIL = 'admin@tericsoft.com';
const ADMIN_PASSWORD = 'admin123';

// Auto-authenticate user without login screen (keeping this for backward compatibility)
export const autoLogin = () => {
  const user = { id: "user-auto", email: "user@example.com", role: "user" };
  Cookies.set('user', JSON.stringify(user), { expires: 1 }); // 1 day
  return true;
};

export const login = async (email, password, employeeData = null) => {
  console.log('Login attempt:', { email, password });
  
  // Check if credentials match admin credentials
  if (email === ADMIN_EMAIL && password === ADMIN_PASSWORD) {
    console.log('Admin login successful');
    const admin = { id: "admin-1", email: ADMIN_EMAIL, role: "admin", name: "Administrator" };
    Cookies.set('user', JSON.stringify(admin), { expires: 1 }); // 1 day
    return true;
  } else if (password === 'otp-verified') {
    console.log('OTP-verified login attempt');
    
    let user;
    
    if (employeeData) {
      // Use provided employee data
      user = {
        id: employeeData.id,
        email: employeeData.email,
        name: employeeData.name,
        role: employeeData.job_role || 'employee',
        designation: employeeData.designation,
        department_id: employeeData.department_id,
        phone_number: employeeData.phone_number,
        isEmployee: true
      };
    } else {
      // Fallback for backward compatibility
      user = { 
        id: "user-" + Math.random().toString(36).substr(2, 9), 
        email, 
        role: "employee",
        isEmployee: true
      };
    }
    
    console.log('Setting user cookie:', user);
    Cookies.set('user', JSON.stringify(user), { expires: 1 }); // 1 day
    return true;
  }
  
  console.log('Login failed');
  return false;
};

export const logout = () => {
  console.log('Logging out user');
  Cookies.remove('user');
};

export const getUser = () => {
  const userCookie = Cookies.get('user');
  if (!userCookie) {
    console.log('No user cookie found');
    return null;
  }
  try {
    const user = JSON.parse(userCookie);
    console.log('Retrieved user:', user);
    return user;
  } catch (error) {
    console.error('Error parsing user cookie:', error);
    return null;
  }
};

export const isAuthenticated = () => {
  const user = getUser();
  console.log('Checking authentication:', !!user);
  return !!user;
};

export const isAdmin = () => {
  const user = getUser();
  return user && user.role === 'admin';
};

export const isTeamLead = () => {
  const user = getUser();
  return user && user.role === 'team_lead';
};

export const isProjectManager = () => {
  const user = getUser();
  return user && user.role === 'project_manager';
};

export const isCoFounder = () => {
  const user = getUser();
  return user && user.role === 'co_founder';
};

export const isEmployee = () => {
  const user = getUser();
  return user && user.isEmployee === true;
};

// Simplified client-side permission checks (without database access)
export const canViewEmployee = (employeeId) => {
  const user = getUser();
  if (!user) return false;
  
  // Admin can view all employees
  if (user.role === 'admin') return true;
  
  // Users can view their own profile
  if (user.id === employeeId) return true;
  
  // For other cases, we'll need server-side verification
  return false;
};

export const canViewDepartment = (departmentId) => {
  const user = getUser();
  if (!user) return false;
  
  // Admin can view all departments
  if (user.role === 'admin') return true;
  
  // For other cases, we'll need server-side verification
  return false;
};

export const canViewProject = (projectId) => {
  const user = getUser();
  if (!user) return false;
  
  // Admin can view all projects
  if (user.role === 'admin') return true;
  
  // For other cases, we'll need server-side verification
  return false;
};

export const canViewReport = (reportUserId) => {
  const user = getUser();
  if (!user) return false;
  
  // Admin can view all reports
  if (user.role === 'admin') return true;
  
  // Users can view their own reports
  if (user.id === reportUserId) return true;
  
  // For other cases, we'll need server-side verification
  return false;
};

// Higher-order function to wrap getServerSideProps with authentication
export const withAuth = (gssp) => {
  return async (context) => {
    // This runs on the server, so we can safely import data functions
    const { isAuthenticated, getUser } = require('./auth');
    
    // Check authentication
    if (!isAuthenticated()) {
      return {
        redirect: {
          destination: '/login',
          permanent: false,
        },
      };
    }
    
    // Call the original getServerSideProps
    return await gssp(context);
  };
};
