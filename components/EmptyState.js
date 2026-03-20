import { FiInfo } from 'react-icons/fi';
import { Button } from './Button';

export function EmptyState({ 
  title = "No data available",
  description = "Get started by creating a new entry",
  icon = <FiInfo className="h-10 w-10" />,
  action,
  actionText = "Create New"
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center p-8 border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
      <div className="text-gray-400 mb-4">
        {icon}
      </div>
      <h3 className="text-lg font-medium text-gray-900 mb-1">{title}</h3>
      <p className="text-gray-500 mb-4 max-w-md">{description}</p>
      {action && (
        <Button onClick={action} className="animate-pulse-slow">
          {actionText}
        </Button>
      )}
    </div>
  );
}