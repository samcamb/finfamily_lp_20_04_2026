import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Shield } from 'lucide-react';

/**
 * Renders a small "Personal Banker" badge whenever a record was
 * created/edited by a super-admin while impersonating another household.
 *
 * Pass the value of `acted_by_admin_id` from the row.
 */
export function PersonalBankerBadge({ actedByAdminId }: { actedByAdminId: string | null | undefined }) {
  if (!actedByAdminId) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Badge
          variant="outline"
          className="text-[10px] font-normal px-1.5 py-0 gap-1 bg-warning/10 text-warning border-warning/30"
        >
          <Shield className="h-2.5 w-2.5" />
          Personal Banker
        </Badge>
      </TooltipTrigger>
      <TooltipContent>Lançado pelo Personal Banker em nome da família</TooltipContent>
    </Tooltip>
  );
}
