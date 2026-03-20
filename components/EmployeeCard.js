import Link from 'next/link';
import { FiMail, FiPhone, FiEdit, FiTrash2, FiBriefcase } from 'react-icons/fi';
import { Card } from './Card';
import { Button } from './Button';
import { Avatar } from './Avatar';

export function EmployeeCard({ 
  employee, 
  department, 
  onEdit,
  onDelete
}) {
  return (
    <Card className="h-full transition-all duration-300 hover:shadow-md hover:border-primary-200">
      <Card.Header>
        <div className="flex justify-between">
          <div className="flex items-center">
            <Avatar 
              fallback={employee.name} 
              className="mr-3"
            />
            <div>
              <Card.Title>{employee.name}</Card.Title>
              <p className="text-sm text-gray-500">{employee.designation}</p>
            </div>
          </div>
          <div className="flex space-x-1">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onEdit(employee)}
              className="h-7 w-7 p-0"
              aria-label="Edit employee"
            >
              <FiEdit className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onDelete(employee)}
              className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
              aria-label="Delete employee"
            >
              <FiTrash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card.Header>
      
      <Card.Content>
        <div className="space-y-2">
          <div className="flex items-center text-gray-500">
            <FiMail className="mr-2 h-4 w-4 flex-shrink-0" />
            <span className="text-sm truncate">{employee.email}</span>
          </div>
          <div className="flex items-center text-gray-500">
            <FiPhone className="mr-2 h-4 w-4 flex-shrink-0" />
            <span className="text-sm">{employee.phoneNumber}</span>
          </div>
          <div className="flex items-center text-gray-500">
            <FiBriefcase className="mr-2 h-4 w-4 flex-shrink-0" />
            <span className="text-sm">{department ? department.name : 'No Department'}</span>
          </div>
        </div>
      </Card.Content>
      
      <Card.Footer>
        <Link href={`/employees/${employee.id}`}>
          <a className="text-primary-600 hover:text-primary-700 text-sm font-medium w-full text-center py-1 hover:bg-primary-50 rounded transition-colors">
            View Profile
          </a>
        </Link>
      </Card.Footer>
    </Card>
  );
}