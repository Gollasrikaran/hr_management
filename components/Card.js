import { cn } from '../lib/utils';

export function Card({ className, variant = "default", allowDropdown = false, ...props }) {
  const variants = {
    default: "bg-white/80 backdrop-blur-sm border border-gray-200/60 shadow-lg hover:shadow-xl hover:shadow-primary-500/10",
    gradient: "bg-gradient-to-br from-white to-gray-50/50 border border-gray-200/50 shadow-lg hover:shadow-xl hover:shadow-primary-500/10",
    glass: "bg-white/10 backdrop-blur-md border border-white/20 shadow-lg",
    elevated: "bg-white shadow-xl shadow-gray-900/10 border border-gray-100"
  };

  return (
    <div
      className={cn(
        "rounded-2xl transition-all duration-300 overflow-hidden group",
        variants[variant],
        allowDropdown ? "overflow-visible" : "overflow-hidden",
        className
      )}
      {...props}
    />
  );
}

Card.Header = function CardHeader({ className, ...props }) {
  return (
    <div
      className={cn("flex flex-col space-y-2 p-6 break-words", className)}
      {...props}
    />
  );
};

Card.Title = function CardTitle({ className, ...props }) {
  return (
    <h3
      className={cn(
        "text-xl font-bold leading-none tracking-tight text-secondary-900 break-words",
        className
      )}
      {...props}
    />
  );
};

Card.Description = function CardDescription({ className, ...props }) {
  return (
    <p
      className={cn("text-sm text-secondary-600 leading-relaxed break-words", className)}
      {...props}
    />
  );
};

Card.Content = function CardContent({ className, allowDropdown = false, ...props }) {
  return (
    <div 
      className={cn(
        "p-6 pt-0 break-words", 
        allowDropdown ? "overflow-visible" : "overflow-hidden", 
        className
      )} 
      {...props} 
    />
  );
};

Card.Footer = function CardFooter({ className, ...props }) {
  return (
    <div
      className={cn("flex items-center p-6 pt-0 border-t border-gray-100 bg-gray-50/50 break-words", className)}
      {...props}
    />
  );
};