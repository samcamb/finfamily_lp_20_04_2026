import { ReactNode, useState } from 'react';
import { SidebarProvider, SidebarTrigger, SidebarInset } from '@/components/ui/sidebar';
import { AppSidebar } from './AppSidebar';
import { MobileNav } from './MobileNav';
import { TelegramAlert } from '@/components/TelegramAlert';
import { useAuth } from '@/contexts/AuthContext';
import { Navigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';

interface AppLayoutProps {
  children: ReactNode;
  onAddTransaction?: () => void;
}

export function AppLayout({ children, onAddTransaction }: AppLayoutProps) {
  const { user, isLoading, profile } = useAuth();

  if (isLoading) {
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
  if (profile && !profile.household_id) {
    return <Navigate to="/onboarding" replace />;
  }

  return (
    <SidebarProvider>
      <div className="min-h-screen flex w-full">
        <AppSidebar />
        <SidebarInset className="flex-1">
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
