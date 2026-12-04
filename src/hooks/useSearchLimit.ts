/**
 * useSearchLimit — Sincroniza o contador de buscas diárias com o servidor (Supabase).
 *
 * A regra de bloqueio real é aplicada na Edge Function `ai-recommend` via RPC
 * `consume_search` na tabela `public.search_usage` (fuso America/Sao_Paulo).
 * Este hook apenas lê o uso atual para exibir na UI.
 */

import { useState, useEffect, useCallback } from 'react';
import { usePlan } from '../context/PlanContext';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';
import { logger } from '../utils/logger';

export const MAX_FREE_SEARCHES = 5;

interface UseSearchLimitReturn {
    /** Buscas restantes hoje (null = ilimitado para premium) */
    remaining: number | null;
    /** Se o limite diário foi atingido */
    isLimitReached: boolean;
    /** Buscas já usadas hoje */
    usedToday: number;
    /** Sincroniza o contador com o servidor após uma busca */
    registerSearch: () => Promise<void>;
    /** Recarrega o contador direto do servidor */
    refreshUsage: () => Promise<void>;
}

/** Retorna a data atual no formato YYYY-MM-DD no fuso America/Sao_Paulo. */
export function getTodayDateString(now: Date = new Date()): string {
    try {
        return now.toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
    } catch {
        const y = now.getFullYear();
        const m = String(now.getMonth() + 1).padStart(2, '0');
        const d = String(now.getDate()).padStart(2, '0');
        return `${y}-${m}-${d}`;
    }
}

export function useSearchLimit(): UseSearchLimitReturn {
    const { isPremium } = usePlan();
    const { user } = useAuth();
    const [usedToday, setUsedToday] = useState(0);

    const refreshUsage = useCallback(async () => {
        if (isPremium || !user?.uid) {
            setUsedToday(0);
            return;
        }

        try {
            const today = getTodayDateString();
            const { data, error } = await supabase
                .from('search_usage')
                .select('count')
                .eq('user_id', user.uid)
                .eq('day', today)
                .maybeSingle();

            if (error) {
                logger.warn('[useSearchLimit] erro ao ler search_usage:', error.message);
                return;
            }
            setUsedToday(data?.count ?? 0);
        } catch (err) {
            logger.warn('[useSearchLimit] falha inesperada:', err);
        }
    }, [isPremium, user?.uid]);

    useEffect(() => {
        refreshUsage();
    }, [refreshUsage]);

    const registerSearch = useCallback(async () => {
        if (isPremium) return;
        await refreshUsage();
    }, [isPremium, refreshUsage]);

    if (isPremium) {
        return {
            remaining: null,
            isLimitReached: false,
            usedToday: 0,
            registerSearch,
            refreshUsage,
        };
    }

    const remaining = Math.max(0, MAX_FREE_SEARCHES - usedToday);
    const isLimitReached = usedToday >= MAX_FREE_SEARCHES;

    return {
        remaining,
        isLimitReached,
        usedToday,
        registerSearch,
        refreshUsage,
    };
}
