import { LayoutDashboard, Receipt, Settings, LogOut, Target, PieChart, Gauge } from "lucide-react";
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
  useSidebar,
} from "@/components/ui/sidebar";
import { AvatarWithStatus } from "@/components/ui/avatar-with-status";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAuth } from "@/contexts/AuthContext";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useHousehold } from "@/hooks/useHousehold";
import finFamilyLogo from "@/assets/FinFamily_logo_quadrado.png";

const mainNavItems = [
  { title: "Visão Geral", url: "/dashboard", icon: LayoutDashboard },
  { title: "Lançamentos", url: "/transactions", icon: Receipt },
  { title: "Limites de Gastos", url: "/budgets", icon: Gauge },
  { title: "Metas", url: "/goals", icon: Target },
  { title: "Relatórios", url: "/reports", icon: PieChart },
  { title: "Configurações", url: "/settings", icon: Settings },
];

export function AppSidebar() {
  const { state } = useSidebar();
  const location = useLocation();
  const { profile, signOut } = useAuth();
  const { household } = useHousehold();
  const collapsed = state === "collapsed";

  const planLabel = household?.plan_tier === 'master' ? 'Master' : household?.plan_tier === 'pro' ? 'Pro' : 'Free';
  const planClass = household?.plan_tier === 'master' ? 'bg-[#d4af50]/20 text-[#d4af50] border-[#d4af50]/30' : household?.plan_tier === 'pro' ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'bg-slate-500/20 text-slate-400 border-slate-500/30';

  const isActive = (path: string) => location.pathname === path || location.pathname.startsWith(path + "/");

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
              {mainNavItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={isActive(item.url)} tooltip={item.title}>
                    <NavLink to={item.url}>
                      <item.icon className="h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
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
                <Badge variant="outline" className={cn("text-[10px] px-1.5 py-0", planClass)}>
                  {planLabel}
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
