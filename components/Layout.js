import { useState, useEffect } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/router';
import { 
  FiMenu, FiX, FiHome, FiUsers, FiFolderPlus, 
  FiBriefcase, FiCalendar, FiBarChart2, FiFileText,
  FiUser, FiLogOut
} from 'react-icons/fi';
import { isAuthenticated, logout, getUser, isAdmin, isTeamLead, isProjectManager, isCoFounder } from '../lib/auth';

export default function Layout({ children }) {
  const router = useRouter();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [user, setUser] = useState(null);

  // Helper function to check if a path is active
  const isActivePath = (path) => {
    if (path === '/') {
      return router.pathname === path;
    }
    
    // Handle dynamic URLs with query parameters
    if (path.includes('?')) {
      const [basePath] = path.split('?');
      return router.pathname.startsWith(basePath) && router.asPath.includes(path);
    }
    
    return router.pathname.startsWith(path);
  };

  // Helper function to get active class
  const getActiveClass = (path) => {
    const baseClass = "flex items-center px-4 py-3 text-sm font-medium rounded-xl transition-all duration-200 group relative overflow-hidden";
    return isActivePath(path) 
      ? `${baseClass} bg-white/20 text-white shadow-lg backdrop-blur-sm border border-white/30` 
      : `${baseClass} hover:bg-white/10 text-white/90 hover:text-white hover:backdrop-blur-sm hover:border-white/20 border border-transparent`;
  };

  useEffect(() => {
    setUser(getUser());
  }, []);

  const handleLogout = () => {
    logout();
    router.push('/login');
  };

  const toggleMobileMenu = () => {
    setIsMobileMenuOpen(!isMobileMenuOpen);
  };

  const closeMobileMenu = () => {
    setIsMobileMenuOpen(false);
  };

  // Permission checks
  const canViewEmployees = user && (isAdmin() || isCoFounder() || isProjectManager());
  const canViewDepartments = user && isAdmin(); // Only admin can view departments
  const canViewProjects = user && (isAdmin() || isCoFounder());
  const canViewForms = user && (isAdmin() || isCoFounder() || isTeamLead() || isProjectManager() || user.isEmployee);
  const canViewAnalytics = false; // Hidden from all portals
  const canViewReports = false; // Hidden from all portals
  const canViewAdminView = user && (isAdmin() || isCoFounder());
  const canViewTeamView = user && isTeamLead();
  const canViewMyScore = user && (isTeamLead() || isProjectManager() || user.isEmployee);

  // Dynamic URLs based on user role
  const getProjectsUrl = () => {
    if (user && user.isEmployee) return '/projects?my=true';
    return '/projects';
  };

  const getFormsUrl = () => {
    if (user && user.isEmployee) return '/forms?my=true';
    return '/forms';
  };

  const getReportsUrl = () => {
    if (user && user.isEmployee) return '/reports?my=true';
    return '/reports';
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 via-white to-blue-50 flex flex-col">
      {/* Enhanced Header with Gradient */}
      <nav className="page-header relative overflow-hidden">
        {/* Background gradient overlay */}
        <div className="absolute inset-0 bg-gradient-to-r from-primary-600 via-primary-700 to-primary-800"></div>
        <div className="absolute inset-0 opacity-20">
          <div className="absolute inset-0" style={{
            backgroundImage: 'radial-gradient(circle at 1px 1px, rgba(255,255,255,0.15) 1px, transparent 0)',
            backgroundSize: '20px 20px'
          }}></div>
        </div>
        
        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-20">
            <div className="flex items-center flex-1">
              <div className="flex-shrink-0 flex items-center mr-8">
                <div className="flex items-center space-x-3 cursor-default group">
                  <div className="relative">
                    <div className="absolute inset-0 bg-white/20 rounded-2xl blur group-hover:blur-sm transition-all duration-300"></div>
                    <Image
                      src="/tericsoft_logo.jpeg"
                      alt="TericSoft Logo"
                      width={56}
                      height={56}
                      className="relative rounded-2xl border-2 border-white/30 shadow-lg"
                      priority
                    />
                  </div>
                  <div className="flex flex-col">
                    <span className="text-xl font-bold text-white tracking-tight">TericSoft</span>
                  </div>
                </div>
              </div>
            </div>
            
            {/* Desktop Navigation */}
            <div className="hidden md:flex md:items-center md:space-x-2">
              <Link href="/">
                <a className={getActiveClass('/')}>
                  <FiHome className="mr-3 h-4 w-4" />
                  <span>Dashboard</span>
                </a>
              </Link>
              
              {canViewEmployees && (
                <Link href="/employees">
                  <a className={getActiveClass('/employees')}>
                    <FiUsers className="mr-3 h-4 w-4" />
                    <span>Employees</span>
                  </a>
                </Link>
              )}
              
              {canViewDepartments && (
                <Link href="/departments">
                  <a className={getActiveClass('/departments')}>
                    <FiFolderPlus className="mr-3 h-4 w-4" />
                    <span>Departments</span>
                  </a>
                </Link>
              )}
              
              {canViewProjects && (
                <Link href={getProjectsUrl()}>
                  <a className={getActiveClass(getProjectsUrl())}>
                    <FiBriefcase className="mr-3 h-4 w-4" />
                    <span>Projects</span>
                  </a>
                </Link>
              )}
              
              {canViewForms && (
                <Link href={getFormsUrl()}>
                  <a className={getActiveClass(getFormsUrl())}>
                    <FiCalendar className="mr-3 h-4 w-4" />
                    <span>Forms</span>
                  </a>
                </Link>
              )}
              
              {canViewMyScore && (
                <Link href="/my-score">
                  <a className={getActiveClass('/my-score')}>
                    <FiBarChart2 className="mr-3 h-4 w-4" />
                    <span>My Score</span>
                  </a>
                </Link>
              )}
              {canViewAdminView && (
                <Link href="/reports/view">
                  <a className={getActiveClass('/reports/view')}>
                    <FiFileText className="mr-3 h-4 w-4" />
                    <span>View</span>
                  </a>
                </Link>
              )}
              
              {canViewTeamView && (
                <Link href="/reports/team-view">
                  <a className={getActiveClass('/reports/team-view')}>
                    <FiFileText className="mr-3 h-4 w-4" />
                    <span>Team View</span>
                  </a>
                </Link>
              )}
              
              {canViewAnalytics && (
                <Link href="/analytics">
                  <a className={getActiveClass('/analytics')}>
                    <FiBarChart2 className="mr-3 h-4 w-4" />
                    <span>Analytics</span>
                  </a>
                </Link>
              )}
              
              {canViewReports && (
                <Link href={getReportsUrl()}>
                  <a className={getActiveClass(getReportsUrl())}>
                    <FiFileText className="mr-3 h-4 w-4" />
                    <span>Reports</span>
                  </a>
                </Link>
              )}
              
              {/* User Menu */}
              <div className="ml-6 flex items-center space-x-3">
                <Link href="/profile">
                  <a className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 transition-all duration-200 border border-white/20 backdrop-blur-sm">
                    <FiUser className="h-4 w-4 text-white" />
                    <span className="text-white text-sm font-medium">Profile</span>
                  </a>
                </Link>
                <button
                  onClick={handleLogout}
                  className="flex items-center space-x-2 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 transition-all duration-200 border border-white/20 backdrop-blur-sm"
                >
                  <FiLogOut className="h-4 w-4 text-white" />
                  <span className="text-white text-sm font-medium">Logout</span>
                </button>
              </div>
            </div>

            {/* Mobile menu button */}
            <div className="md:hidden flex items-center">
              <button
                onClick={toggleMobileMenu}
                className="inline-flex items-center justify-center p-3 rounded-xl text-white hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-inset focus:ring-white/50 transition-all duration-200 border border-white/20 backdrop-blur-sm"
              >
                {isMobileMenuOpen ? (
                  <FiX className="block h-6 w-6" aria-hidden="true" />
                ) : (
                  <FiMenu className="block h-6 w-6" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Enhanced Mobile menu */}
        <div className={`${isMobileMenuOpen ? 'block animate-slide-down' : 'hidden'} md:hidden absolute inset-x-0 top-full z-50`}>
          <div className="bg-primary-800/95 backdrop-blur-md border-t border-white/10 shadow-xl">
            {/* Mobile header with logo */}
            <div className="px-6 py-4 border-b border-white/10">
              <div className="flex items-center space-x-3">
                <Image
                  src="/tericsoft_logo.jpeg"
                  alt="TericSoft Logo"
                  width={48}
                  height={48}
                  className="rounded-xl border border-white/20"
                />
                <div>
                  <span className="text-lg font-bold text-white">TericSoft</span>
                </div>
              </div>
            </div>
            
            <div className="px-4 pt-2 pb-3 space-y-1">
              <Link href="/">
                <a onClick={closeMobileMenu} className={getActiveClass('/')}>
                  <FiHome className="mr-3 h-4 w-4" />
                  <span>Dashboard</span>
                </a>
              </Link>
              
              {canViewEmployees && (
                <Link href="/employees">
                  <a onClick={closeMobileMenu} className={getActiveClass('/employees')}>
                    <FiUsers className="mr-3 h-4 w-4" />
                    <span>Employees</span>
                  </a>
                </Link>
              )}
              
              {canViewDepartments && (
                <Link href="/departments">
                  <a onClick={closeMobileMenu} className={getActiveClass('/departments')}>
                    <FiFolderPlus className="mr-3 h-4 w-4" />
                    <span>Departments</span>
                  </a>
                </Link>
              )}
              
              {canViewProjects && (
                <Link href={getProjectsUrl()}>
                  <a onClick={closeMobileMenu} className={getActiveClass(getProjectsUrl())}>
                    <FiBriefcase className="mr-3 h-4 w-4" />
                    <span>Projects</span>
                  </a>
                </Link>
              )}
              
              {canViewForms && (
                <Link href={getFormsUrl()}>
                  <a onClick={closeMobileMenu} className={getActiveClass(getFormsUrl())}>
                    <FiCalendar className="mr-3 h-4 w-4" />
                    <span>Forms</span>
                  </a>
                </Link>
              )}
              
              {canViewMyScore && (
                <Link href="/my-score">
                  <a onClick={closeMobileMenu} className={getActiveClass('/my-score')}>
                    <FiBarChart2 className="mr-3 h-4 w-4" />
                    <span>My Score</span>
                  </a>
                </Link>
              )}
              {canViewAdminView && (
                <Link href="/reports/view">
                  <a onClick={closeMobileMenu} className={getActiveClass('/reports/view')}>
                    <FiFileText className="mr-3 h-4 w-4" />
                    <span>View</span>
                  </a>
                </Link>
              )}
              
              {canViewTeamView && (
                <Link href="/reports/team-view">
                  <a onClick={closeMobileMenu} className={getActiveClass('/reports/team-view')}>
                    <FiFileText className="mr-3 h-4 w-4" />
                    <span>Team View</span>
                  </a>
                </Link>
              )}
              
              {canViewAnalytics && (
                <Link href="/analytics">
                  <a onClick={closeMobileMenu} className={getActiveClass('/analytics')}>
                    <FiBarChart2 className="mr-3 h-4 w-4" />
                    <span>Analytics</span>
                  </a>
                </Link>
              )}
              
              {canViewReports && (
                <Link href={getReportsUrl()}>
                  <a onClick={closeMobileMenu} className={getActiveClass(getReportsUrl())}>
                    <FiFileText className="mr-3 h-4 w-4" />
                    <span>Reports</span>
                  </a>
                </Link>
              )}
            </div>

            {/* Mobile User Section */}
            {user && (
              <div className="pt-4 pb-3 border-t border-white/10">
                <div className="flex items-center px-5">
                  <div className="flex-shrink-0">
                    <div className="h-10 w-10 rounded-full bg-white/20 flex items-center justify-center">
                      <FiUser className="h-5 w-5 text-white" />
                    </div>
                  </div>
                  <div className="ml-3">
                    <div className="text-base font-medium text-white">{user.email}</div>
                    <div className="text-sm text-primary-200 capitalize">{user.role?.replace('_', ' ')}</div>
                  </div>
                </div>
                <div className="mt-3 px-2 space-y-1">
                  <Link href="/profile">
                    <a onClick={closeMobileMenu} className="flex items-center px-3 py-2 text-base font-medium text-white hover:bg-white/10 rounded-xl transition-all duration-200">
                      <FiUser className="mr-3 h-4 w-4" />
                      <span>Profile</span>
                    </a>
                  </Link>
                  <button
                    onClick={handleLogout}
                    className="w-full text-left flex items-center px-3 py-2 text-base font-medium text-white hover:bg-white/10 rounded-xl transition-all duration-200"
                  >
                    <FiLogOut className="mr-3 h-4 w-4" />
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </nav>

      {/* Enhanced Main content */}
      <main className="flex-1 relative pt-8">
        <div className="w-full max-w-7xl mx-auto py-8 px-4 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Enhanced Footer */}
      <footer className="bg-white/60 backdrop-blur-sm border-t border-gray-200/60 py-6 mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row justify-between items-center">
            <p className="text-center text-secondary-600 text-sm mb-2 sm:mb-0">
              &copy; {new Date().getFullYear()} TericSoft HR Management. All rights reserved.
            </p>
            <div className="flex items-center space-x-4 text-xs text-secondary-500">
              <span>Version 2.0</span>
              <span>•</span>
              <span>Built with ❤️</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
