import { forwardRef } from 'react';

const Textarea = forwardRef(({ className = '', ...props }, ref) => {
  return (
    <textarea
      ref={ref}
      className={`
        w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm 
        placeholder-gray-400 focus:outline-none focus:ring-1 focus:ring-primary-500 
        focus:border-primary-500 transition-colors resize-vertical min-h-[80px]
        ${className}
      `}
      {...props}
    />
  );
});

Textarea.displayName = 'Textarea';

export { Textarea }; 