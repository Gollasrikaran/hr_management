import { forwardRef } from 'react';
import { cn } from '../lib/utils';

const Label = forwardRef(({ className, required, children, ...props }, ref) => {
  return (
    <label
      ref={ref}
      className={cn(
        "block text-sm font-semibold text-secondary-700 mb-2 leading-relaxed",
        className
      )}
      {...props}
    >
      {children}
      {required && <span className="text-error-500 ml-1">*</span>}
    </label>
  );
});

Label.displayName = 'Label';

export { Label };