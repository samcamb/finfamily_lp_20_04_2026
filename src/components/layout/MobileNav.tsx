import { LayoutDashboard, Receipt, Settings, Plus, Target, TrendingUp, CreditCard } from 'lucide-react';
import { NavLink, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

interface MobileNavProps {
  onAddClick?: () => void;
}

const navItems = [
  { title: 'Home', url: '/dashboard', icon: LayoutDashboard },
  { title: 'Faturas', url: '/invoices', icon: CreditCard },
  { title: 'Metas', url: '/goals', icon: Target },
  { title: 'Config', url: '/settings/members', icon: Settings },
];

export function MobileNav({ onAddClick }: MobileNavProps) {
  const location = useLocation();

  const isActive = (path: string) => {
    if (path === '/settings/members') {
      return location.pathname.startsWith('/settings');
    }
    return location.pathname === path;
  };

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 md:hidden bg-card border-t border-border safe-bottom">
      <nav className="flex items-center justify-around h-16 px-2">
        {navItems.map((item, index) => (
          <div key={item.title} className="contents">
            {index === 1 && onAddClick && (
              <Button
                size="icon"
                className="h-12 w-12 rounded-full shadow-lg -mt-6"
                onClick={onAddClick}
              >
                <Plus className="h-6 w-6" />
              </Button>
            )}
            <NavLink
              to={item.url}
              className={cn(
                "flex flex-col items-center justify-center gap-1 px-3 py-2 rounded-lg transition-colors min-w-[60px]",
                isActive(item.url)
                  ? "text-primary"
                  : "text-muted-foreground hover:text-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              <span className="text-xs font-medium">{item.title}</span>
            </NavLink>
          </div>
        ))}
      </nav>
    </div>
  );
}
