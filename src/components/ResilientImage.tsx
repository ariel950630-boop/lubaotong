import React, { useState } from 'react';
import { Icon } from './Icon';

interface AvatarImgProps {
  src: string;
  alt: string;
  initials: string;
  className?: string;
}

export const AvatarImg: React.FC<AvatarImgProps> = ({ src, alt, initials, className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex items-center justify-center bg-primary-container text-on-primary-container font-semibold text-sm select-none ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};

interface ResilientImageProps {
  src: string;
  alt: string;
  fallbackIcon?: string;
  fallbackTitle?: string;
  className?: string;
}

export const ResilientImage: React.FC<ResilientImageProps> = ({
  src,
  alt,
  fallbackIcon = 'image',
  fallbackTitle,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-1.5 bg-surface-container text-primary ${className}`}
      >
        <Icon name={fallbackIcon} className="text-[28px]" aria-hidden="true" />
        {fallbackTitle && (
          <span className="text-[11px] font-medium text-on-primary-container px-2 text-center truncate max-w-full">
            {fallbackTitle}
          </span>
        )}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
};
