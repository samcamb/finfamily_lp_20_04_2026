import { ReactNode, useState } from 'react';
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { MobileNav } from './MobileNav';
import { TelegramAlert } from '@/components/TelegramAlert';
import { ImpersonationBanner } from '@/components/layout/ImpersonationBanner';
import { useAuth } from '@/contexts/AuthContext';
import { useImpersonation } from '@/contexts/ImpersonationContext';
import { useHousehold } from '@/hooks/useHousehold';
import { Navigate } from 'react-router-dom';
import { Loader2, AlertTriangle } from 'lucide-react';
import { differenceInDays } from 'date-fns';

interface AppLayoutProps {
  children: ReactNode;
  onAddTransaction?: () => void;
}

export function AppLayout({ children, onAddTransaction }: AppLayoutProps) {
  const { user, isLoading, profile } = useAuth();
  const { household } = useHousehold();
  const { isImpersonating } = useImpersonation();

  if (isLoading || (user && profile === null)) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-background">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/auth" replace />;
  }

  // If user has no household, redirect to onboarding
  // Skip this check when super-admin is impersonating another household
  if (profile && !profile.household_id && !isImpersonating) {
    return <Navigate to="/onboarding" replace />;
  }

  const daysSinceCreation = household?.plan_tier === 'free' 
    ? differenceInDays(new Date(), new Date(household.created_at)) 
    : 0;
  const trialExpired = household?.plan_tier === 'free' && daysSinceCreation > 7;
  const trialDaysLeft = household?.plan_tier === 'free' && !trialExpired 
    ? Math.max(0, 7 - daysSinceCreation) 
    : 0;

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <SidebarInset className="flex-1">
          <ImpersonationBanner />
          {!isImpersonating && trialExpired && (
            <div className="fixed inset-0 z-50 bg-background/95 backdrop-blur-sm flex items-center justify-center p-4">
              <div className="max-w-md w-full bg-card border border-border rounded-2xl p-8 text-center space-y-4 shadow-xl">
                <AlertTriangle className="h-12 w-12 text-destructive mx-auto" />
                <h2 className="text-xl font-bold text-foreground">Período de teste expirado</h2>
                <p className="text-muted-foreground">
                  Seu período de teste gratuito de 7 dias terminou. Entre em contato com o Suporte para continuar usando o FinFamily.
                </p>
                <a
                  href="https://wa.me/5500000000000"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center rounded-lg bg-primary text-primary-foreground px-6 py-3 font-medium hover:bg-primary/90 transition-colors"
                >
                  Falar com Suporte
                </a>
              </div>
            </div>
          )}
          {!isImpersonating && trialDaysLeft > 0 && (
            <div className="bg-accent/50 border-b border-border px-4 py-2 text-center text-sm text-muted-foreground">
              Teste gratuito: <span className="font-semibold text-foreground">{trialDaysLeft} {trialDaysLeft === 1 ? 'dia restante' : 'dias restantes'}</span>
            </div>
          )}
          <TelegramAlert />
          <header className="flex h-14 items-center gap-4 border-b border-border px-4 lg:px-6">
            <SidebarTrigger className="-ml-1" />
          </header>
          <main className="flex-1 p-4 lg:p-6 pb-24 md:pb-6">
            {children}
          </main>
          <MobileNav onAddClick={onAddTransaction} />
        </SidebarInset>
      </div>
    </SidebarProvider>
  );
}
