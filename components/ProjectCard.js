
import Link from 'next/link';
import { FiCalendar, FiUsers, FiEdit, FiTrash2, FiUser } from 'react-icons/fi';
import { Card } from './Card';
import { Button } from './Button';
import { Avatar } from './Avatar';
import { getMonthsArray } from '../lib/utils';

export function ProjectCard({ 
  project, 
  memberCount, 
  projectManager,
  onEdit,
  onDelete
}) {
  const months = getMonthsArray();
  const monthName = months.find(m => m.value === project.startMonth)?.label || '';
  
  return (
    <Card className="h-full transition-all duration-300 hover:shadow-md hover:border-primary-200">
      <Card.Header>
        <div className="flex justify-between">
          <Card.Title className="truncate">{project.name}</Card.Title>
          <div className="flex space-x-1">
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onEdit(project)}
              className="h-7 w-7 p-0"
              aria-label="Edit project"
            >
              <FiEdit className="h-4 w-4" />
            </Button>
            <Button 
              variant="ghost" 
              size="sm" 
              onClick={() => onDelete(project)}
              className="h-7 w-7 p-0 text-red-500 hover:text-red-700 hover:bg-red-50"
              aria-label="Delete project"
            >
              <FiTrash2 className="h-4 w-4" />
            </Button>
          </div>
        </div>
      </Card.Header>
      
      <Card.Content>
        <div className="flex items-center mt-2 text-gray-500">
          <FiCalendar className="mr-2 h-4 w-4" />
          <span className="text-sm">{monthName} {project.startYear}</span>
        </div>
        
        <div className="flex items-center mt-2 text-gray-500">
          <FiUsers className="mr-2 h-4 w-4" />
          <span className="text-sm">{memberCount} member{memberCount !== 1 ? 's' : ''}</span>
        </div>
        
        {projectManager ? (
          <div className="mt-4">
            <p className="text-xs text-gray-500 mb-2">Project Manager:</p>
            <div className="flex items-center">
              <Avatar 
                fallback={projectManager.name} 
                size="sm" 
                className="mr-2"
              />
              <div>
                <p className="text-sm font-medium">{projectManager.name}</p>
                <p className="text-xs text-gray-500">{projectManager.designation}</p>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-4 flex items-center text-gray-400">
            <FiUser className="mr-2 h-4 w-4" />
            <span className="text-sm">No project manager assigned</span>
          </div>
        )}
      </Card.Content>
      
      <Card.Footer>
        <Link href={`/projects/${project.id}`}>
          <a className="text-primary-600 hover:text-primary-700 text-sm font-medium w-full text-center py-1 hover:bg-primary-50 rounded transition-colors">
            View Project
          </a>
        </Link>
      </Card.Footer>
    </Card>
  );
}
