import React from 'react';
import { Flame } from 'lucide-react';
import { useEcosystem } from '../context/EcosystemContext';

export const BrandMark: React.FC<{ size?: 'sm' | 'md' | 'lg' }> = ({ size = 'md' }) => {
  const { brand } = useEcosystem();
  const dims =
    size === 'sm'
      ? 'h-8 w-8 rounded-lg'
      : size === 'lg'
        ? 'h-12 w-12 rounded-2xl'
        : 'h-10 w-10 rounded-xl';
  const iconSize = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  return (
    <div
      className={`${dims} relative flex shrink-0 items-center justify-center overflow-hidden bg-brand-primary text-white shadow-sm`}
      title={brand.config.themeConfig.brandName}
    >
      <div className="absolute bottom-0 left-0 right-0 h-[28%] bg-brand-accent" />
      <div className="relative z-10 -mt-1 flex items-center justify-center">
        <Flame className={`${iconSize} text-white drop-shadow-sm`} />
      </div>
    </div>
  );
};
