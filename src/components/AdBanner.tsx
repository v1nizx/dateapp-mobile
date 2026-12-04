/**
 * AdBanner — DESATIVADO temporariamente para build de produção.
 * react-native-google-mobile-ads removido devido incompatibilidade Kotlin 2.3 vs 2.0.21 (SDK 54).
 * Reativar quando Expo suportar Kotlin 2.3 ou após pinar play-services-ads para 24.x.
 * Este stub não quebra o app e retorna null para todos os usuários.
 */
import React from 'react';

export const AdBanner: React.FC<{ marginVertical?: number }> = () => {
    return null;
};
