import React from 'react';
import { Flame, CupSoda, UtensilsCrossed, Drumstick, Sparkles, Package } from 'lucide-react';
import type { MenuItem } from '../../types/schema';

function getVisualStyle(item: MenuItem) {
  const name = item.name.toLowerCase();
  if (item.categoryId === 'cat_minum' || name.includes('es ') || name.includes('teh') || name.includes('jeruk')) {
    return {
      bg: name.includes('jeruk')
        ? 'from-amber-100 via-orange-50 to-emerald-50'
        : 'from-emerald-100 via-teal-50 to-amber-50',
      iconColor: name.includes('jeruk') ? 'text-orange-600' : 'text-brand-primary',
      ring: name.includes('jeruk') ? 'bg-orange-200/40' : 'bg-emerald-200/40',
      label: 'Fresh Cold Drink',
      Icon: CupSoda,
    };
  }
  if (name.includes('box') || name.includes('keluarga')) {
    return {
      bg: 'from-red-100 via-amber-50 to-emerald-100',
      iconColor: 'text-brand-accent',
      ring: 'bg-red-200/45',
      label: 'Sharing Box',
      Icon: Package,
    };
  }
  if (item.itemType === 'COMBO' || item.categoryId === 'cat_paket') {
    return {
      bg: 'from-emerald-100 via-white to-red-50',
      iconColor: 'text-brand-primary',
      ring: 'bg-brand-primary/15',
      label: 'Meal Package',
      Icon: UtensilsCrossed,
    };
  }
  if (name.includes('sambal')) {
    return {
      bg: 'from-red-100 via-orange-50 to-white',
      iconColor: 'text-brand-accent',
      ring: 'bg-red-200/50',
      label: 'Signature Sambal',
      Icon: Flame,
    };
  }
  if (name.includes('kulit')) {
    return {
      bg: 'from-amber-100 via-yellow-50 to-orange-50',
      iconColor: 'text-amber-700',
      ring: 'bg-amber-200/50',
      label: 'Crispy Side',
      Icon: Sparkles,
    };
  }
  if (name.includes('nasi')) {
    return {
      bg: 'from-stone-100 via-white to-emerald-50',
      iconColor: 'text-emerald-700',
      ring: 'bg-emerald-100/80',
      label: 'Warm Side',
      Icon: UtensilsCrossed,
    };
  }
  return {
    bg: 'from-amber-100 via-orange-50 to-red-50',
    iconColor: 'text-brand-accent',
    ring: 'bg-amber-200/50',
    label: 'Crispy Fried Chicken',
    Icon: Drumstick,
  };
}

export const MenuVisual: React.FC<{
  item: MenuItem;
  aspect?: 'card' | 'hero' | 'thumb';
  soldOut?: boolean;
  className?: string;
}> = ({ item, aspect = 'card', soldOut = false, className = '' }) => {
  const { bg, iconColor, ring, Icon } = getVisualStyle(item);

  const dims =
    aspect === 'hero'
      ? 'h-48 sm:h-56 w-full'
      : aspect === 'thumb'
        ? 'h-16 w-16 rounded-xl shrink-0'
        : 'h-32 sm:h-36 w-full';

  const iconSize =
    aspect === 'hero'
      ? 'h-16 w-16 sm:h-20 sm:w-20'
      : aspect === 'thumb'
        ? 'h-7 w-7'
        : 'h-11 w-11 sm:h-12 sm:w-12';

  const circleSize =
    aspect === 'hero'
      ? 'h-32 w-32 sm:h-36 sm:w-36'
      : aspect === 'thumb'
        ? 'h-12 w-12'
        : 'h-20 w-20 sm:h-24 sm:w-24';

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-gradient-to-br ${bg} ${dims} ${
        soldOut ? 'grayscale opacity-75' : ''
      } ${className}`}
    >
      {/* Subtle geometric accent circles for editorial food-app feel */}
      <div className={`absolute -right-5 -top-5 h-20 w-20 rounded-full bg-white/45`} />
      <div className={`absolute -bottom-6 -left-6 h-20 w-20 rounded-full bg-white/35`} />
      <div
        className={`relative flex items-center justify-center rounded-full ${ring} ${circleSize} shadow-inner transition-transform duration-300 group-hover:scale-110`}
      >
        <Icon className={`${iconSize} ${iconColor} drop-shadow-sm`} strokeWidth={1.7} />
      </div>

      {/* Subtle corner brand stripe on larger visuals */}
      {aspect !== 'thumb' && (
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-gradient-to-r from-white via-brand-primary to-brand-accent opacity-70" />
      )}
    </div>
  );
};
