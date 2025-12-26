import { cn } from '@/lib/utils';
import { LucideIcon } from 'lucide-react';

interface KPICardProps {
  title: string;
  value: string | number;
  icon?: LucideIcon;
  trend?: {
    value: number;
    isPositive: boolean;
  };
  variant?: 'default' | 'success' | 'destructive' | 'warning';
  className?: string;
}

const variantStyles = {
  default: 'bg-card',
  success: 'bg-success/10 border-success/20',
  destructive: 'bg-destructive/10 border-destructive/20',
  warning: 'bg-warning/10 border-warning/20',
};

const iconVariantStyles = {
  default: 'bg-primary/10 text-primary',
  success: 'bg-success/20 text-success',
  destructive: 'bg-destructive/20 text-destructive',
  warning: 'bg-warning/20 text-warning',
};

const valueVariantStyles = {
  default: 'text-foreground',
  success: 'text-success',
  destructive: 'text-destructive',
  warning: 'text-warning',
};

export function KPICard({ 
  title, 
  value, 
  icon: Icon, 
  trend, 
  variant = 'default',
  className 
}: KPICardProps) {
  return (
    <div className={cn(
      'rounded-xl border p-3 sm:p-4 md:p-6 transition-all hover:shadow-md',
      variantStyles[variant],
      className
    )}>
      <div className="flex items-start justify-between">
        <div className="space-y-0.5 sm:space-y-1 min-w-0 flex-1">
          <p className="text-[10px] sm:text-xs md:text-sm font-medium text-muted-foreground truncate">{title}</p>
          <p className={cn(
            'text-sm sm:text-lg md:text-2xl lg:text-3xl font-bold tracking-tight truncate',
            valueVariantStyles[variant]
          )}>
            {typeof value === 'number' 
              ? new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', maximumFractionDigits: 0 }).format(value)
              : value
            }
          </p>
        </div>
        {Icon && (
          <div className={cn(
            'rounded-lg p-1.5 sm:p-2 md:p-2.5 ml-2 flex-shrink-0 hidden sm:block',
            iconVariantStyles[variant]
          )}>
            <Icon className="h-4 w-4 md:h-5 md:w-5" />
          </div>
        )}
      </div>
      {trend && (
        <div className="mt-2 sm:mt-3 flex items-center gap-1 text-xs sm:text-sm">
          <span className={cn(
            'font-medium',
            trend.isPositive ? 'text-success' : 'text-destructive'
          )}>
            {trend.isPositive ? '+' : ''}{trend.value}%
          </span>
          <span className="text-muted-foreground hidden sm:inline">vs mês anterior</span>
        </div>
      )}
    </div>
  );
}
