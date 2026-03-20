import Image from 'next/image';
import { cn } from '../lib/utils';

export function Avatar({ fallback, className, ...props }) {
  // Get up to 2 lowercase initials
  const getInitials = (name) => {
    if (!name) return "?";
    return name
      .split(" ")
      .map(word => word.charAt(0))
      .join("")
      .substring(0, 2)
      .toUpperCase();
  };
  const initials = getInitials(fallback);
  return (
    <div
      className={`w-14 h-14 rounded-2xl bg-primary-700 text-white text-lg font-semibold flex items-center justify-center select-none ${className || ''}`}
      {...props}
    >
      {initials}
    </div>
  );
}