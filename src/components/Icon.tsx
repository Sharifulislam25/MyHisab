import {
  ArrowDownLeft, ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, ArrowUpRight, Baby, Banknote, Bike, BookOpen, Briefcase, Building2, Bus, Car,
  Circle, CircleEllipsis, CirclePlus, Clapperboard, Coffee, Dog, Droplets, Dumbbell, Fuel, Gamepad2, Gift, GraduationCap, HandCoins, HandHeart,
  HeartPulse, House, Landmark, Laptop, Music, Percent, PiggyBank, Pill, Pizza, Plane, Receipt, Scissors, Shirt, ShoppingBag, ShoppingCart,
  Smartphone, Sparkles, Stethoscope, Store, Tag, Train, TrendingUp, User, Users, Utensils, Wallet, Wifi, Wrench, Zap, type LucideIcon,
} from 'lucide-react';

/** Curated icon set — keeps the bundle small (no full lucide import). */
export const ICONS: Record<string, LucideIcon> = {
  Utensils, Coffee, Pizza, Bus, Car, Bike, Train, Plane, Fuel, Receipt, Zap, Droplets, Wifi, Smartphone, ShoppingBag, ShoppingCart, Shirt,
  GraduationCap, BookOpen, HeartPulse, Pill, Stethoscope, Clapperboard, Gamepad2, Music, House, Building2, User, Users, Baby, Dog, Gift,
  Briefcase, Laptop, Store, Wallet, Banknote, Landmark, PiggyBank, TrendingUp, Percent, Sparkles, Scissors, Dumbbell, Wrench, Tag,
  CirclePlus, CircleEllipsis, HandCoins, HandHeart, ArrowUpFromLine, ArrowDownToLine, ArrowLeftRight, ArrowDownLeft, ArrowUpRight,
};

export const ICON_CHOICES = Object.keys(ICONS).filter((k) => !k.startsWith('Arrow'));

export const COLOR_CHOICES = [
  '#22C55E', '#10B981', '#14B8A6', '#06B6D4', '#0EA5E9', '#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#EC4899',
  '#F43F5E', '#EF4444', '#F97316', '#F59E0B', '#EAB308', '#84CC16', '#A16207', '#6B7280',
];

export function Icon({ name, className }: { name: string; className?: string }) {
  const C = ICONS[name] ?? Circle;
  return <C className={className} />;
}

/** Round coloured icon badge used for categories / wallets. */
export function IconBadge({ name, color, size = 40, className }: { name: string; color: string; size?: number; className?: string }) {
  return (
    <span
      className={'inline-flex shrink-0 items-center justify-center rounded-full ' + (className ?? '')}
      style={{ width: size, height: size, backgroundColor: color + '26', color }}
    >
      <Icon name={name} className={size >= 40 ? 'size-5' : 'size-4'} />
    </span>
  );
}
