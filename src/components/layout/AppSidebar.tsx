import { LayoutDashboard, Receipt, Settings, LogOut, Target, PieChart, Gauge, CreditCard, Plane, ChevronDown } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
  useSidebar,
} from "@/components/ui/sidebar";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { AvatarWithStatus } from "@/components/ui/avatar-with-status";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useHousehold } from "@/hooks/useHousehold";
import { useCreditCards } from "@/hooks/usePaymentMethods";
import finFamilyLogo from "@/assets/FinFamily_logo_quadrado.png";

const PLAN_META: Record<string, { label: string; cls: string }> = {
  free:      { label: 'Free',      cls: 'bg-slate-500/20 text-slate-400 border-slate-500/30' },
  essential: { label: 'Essential', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  direct:    { label: 'Direct',    cls: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' },
  private:   { label: 'Private',   cls: 'bg-[#d4af50]/20 text-[#d4af50] border-[#d4af50]/30' },
  // legacy
  pro:       { label: 'Essential', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  master:    { label: 'Private',   cls: 'bg-[#d4af50]/20 text-[#d4af50] border-[#d4af50]/30' },
};

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { profile, signOut } = useAuth();
  const { household } = useHousehold();
  const { cards } = useCreditCards();
  const collapsed = state === "collapsed";

  const planKey = (household?.plan_tier || 'free') as string;
  const plan = PLAN_META[planKey] || PLAN_META.free;

  const hasGoals = planKey === 'direct' || planKey === 'private' || planKey === 'master';
  const hasMiles = planKey === 'private' || planKey === 'master';

  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + "/");
  const isCardsActive = location.pathname.startsWith('/invoices');

  return (
    <Sidebar collapsible="icon" className="border-r border-sidebar-border">
      <SidebarHeader className="border-b border-sidebar-border p-4">
        <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
          <div className="h-9 w-9 rounded-xl overflow-hidden flex-shrink-0">
            <img src={finFamilyLogo} alt="FinFamily" className="h-full w-full object-cover" />
          </div>
        </div>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Menu</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/dashboard')} tooltip="Visão Geral">
                  <NavLink to="/dashboard"><LayoutDashboard className="h-4 w-4" /><span>Visão Geral</span></NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/transactions')} tooltip="Lançamentos">
                  <NavLink to="/transactions"><Receipt className="h-4 w-4" /><span>Lançamentos</span></NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>

              {/* Cartões: collapsible group */}
              <Collapsible defaultOpen={isCardsActive} className="group/collapsible">
                <SidebarMenuItem>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton tooltip="Cartões" isActive={isCardsActive}>
                      <CreditCard className="h-4 w-4" />
                      <span>Cartões</span>
                      <ChevronDown className="ml-auto h-3 w-3 transition-transform group-data-[state=open]/collapsible:rotate-180" />
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <SidebarMenuSub>
                      <SidebarMenuSubItem>
                        <SidebarMenuSubButton asChild isActive={location.pathname === '/invoices'}>
                          <NavLink to="/invoices">Todas as faturas</NavLink>
                        </SidebarMenuSubButton>
                      </SidebarMenuSubItem>
                      {cards.map((card) => (
                        <SidebarMenuSubItem key={card.id}>
                          <SidebarMenuSubButton asChild isActive={location.pathname === `/invoices/${card.id}`}>
                            <NavLink to={`/invoices/${card.id}`}>{card.name}</NavLink>
                          </SidebarMenuSubButton>
                        </SidebarMenuSubItem>
                      ))}
                    </SidebarMenuSub>
                  </CollapsibleContent>
                </SidebarMenuItem>
              </Collapsible>

              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/budgets')} tooltip="Limites de Gastos">
                  <NavLink to="/budgets"><Gauge className="h-4 w-4" /><span>Limites de Gastos</span></NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/goals')} tooltip="Metas">
                  <NavLink to="/goals">
                    <Target className="h-4 w-4" />
                    <span>Metas</span>
                    {!hasGoals && !collapsed && (
                      <Badge variant="outline" className="ml-auto text-[9px] px-1 py-0 bg-emerald-500/10 text-emerald-400 border-emerald-500/30">Direct</Badge>
                    )}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/milhas')} tooltip="Controle de Milhas">
                  <NavLink to="/milhas">
                    <Plane className="h-4 w-4" />
                    <span>Controle de Milhas</span>
                    {!hasMiles && !collapsed && (
                      <Badge variant="outline" className="ml-auto text-[9px] px-1 py-0 bg-[#d4af50]/10 text-[#d4af50] border-[#d4af50]/30">Private</Badge>
                    )}
                  </NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>

              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/reports')} tooltip="Relatórios">
                  <NavLink to="/reports"><PieChart className="h-4 w-4" /><span>Relatórios</span></NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
              <SidebarMenuItem>
                <SidebarMenuButton asChild isActive={isActive('/settings')} tooltip="Configurações">
                  <NavLink to="/settings"><Settings className="h-4 w-4" /><span>Configurações</span></NavLink>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Aparência</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                {collapsed ? <ThemeToggle size="sm" className="w-full" /> : <ThemeToggle />}
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>

      <SidebarFooter className="border-t border-sidebar-border p-4">
        <div className={cn("flex items-center gap-3", collapsed && "justify-center")}>
          <AvatarWithStatus
            src={profile?.avatar_url}
            name={profile?.first_name}
            isConnected={!!profile?.telegram_chat_id}
            size="sm"
          />
          {!collapsed && (
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2">
                <p className="text-sm font-medium text-sidebar-foreground truncate">{profile?.first_name || "Usuário"}</p>
                <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", plan.cls)}>
                  {plan.label}
                </Badge>
              </div>
              <button
                onClick={signOut}
                className="text-xs text-muted-foreground hover:text-destructive flex items-center gap-1 transition-colors"
              >
                <LogOut className="h-3 w-3" />
                Sair
              </button>
            </div>
          )}
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
