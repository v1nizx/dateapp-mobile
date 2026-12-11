import React from 'react';
import { TouchableOpacity, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, fonts, shadows } from '../styles/theme';

interface ChipButtonProps {
    emoji: string;
    label: string;
    sublabel?: string;
    selected?: boolean;
    onPress: () => void;
}

export const ChipButton: React.FC<ChipButtonProps> = ({
    emoji,
    label,
    sublabel,
    selected = false,
    onPress,
}) => {
    return (
        <TouchableOpacity
            style={[styles.container, selected && styles.selected]}
            onPress={onPress}
            activeOpacity={0.72}
        >
            <Text style={styles.emoji}>{emoji}</Text>
            <Text
                style={[styles.label, selected && styles.labelSelected]}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
            >
                {label}
            </Text>
            {sublabel && (
                <Text
                    style={[styles.sublabel, selected && styles.sublabelSelected]}
                    numberOfLines={1}
                    adjustsFontSizeToFit
                    minimumFontScale={0.75}
                >
                    {sublabel}
                </Text>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        minWidth: 0,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: colors.chipDefault,
        borderRadius: radius.lg,
        paddingVertical: spacing.sm,
        paddingHorizontal: 6,
        borderWidth: 1.5,
        borderColor: colors.chipBorderDefault,
        ...shadows.small,
    },
    selected: {
        borderColor: colors.chipBorderSelected,
        backgroundColor: colors.chipSelected,
        borderWidth: 2,
    },
    emoji: {
        fontSize: 22,
        marginBottom: 4,
    },
    label: {
        fontSize: 12,
        fontFamily: fonts.semiBold,
        color: colors.textMuted,
        textAlign: 'center',
        lineHeight: 16,
    },
    labelSelected: {
        color: colors.primary,
        fontFamily: fonts.bold,
    },
    sublabel: {
        fontSize: 11,
        fontFamily: fonts.regular,
        color: colors.textMuted,
        textAlign: 'center',
        marginTop: 2,
        lineHeight: 14,
    },
    sublabelSelected: {
        color: colors.primary,
    },
});
