import { useState } from 'react';
import { ChevronLeft, ChevronRight, Calendar } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';

const MONTHS = [
  { short: 'JAN', full: 'Janeiro' },
  { short: 'FEV', full: 'Fevereiro' },
  { short: 'MAR', full: 'Março' },
  { short: 'ABR', full: 'Abril' },
  { short: 'MAI', full: 'Maio' },
  { short: 'JUN', full: 'Junho' },
  { short: 'JUL', full: 'Julho' },
  { short: 'AGO', full: 'Agosto' },
  { short: 'SET', full: 'Setembro' },
  { short: 'OUT', full: 'Outubro' },
  { short: 'NOV', full: 'Novembro' },
  { short: 'DEZ', full: 'Dezembro' },
];

interface MonthPickerProps {
  value: { month: number; year: number };
  onChange: (value: { month: number; year: number }) => void;
  className?: string;
}

export function MonthPicker({ value, onChange, className }: MonthPickerProps) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(value.year);

  const handleMonthSelect = (monthIndex: number) => {
    onChange({ month: monthIndex, year: viewYear });
    setOpen(false);
  };

  const handleCurrentMonth = () => {
    const now = new Date();
    onChange({ month: now.getMonth(), year: now.getFullYear() });
    setViewYear(now.getFullYear());
    setOpen(false);
  };

  const isSelected = (monthIndex: number) => 
    value.month === monthIndex && value.year === viewYear;

  const isCurrentMonth = (monthIndex: number) => {
    const now = new Date();
    return now.getMonth() === monthIndex && now.getFullYear() === viewYear;
  };

  const goPrev = () => {
    const m = value.month - 1;
    if (m < 0) {
      onChange({ month: 11, year: value.year - 1 });
      setViewYear(value.year - 1);
    } else {
      onChange({ month: m, year: value.year });
    }
  };

  const goNext = () => {
    const m = value.month + 1;
    if (m > 11) {
      onChange({ month: 0, year: value.year + 1 });
      setViewYear(value.year + 1);
    } else {
      onChange({ month: m, year: value.year });
    }
  };

  return (
    <div className={cn("flex items-center gap-1", className)}>
      <Button variant="outline" size="icon" onClick={goPrev} className="h-9 w-9 shrink-0" aria-label="Mês anterior">
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            variant="outline"
            className="flex-1 min-w-[140px] justify-center text-center font-normal"
          >
            <Calendar className="mr-2 h-4 w-4" />
            {MONTHS[value.month].full} {value.year}
          </Button>
        </PopoverTrigger>
      <PopoverContent className="w-[280px] p-0" align="center">
        <div className="p-3 space-y-3">
          {/* Year Navigation */}
          <div className="flex items-center justify-between">
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewYear(viewYear - 1)}
              className="h-8 w-8"
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <span className="font-semibold text-lg">{viewYear}</span>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setViewYear(viewYear + 1)}
              className="h-8 w-8"
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>

          {/* Month Grid */}
          <div className="grid grid-cols-4 gap-2">
            {MONTHS.map((month, index) => (
              <Button
                key={month.short}
                variant={isSelected(index) ? 'default' : 'ghost'}
                size="sm"
                className={cn(
                  "h-10 text-xs font-medium",
                  isCurrentMonth(index) && !isSelected(index) && "border border-primary text-primary",
                  isSelected(index) && "bg-primary text-primary-foreground"
                )}
                onClick={() => handleMonthSelect(index)}
              >
                {month.short}
              </Button>
            ))}
          </div>

          {/* Current Month Button */}
          <Button
            variant="outline"
            size="sm"
            className="w-full"
            onClick={handleCurrentMonth}
          >
            Mês Atual
          </Button>
        </div>
      </PopoverContent>
      </Popover>
      <Button variant="outline" size="icon" onClick={goNext} className="h-9 w-9 shrink-0" aria-label="Próximo mês">
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
