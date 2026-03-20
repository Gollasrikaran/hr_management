import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatDate(date) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
}

export function getRandomColor() {
  const colors = [
    'bg-red-100 text-red-800',
    'bg-yellow-100 text-yellow-800',
    'bg-green-100 text-green-800',
    'bg-blue-100 text-blue-800',
    'bg-indigo-100 text-indigo-800',
    'bg-purple-100 text-purple-800',
    'bg-pink-100 text-pink-800'
  ];
  
  return colors[Math.floor(Math.random() * colors.length)];
}

export function getMonthsArray() {
  return [
    { value: '01', label: 'January' },
    { value: '02', label: 'February' },
    { value: '03', label: 'March' },
    { value: '04', label: 'April' },
    { value: '05', label: 'May' },
    { value: '06', label: 'June' },
    { value: '07', label: 'July' },
    { value: '08', label: 'August' },
    { value: '09', label: 'September' },
    { value: '10', label: 'October' },
    { value: '11', label: 'November' },
    { value: '12', label: 'December' }
  ];
}

export function getYearsArray(startYear = 2020, endYear = new Date().getFullYear() + 5) {
  const years = [];
  for (let year = startYear; year <= endYear; year++) {
    years.push({ value: year.toString(), label: year.toString() });
  }
  return years;
}

export function getJobRoles() {
  return [
    { value: 'employee', label: 'Employee' },
    { value: 'team_lead', label: 'Team Lead' },
    { value: 'project_manager', label: 'Project Manager (PM)' },
    { value: 'co_founder', label: 'Co-Founder' }
  ];
}

// Utility function to safely serialize dates for Next.js JSON serialization
export const safeSerializeDate = (date) => {
  if (date instanceof Date) {
    return date.toISOString();
  }
  if (date === undefined) {
    return null;
  }
  return date;
};

// Utility function to serialize an object with date fields
export const serializeObject = (obj, dateFields = []) => {
  if (!obj) return obj;
  
  const serialized = { ...obj };
  dateFields.forEach(field => {
    if (field in serialized) {
      serialized[field] = safeSerializeDate(serialized[field]);
    }
  });
  
  return serialized;
};

// Utility function to serialize arrays of objects with date fields
export const serializeArray = (array, dateFields = []) => {
  if (!Array.isArray(array)) return array;
  
  return array.map(item => serializeObject(item, dateFields));
};

// Common date fields for different entity types
export const COMMON_DATE_FIELDS = {
  employee: ['created_at', 'updated_at', 'joining_date'],
  department: ['created_at', 'updated_at'],
  project: ['created_at', 'updated_at', 'start_date', 'end_date', 'due_date'],
  form: ['created_at', 'updated_at', 'published_at', 'due_date', 'start_date', 'end_date'],
  submission: ['created_at', 'updated_at', 'submitted_at', 'next_due_date']
};
