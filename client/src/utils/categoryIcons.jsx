import {
  BookOpen,
  Briefcase,
  Car,
  Coffee,
  Film,
  Gift,
  HeartPulse,
  Home,
  Laptop,
  Plane,
  ShoppingBag,
  ShoppingCart,
  Tag,
  TrendingUp,
  Utensils,
  Wallet,
  Zap,
} from 'lucide-react';

export const ICON_MAP = {
  briefcase: Briefcase,
  laptop: Laptop,
  'trending-up': TrendingUp,
  wallet: Wallet,
  home: Home,
  'shopping-cart': ShoppingCart,
  utensils: Utensils,
  car: Car,
  zap: Zap,
  'heart-pulse': HeartPulse,
  film: Film,
  'shopping-bag': ShoppingBag,
  tag: Tag,
  gift: Gift,
  book: BookOpen,
  plane: Plane,
  coffee: Coffee,
};

export const ICON_OPTIONS = Object.keys(ICON_MAP);

export const COLOR_OPTIONS = [
  '#6366f1',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#22c55e',
  '#f97316',
  '#0ea5e9',
  '#eab308',
  '#ef4444',
  '#ec4899',
  '#a855f7',
];

export function CategoryIcon({ name, size = 16 }) {
  const IconComponent = ICON_MAP[name] || Tag;
  return <IconComponent size={size} aria-hidden="true" />;
}
