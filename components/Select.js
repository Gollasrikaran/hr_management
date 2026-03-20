import { forwardRef } from 'react';
import { cn } from '../lib/utils';

const Select = forwardRef(({ className, children, error, ...props }, ref) => {
  return (
    <div className="relative">
      <select
        className={cn(
          "flex h-12 w-full rounded-xl border bg-white/50 backdrop-blur-sm px-4 py-3 text-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:cursor-not-allowed disabled:opacity-50 hover:bg-white/70 focus:bg-white appearance-none cursor-pointer",
          error 
            ? "border-error-300 focus-visible:ring-error-500 hover:border-error-400" 
            : "border-secondary-200 focus-visible:ring-primary-500 focus-visible:border-primary-500 hover:border-secondary-300",
          className
        )}
        ref={ref}
        {...props}
      >
        {children}
      </select>
      {/* Custom dropdown arrow */}
      <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none">
        <svg className="h-5 w-5 text-secondary-400" fill="currentColor" viewBox="0 0 20 20">
          <path fillRule="evenodd" d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z" clipRule="evenodd" />
        </svg>
      </div>
      {error && (
        <div className="absolute inset-y-0 right-8 pr-3 flex items-center pointer-events-none">
          <svg className="h-5 w-5 text-error-500" fill="currentColor" viewBox="0 0 20 20">
            <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7 4a1 1 0 11-2 0 1 1 0 012 0zm-1-9a1 1 0 00-1 1v4a1 1 0 102 0V6a1 1 0 00-1-1z" clipRule="evenodd" />
          </svg>
        </div>
      )}
    </div>
  );
});

Select.displayName = 'Select';

export { Select };