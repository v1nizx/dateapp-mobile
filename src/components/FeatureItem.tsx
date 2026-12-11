import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { colors, radius, spacing, fontSize, shadows } from '../styles/theme';

interface FeatureItemProps {
    emoji: string;
    title: string;
    description: string;
}

export const FeatureItem: React.FC<FeatureItemProps> = ({
    emoji,
    title,
    description,
}) => {
    return (
        <View style={styles.container}>
            <View style={styles.iconContainer}>
                <Text style={styles.emoji}>{emoji}</Text>
            </View>
            <Text
                style={styles.title}
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.8}
            >
                {title}
            </Text>
            <Text style={styles.description}>{description}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        alignItems: 'center',
        flex: 1,
        paddingHorizontal: 4,
    },
    iconContainer: {
        width: 52,
        height: 52,
        borderRadius: radius.md,
        backgroundColor: colors.tipBackground,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: spacing.xs,
        borderWidth: 1,
        borderColor: colors.medium,
        ...shadows.small,
    },
    emoji: {
        fontSize: 26,
    },
    title: {
        fontSize: 13,
        fontWeight: '700',
        color: colors.textDark,
        textAlign: 'center',
        marginBottom: 2,
    },
    description: {
        fontSize: 11,
        fontWeight: '400',
        color: colors.textMuted,
        textAlign: 'center',
        lineHeight: 15,
    },
});
