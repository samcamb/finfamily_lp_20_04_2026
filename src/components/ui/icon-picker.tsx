import { cn } from '@/lib/utils';
import {
  ShoppingCart, Utensils, Car, Home, Heart, Briefcase, Gamepad2,
  GraduationCap, Plane, Smartphone, Zap, Droplets, Stethoscope,
  Gift, Music, Dumbbell, Baby, Dog, Scissors, Bus, Tag, TrendingUp,
  TrendingDown, DollarSign, Banknote, PiggyBank, Coffee, Pizza,
  Shirt, Tv, Wifi, Fuel, Wrench, BookOpen, Pill, Umbrella,
  type LucideIcon
} from 'lucide-react';

export const ICON_MAP: Record<string, LucideIcon> = {
  'shopping-cart': ShoppingCart,
  'utensils': Utensils,
  'car': Car,
  'home': Home,
  'heart': Heart,
  'briefcase': Briefcase,
  'gamepad-2': Gamepad2,
  'graduation-cap': GraduationCap,
  'plane': Plane,
  'smartphone': Smartphone,
  'zap': Zap,
  'droplets': Droplets,
  'stethoscope': Stethoscope,
  'gift': Gift,
  'music': Music,
  'dumbbell': Dumbbell,
  'baby': Baby,
  'dog': Dog,
  'scissors': Scissors,
  'bus': Bus,
  'tag': Tag,
  'trending-up': TrendingUp,
  'trending-down': TrendingDown,
  'dollar-sign': DollarSign,
  'banknote': Banknote,
  'piggy-bank': PiggyBank,
  'coffee': Coffee,
  'pizza': Pizza,
  'shirt': Shirt,
  'tv': Tv,
  'wifi': Wifi,
  'fuel': Fuel,
  'wrench': Wrench,
  'book-open': BookOpen,
  'pill': Pill,
  'umbrella': Umbrella,
};

export function renderCategoryIcon(iconName: string | null | undefined, className?: string) {
  const Icon = ICON_MAP[iconName || 'tag'] || Tag;
  return <Icon className={className || 'h-4 w-4'} />;
}

interface IconPickerProps {
  value: string;
  onChange: (icon: string) => void;
}

export function IconPicker({ value, onChange }: IconPickerProps) {
  return (
    <div className="grid grid-cols-8 gap-1.5 max-h-48 overflow-y-auto p-1">
      {Object.entries(ICON_MAP).map(([name, Icon]) => (
        <button
          key={name}
          type="button"
          onClick={() => onChange(name)}
          className={cn(
            'flex items-center justify-center h-9 w-9 rounded-md border transition-colors',
            value === name
              ? 'bg-primary text-primary-foreground border-primary'
              : 'bg-background hover:bg-muted border-border'
          )}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}
