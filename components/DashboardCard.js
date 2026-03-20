import Link from 'next/link';
import { Card } from './Card';

export function DashboardCard({ 
  title, 
  value, 
  change, 
  icon, 
  description, 
  link, 
  trend = 'neutral',
  variant = 'default'
}) {
  const trendColors = {
    up: 'text-success-600',
    down: 'text-error-600',
    neutral: 'text-secondary-500'
  };

  const cardVariants = {
    default: 'hover:scale-105',
    gradient: 'hover:scale-105 bg-gradient-to-br from-primary-500 to-primary-700 text-white',
    success: 'hover:scale-105 bg-gradient-to-br from-success-500 to-success-700 text-white',
    warning: 'hover:scale-105 bg-gradient-to-br from-warning-500 to-warning-700 text-white',
    info: 'hover:scale-105 bg-gradient-to-br from-blue-500 to-blue-700 text-white'
  };

  const CardContent = (
    <Card className={`transition-all duration-300 group cursor-pointer ${cardVariants[variant]} ${link ? 'hover:shadow-2xl hover:shadow-primary-500/20' : ''}`}>
      <Card.Content className="p-6">
        <div className="flex items-center justify-between">
          <div className="flex-1">
            <div className="flex items-center justify-between mb-2">
              <p className={`text-sm font-medium ${variant === 'default' ? 'text-secondary-600' : 'text-white/80'}`}>
                {title}
              </p>
              {icon && (
                <div className={`p-3 rounded-xl ${
                  variant === 'default' 
                    ? 'bg-primary-100 text-primary-600 group-hover:bg-primary-200' 
                    : 'bg-white/20 text-white group-hover:bg-white/30'
                } transition-all duration-200`}>
                  {icon}
                </div>
              )}
            </div>
            
            <div className="flex items-baseline space-x-2">
              <p className={`text-3xl font-bold ${
                variant === 'default' ? 'text-secondary-900' : 'text-white'
              }`}>
                {value}
              </p>
              {change && (
                <span className={`text-sm font-medium ${trendColors[trend]} flex items-center`}>
                  {trend === 'up' && (
                    <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M5.293 7.707a1 1 0 010-1.414l4-4a1 1 0 011.414 0l4 4a1 1 0 01-1.414 1.414L11 5.414V17a1 1 0 11-2 0V5.414L6.707 7.707a1 1 0 01-1.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                  {trend === 'down' && (
                    <svg className="w-4 h-4 mr-1" fill="currentColor" viewBox="0 0 20 20">
                      <path fillRule="evenodd" d="M14.707 12.293a1 1 0 010 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 111.414-1.414L9 14.586V3a1 1 0 012 0v11.586l2.293-2.293a1 1 0 011.414 0z" clipRule="evenodd" />
                    </svg>
                  )}
                  {change}
                </span>
              )}
            </div>
            
            {description && (
              <p className={`text-sm mt-2 ${
                variant === 'default' ? 'text-secondary-500' : 'text-white/70'
              }`}>
                {description}
              </p>
            )}
          </div>
        </div>
        
        {link && (
          <div className="mt-4 pt-4 border-t border-secondary-100">
            <div className={`text-sm font-medium ${
              variant === 'default' ? 'text-primary-600' : 'text-white'
            } group-hover:translate-x-1 transition-transform duration-200 flex items-center`}>
              View details
              <svg className="w-4 h-4 ml-2" fill="currentColor" viewBox="0 0 20 20">
                <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
              </svg>
            </div>
          </div>
        )}
      </Card.Content>
    </Card>
  );

  if (link) {
    return (
      <Link href={link}>
        <a className="block">
          {CardContent}
        </a>
      </Link>
    );
  }

  return CardContent;
}