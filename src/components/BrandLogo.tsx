import React from 'react';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg';
  showClassLabel?: boolean;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showClassLabel = true,
}) => {
  const heightClass = size === 'sm' ? 'h-6' : size === 'lg' ? 'h-12' : 'h-8';
  const labelClass =
    size === 'sm'
      ? 'text-[11px] tracking-[0.18em]'
      : size === 'lg'
      ? 'text-sm tracking-[0.26em]'
      : 'text-xs tracking-[0.22em]';

  return (
    <div className="inline-flex items-center gap-2 select-none">
      <img
        src="./soil-logo.jpg"
        alt="SOIL"
        draggable={false}
        className={`${heightClass} w-auto object-contain mix-blend-multiply pointer-events-none`}
      />
      {showClassLabel && (
        <span
          className={`${labelClass} font-semibold uppercase text-[#6e6258] border-l border-[#e6e3d8] pl-2.5 leading-none`}
        >
          Class
        </span>
      )}
    </div>
  );
};
