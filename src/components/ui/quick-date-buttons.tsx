import { format, subDays } from 'date-fns';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

interface QuickDateButtonsProps {
  value: string;
  onChange: (date: string) => void;
  className?: string;
}

export function QuickDateButtons({ value, onChange, className }: QuickDateButtonsProps) {
  const today = format(new Date(), 'yyyy-MM-dd');
  const yesterday = format(subDays(new Date(), 1), 'yyyy-MM-dd');

  return (
    <div className={cn("flex gap-2", className)}>
      <Button
        type="button"
        variant={value === today ? 'default' : 'outline'}
        size="sm"
        className="flex-1"
        onClick={() => onChange(today)}
      >
        Hoje
      </Button>
      <Button
        type="button"
        variant={value === yesterday ? 'default' : 'outline'}
        size="sm"
        className="flex-1"
        onClick={() => onChange(yesterday)}
      >
        Ontem
      </Button>
    </div>
  );
}
