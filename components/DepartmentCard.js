
import Link from 'next/link';
import { FiUsers, FiUser, FiEdit, FiTrash2 } from 'react-icons/fi';
import { Card } from './Card';
import { Button } from './Button';
import { Avatar } from './Avatar';

export function DepartmentCard({ 
  department, 
  memberCount, 
  teamLeads,
  onEdit,
  onDelete
}) {
  return (
    <Card className="h-full transition-all duration-300 hover:shadow-md hover:border-primary-200">
      <Card.Header>
        <div className="flex justify-between">
          <Card.Title className="truncate">{department.name}</Card.Title>
          <div className="flex space-x-1">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onEdit(department)}
              className="h-7 w-7 p-0"
              aria-label="Edit department"
            >
              <FiEdit className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onDelete(department)}
              className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
              aria-label="Delete department"
            >
              <FiTrash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card.Header>
      
      <Card.Content>
        <div className="flex items-center mt-2 text-gray-500">
          <FiUsers className="mr-2 h-4 w-4" />
          <span className="text-sm">{memberCount} member{memberCount !== 1 ? 's' : ''}</span>
        </div>
        
        {teamLeads && teamLeads.length > 0 ? (
          <div className="mt-4">
            <p className="text-xs text-gray-500 mb-2">
              Team Lead{teamLeads.length > 1 ? 's' : ''}:
            </p>
            <div className="space-y-2">
              {teamLeads.slice(0, 2).map(lead => (
                <div key={lead.id} className="flex items-center">
                  <Avatar 
                    fallback={lead.name} 
                    size="sm" 
                    className="mr-2"
                  />
                  <div>
                    <p className="text-sm font-medium">{lead.name}</p>
                    <p className="text-xs text-gray-500">{lead.designation}</p>
                  </div>
                </div>
              ))}
              {teamLeads.length > 2 && (
                <p className="text-xs text-gray-500">
                  +{teamLeads.length - 2} more team lead{teamLeads.length - 2 > 1 ? 's' : ''}
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-center text-gray-400">
            <FiUser className="mr-2 h-4 w-4" />
            <span className="text-sm">No team lead assigned</span>
          </div>
        )}
      </Card.Content>
      
      <Card.Footer>
        <Link href={`/departments/${department.id}`}>
          <a className="text-primary-600 hover:text-primary-700 text-sm font-medium w-full text-center py-1 hover:bg-primary-50 rounded transition-colors">
            View Department
          </a>
        </Link>
      </Card.Footer>
    </Card>
  );
}
