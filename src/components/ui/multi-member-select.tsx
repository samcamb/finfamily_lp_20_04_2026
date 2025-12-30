import { useState, useRef, useEffect } from 'react';
import { Check, ChevronsUpDown, X, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Checkbox } from '@/components/ui/checkbox';
import { cn } from '@/lib/utils';
import { Member } from '@/hooks/useMembers';

interface MultiMemberSelectProps {
  members: Member[];
  selectedIds: string[];
  onChange: (ids: string[]) => void;
  placeholder?: string;
  className?: string;
}

export function MultiMemberSelect({
  members,
  selectedIds,
  onChange,
  placeholder = 'Selecione membros',
  className,
}: MultiMemberSelectProps) {
  const [open, setOpen] = useState(false);

  const handleToggle = (memberId: string) => {
    if (selectedIds.includes(memberId)) {
      onChange(selectedIds.filter((id) => id !== memberId));
    } else {
      onChange([...selectedIds, memberId]);
    }
  };

  const handleSelectAll = () => {
    if (selectedIds.length === members.length) {
      onChange([]);
    } else {
      onChange(members.map((m) => m.id));
    }
  };

  const handleClear = (e: React.MouseEvent) => {
    e.stopPropagation();
    onChange([]);
  };

  const selectedMembers = members.filter((m) => selectedIds.includes(m.id));
  const isAllSelected = selectedIds.length === members.length;
  const hasSelection = selectedIds.length > 0;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className={cn('justify-between min-w-[200px]', className)}
        >
          <div className="flex items-center gap-2 flex-1 overflow-hidden">
            <Users className="h-4 w-4 shrink-0 text-muted-foreground" />
            {hasSelection ? (
              <div className="flex items-center gap-1 flex-1 overflow-hidden">
                {isAllSelected ? (
                  <span className="text-sm">Todos os membros</span>
                ) : selectedMembers.length <= 2 ? (
                  selectedMembers.map((m) => (
                    <Badge key={m.id} variant="secondary" className="text-xs px-1.5 py-0">
                      {m.first_name?.split(' ')[0] || '?'}
                    </Badge>
                  ))
                ) : (
                  <span className="text-sm">{selectedIds.length} membros</span>
                )}
              </div>
            ) : (
              <span className="text-sm text-muted-foreground">{placeholder}</span>
            )}
          </div>
          <div className="flex items-center gap-1">
            {hasSelection && (
              <X
                className="h-4 w-4 text-muted-foreground hover:text-foreground cursor-pointer"
                onClick={handleClear}
              />
            )}
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </div>
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[250px] p-0" align="start">
        <div className="p-2 border-b">
          <button
            onClick={handleSelectAll}
            className="flex items-center gap-2 w-full p-2 rounded-md hover:bg-muted text-sm"
          >
            <Checkbox
              checked={isAllSelected}
              className="pointer-events-none"
            />
            <span className="font-medium">
              {isAllSelected ? 'Desmarcar todos' : 'Selecionar todos'}
            </span>
          </button>
        </div>
        <div className="max-h-[300px] overflow-auto p-2 space-y-1">
          {members.map((member) => {
            const isSelected = selectedIds.includes(member.id);
            return (
              <button
                key={member.id}
                onClick={() => handleToggle(member.id)}
                className={cn(
                  'flex items-center gap-2 w-full p-2 rounded-md text-sm transition-colors',
                  isSelected ? 'bg-primary/10' : 'hover:bg-muted'
                )}
              >
                <Checkbox checked={isSelected} className="pointer-events-none" />
                <Avatar className="h-6 w-6">
                  <AvatarImage src={member.avatar_url || undefined} />
                  <AvatarFallback className="text-xs">
                    {member.first_name?.charAt(0) || '?'}
                  </AvatarFallback>
                </Avatar>
                <span className="flex-1 text-left truncate">
                  {member.first_name || 'Sem nome'}
                </span>
              </button>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
