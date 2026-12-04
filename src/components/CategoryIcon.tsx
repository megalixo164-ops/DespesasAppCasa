import React from 'react';
import {
  Building2,
  Droplets,
  Flame,
  Home,
  Plane,
  Repeat,
  ShoppingCart,
  Sparkles,
  Tag,
  Wifi,
  Zap,
} from 'lucide-react';
import { CategoryId } from '../types/finance';
import { getCategoryMeta } from '../utils/categories';

interface CategoryIconProps {
  category: CategoryId;
  className?: string;
}

export const CategoryIcon: React.FC<CategoryIconProps> = ({ category, className = 'w-5 h-5' }) => {
  const meta = getCategoryMeta(category);
  switch (meta.iconName) {
    case 'Home':
      return <Home className={className} />;
    case 'Zap':
      return <Zap className={className} />;
    case 'Droplets':
      return <Droplets className={className} />;
    case 'Wifi':
      return <Wifi className={className} />;
    case 'ShoppingCart':
      return <ShoppingCart className={className} />;
    case 'Flame':
      return <Flame className={className} />;
    case 'Building2':
      return <Building2 className={className} />;
    case 'Tag':
    default:
      return <Tag className={className} />;
  }
};

interface WorkspaceIconProps {
  icon: string;
  className?: string;
}

export const WorkspaceIcon: React.FC<WorkspaceIconProps> = ({ icon, className = 'w-4 h-4' }) => {
  switch (icon) {
    case 'plane':
      return <Plane className={className} />;
    case 'repeat':
      return <Repeat className={className} />;
    case 'building':
      return <Building2 className={className} />;
    case 'sparkles':
      return <Sparkles className={className} />;
    case 'home':
    default:
      return <Home className={className} />;
  }
};
