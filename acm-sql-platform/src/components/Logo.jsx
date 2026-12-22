import React, { useState } from 'react';

const Logo = ({
  className = 'h-12 w-auto',
  imgClassName = '',
  fallbackClassName = 'rounded-lg border border-purple-200 bg-purple-50 text-indigo-950',
  textClassName = 'text-xs',
  alt = 'MBU ACM SQL Hub logo',
}) => {
  const [hasError, setHasError] = useState(false);

  if (hasError) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`inline-flex aspect-square items-center justify-center font-extrabold tracking-tight leading-none select-none ${fallbackClassName} ${textClassName} ${className}`}
      >
        MBU
      </div>
    );
  }

  return (
    <img
      src="/logo.png"
      alt={alt}
      onError={() => setHasError(true)}
      className={`block object-contain ${imgClassName} ${className}`}
    />
  );
};

export default Logo;
