import React, { createContext, useContext, useEffect, useState, ReactNode } from 'react';
import type { User } from '@supabase/supabase-js';
import { supabase } from '../lib/supabase';

// ─── Tipos ────────────────────────────────────────────────────────────────────
/** Usuário simplificado exposto ao app (isola as telas do SDK de auth). */
export interface AppUser {
    uid: string;
    email: string | null;
    displayName: string | null;
}

interface AuthContextData {
    user: AppUser | null;
    loadingAuth: boolean;
}

function toAppUser(u: User | null | undefined): AppUser | null {
    if (!u) return null;
    const meta = (u.user_metadata ?? {}) as Record<string, unknown>;
    const name =
        (meta.display_name as string | undefined) ??
        (meta.full_name as string | undefined) ??
        (meta.name as string | undefined) ??
        null;
    return { uid: u.id, email: u.email ?? null, displayName: name };
}

// ─── Contexto ─────────────────────────────────────────────────────────────────
const AuthContext = createContext<AuthContextData>({
    user: null,
    loadingAuth: true,
});

// ─── Provider ─────────────────────────────────────────────────────────────────
export function AuthProvider({ children }: { children: ReactNode }) {
    const [user, setUser] = useState<AppUser | null>(null);
    const [loadingAuth, setLoadingAuth] = useState(true);

    useEffect(() => {
        let active = true;

        supabase.auth.getSession().then(({ data }) => {
            if (!active) return;
            setUser(toAppUser(data.session?.user));
            setLoadingAuth(false);
        });

        const { data: sub } = supabase.auth.onAuthStateChange((_event, session) => {
            setUser(toAppUser(session?.user));
            setLoadingAuth(false);
        });

        return () => {
            active = false;
            sub.subscription.unsubscribe();
        };
    }, []);

    return (
        <AuthContext.Provider value={{ user, loadingAuth }}>
            {children}
        </AuthContext.Provider>
    );
}

// ─── Hook ─────────────────────────────────────────────────────────────────────
export function useAuth(): AuthContextData {
    return useContext(AuthContext);
}
