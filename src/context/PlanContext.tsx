import React, { createContext, useContext, ReactNode } from 'react';

// ─── Tipos ────────────────────────────────────────────────────────────────────
export type PlanType = 'free' | 'premium';

interface PlanContextData {
    plan: PlanType;
    isPremium: boolean;
}

// ─── Contexto ─────────────────────────────────────────────────────────────────
const PlanContext = createContext<PlanContextData>({
    plan: 'free',
    isPremium: false,
});

// ─── Provider ─────────────────────────────────────────────────────────────────
export function PlanProvider({ children }: { children: ReactNode }) {
    // Plano fixo em 'free' até integrar cobrança real (RevenueCat / Play Billing) com validação no servidor.
    const plan: PlanType = 'free';

    return (
        <PlanContext.Provider value={{ plan, isPremium: false }}>
            {children}
        </PlanContext.Provider>
    );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function usePlan(): PlanContextData {
    return useContext(PlanContext);
}
