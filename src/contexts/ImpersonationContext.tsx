import { createContext, useContext, useEffect, useState, ReactNode, useCallback } from 'react';
import { useQueryClient } from '@tanstack/react-query';

const STORAGE_KEY = 'pb_active_household';

interface ImpersonationState {
  householdId: string;
  householdName: string;
}

interface ImpersonationContextType {
  activeHouseholdId: string | null;
  activeHouseholdName: string | null;
  isImpersonating: boolean;
  enter: (householdId: string, householdName: string) => void;
  exit: () => void;
}

const ImpersonationContext = createContext<ImpersonationContextType | undefined>(undefined);

export function ImpersonationProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [state, setState] = useState<ImpersonationState | null>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as ImpersonationState) : null;
    } catch {
      return null;
    }
  });

  // Sync to storage
  useEffect(() => {
    if (state) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } else {
      localStorage.removeItem(STORAGE_KEY);
    }
  }, [state]);

  const enter = useCallback(
    (householdId: string, householdName: string) => {
      setState({ householdId, householdName });
      // Force every query to refetch with the new effective household id
      queryClient.clear();
    },
    [queryClient]
  );

  const exit = useCallback(() => {
    setState(null);
    queryClient.clear();
  }, [queryClient]);

  return (
    <ImpersonationContext.Provider
      value={{
        activeHouseholdId: state?.householdId ?? null,
        activeHouseholdName: state?.householdName ?? null,
        isImpersonating: !!state,
        enter,
        exit,
      }}
    >
      {children}
    </ImpersonationContext.Provider>
  );
}

export function useImpersonation() {
  const ctx = useContext(ImpersonationContext);
  if (!ctx) throw new Error('useImpersonation must be used within ImpersonationProvider');
  return ctx;
}
