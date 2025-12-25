import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PeriodFilter } from '@/hooks/useTransactions';
import { Category } from '@/hooks/useCategories';
import { Member } from '@/hooks/useMembers';

interface TransactionFiltersProps {
  period: PeriodFilter;
  onPeriodChange: (period: PeriodFilter) => void;
  memberId: string;
  onMemberChange: (memberId: string) => void;
  categoryId: string;
  onCategoryChange: (categoryId: string) => void;
  members: Member[];
  categories: Category[];
}

export function TransactionFilters({
  period,
  onPeriodChange,
  memberId,
  onMemberChange,
  categoryId,
  onCategoryChange,
  members,
  categories,
}: TransactionFiltersProps) {
  return (
    <div className="flex flex-wrap gap-3">
      <Select value={period} onValueChange={(v) => onPeriodChange(v as PeriodFilter)}>
        <SelectTrigger className="w-[180px]">
          <SelectValue placeholder="Período" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="this-month">Este Mês</SelectItem>
          <SelectItem value="last-month">Mês Passado</SelectItem>
          <SelectItem value="year">Este Ano</SelectItem>
          <SelectItem value="next-month">Próximo Mês</SelectItem>
          <SelectItem value="next-3-months">Próximos 3 Meses</SelectItem>
          <SelectItem value="next-year">Próximo Ano</SelectItem>
          <SelectItem value="all">Todas</SelectItem>
        </SelectContent>
      </Select>

      <Select value={memberId} onValueChange={onMemberChange}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Membro" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todos</SelectItem>
          {members.map((member) => (
            <SelectItem key={member.id} value={member.id}>
              {member.first_name || 'Sem nome'}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>

      <Select value={categoryId} onValueChange={onCategoryChange}>
        <SelectTrigger className="w-[160px]">
          <SelectValue placeholder="Categoria" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">Todas</SelectItem>
          {categories.map((cat) => (
            <SelectItem key={cat.id} value={cat.id}>
              {cat.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}
