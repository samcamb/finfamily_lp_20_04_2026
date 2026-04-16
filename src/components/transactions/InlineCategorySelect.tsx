import { useState } from 'react';
import { Category } from '@/hooks/useCategories';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { renderCategoryIcon } from '@/components/ui/icon-picker';
import { cn } from '@/lib/utils';

interface InlineCategorySelectProps {
  current: { id: string; name: string; icon: string; type: 'income' | 'expense' } | null | undefined;
  categories: Category[];
  onChange: (newCategoryId: string) => void;
  /** Restrict selection to a single type (e.g. always 'expense' for invoices). */
  restrictType?: 'income' | 'expense';
}

export function InlineCategorySelect({ current, categories, onChange, restrictType }: InlineCategorySelectProps) {
  const [open, setOpen] = useState(false);
  const list = restrictType ? categories.filter((c) => c.type === restrictType) : categories;
  const incomes = list.filter((c) => c.type === 'income');
  const expenses = list.filter((c) => c.type === 'expense');

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          onClick={(e) => e.stopPropagation()}
          className="text-left"
        >
          {current ? (
            <Badge
              variant={current.type === 'income' ? 'default' : 'secondary'}
              className={cn('gap-1 cursor-pointer hover:opacity-80')}
            >
              {renderCategoryIcon(current.icon, 'h-3 w-3')}
              {current.name}
            </Badge>
          ) : (
            <Badge variant="outline" className="cursor-pointer hover:opacity-80">
              Sem categoria
            </Badge>
          )}
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-64 p-0" align="start" onClick={(e) => e.stopPropagation()}>
        <Command>
          <CommandInput placeholder="Buscar categoria..." />
          <CommandList>
            <CommandEmpty>Nenhuma categoria.</CommandEmpty>
            {incomes.length > 0 && (
              <CommandGroup heading="Receitas">
                {incomes.map((cat) => (
                  <CommandItem
                    key={cat.id}
                    value={cat.name}
                    onSelect={() => { onChange(cat.id); setOpen(false); }}
                  >
                    {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5 mr-2')}
                    {cat.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
            {expenses.length > 0 && (
              <CommandGroup heading="Despesas">
                {expenses.map((cat) => (
                  <CommandItem
                    key={cat.id}
                    value={cat.name}
                    onSelect={() => { onChange(cat.id); setOpen(false); }}
                  >
                    {renderCategoryIcon(cat.icon, 'h-3.5 w-3.5 mr-2')}
                    {cat.name}
                  </CommandItem>
                ))}
              </CommandGroup>
            )}
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
