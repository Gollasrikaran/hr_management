import { useState } from 'react';
import { FiStar } from 'react-icons/fi';

export function StarRating({ 
  value = 0, 
  maxStars = 10, 
  onChange, 
  readonly = false, 
  size = 'md',
  showValue = true 
}) {
  const [hoverValue, setHoverValue] = useState(0);
  
  const sizeClasses = {
    sm: 'w-4 h-4',
    md: 'w-6 h-6', 
    lg: 'w-8 h-8',
    xl: 'w-10 h-10'
  };

  const handleStarClick = (starValue) => {
    if (!readonly && onChange) {
      onChange(starValue);
    }
  };

  const handleStarHover = (starValue) => {
    if (!readonly) {
      setHoverValue(starValue);
    }
  };

  const handleMouseLeave = () => {
    if (!readonly) {
      setHoverValue(0);
    }
  };

  const displayValue = hoverValue || value;

  return (
    <div className="flex items-center space-x-2">
      <div 
        className="flex space-x-1"
        onMouseLeave={handleMouseLeave}
      >
        {[...Array(maxStars)].map((_, index) => {
          const starValue = index + 1;
          const isFilled = starValue <= displayValue;
          const isHovered = starValue <= hoverValue;
          
          return (
            <button
              key={index}
              type="button"
              onClick={() => handleStarClick(starValue)}
              onMouseEnter={() => handleStarHover(starValue)}
              disabled={readonly}
              className={`
                ${sizeClasses[size]} 
                transition-all duration-200 
                ${readonly ? 'cursor-default' : 'cursor-pointer hover:scale-110'}
                ${isFilled 
                  ? 'text-yellow-400 fill-current' 
                  : 'text-gray-300 hover:text-yellow-300'
                }
                ${isHovered && !readonly ? 'text-yellow-300' : ''}
              `}
            >
              <FiStar className="w-full h-full" />
            </button>
          );
        })}
      </div>
      
      {showValue && (
        <span className="text-sm font-medium text-gray-600 ml-2">
          {value > 0 ? `${value}/${maxStars}` : `0/${maxStars}`}
        </span>
      )}
    </div>
  );
} 