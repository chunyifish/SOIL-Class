import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showClassLabel?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showClassLabel = true,
}) => {
  if (!showClassLabel) {
    const iconSize =
      size === 'sm' ? 'h-6 w-6' : size === 'lg' ? 'h-14 w-14' : 'h-8 w-8';
    return (
      <div className="inline-flex items-center select-none">
        <img
          src="./soil-class-icon.svg"
          alt="SOIL Class"
          draggable={false}
          className={`${iconSize} object-contain pointer-events-none`}
        />
      </div>
    );
  }

  const heightClass = size === 'sm' ? 'h-6' : size === 'lg' ? 'h-11' : 'h-8';

  return (
    <div className="inline-flex items-center select-none">
      <img
        src="./soil-class-logo-horizontal.svg"
        alt="SOIL Class"
        draggable={false}
        className={`${heightClass} w-auto object-contain pointer-events-none`}
      />
    </div>
  );
};
