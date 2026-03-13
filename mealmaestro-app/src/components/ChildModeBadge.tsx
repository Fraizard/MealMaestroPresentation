/**
 * ChildModeBadge — Small pill shown when current user is a child
 *
 * @created Phase 7E
 */

import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { Spacing, BorderRadius } from '../constants/theme';
import { useIsChild } from '../hooks/useIsChild';

const ChildModeBadge: React.FC = () => {
    const { theme } = useTheme();
    const { isChild } = useIsChild();

    if (!isChild) return null;

    return (
        <View
            style={[styles.badge, { backgroundColor: theme.info + '20' }]}
            accessibilityLabel="Mode enfant activé"
        >
            <Ionicons name="happy-outline" size={14} color={theme.info} />
            <Typography variant="caption" color={theme.info} style={{ fontWeight: '600' }}>
                Mode enfant
            </Typography>
        </View>
    );
};

const styles = StyleSheet.create({
    badge: {
        flexDirection: 'row',
        alignItems: 'center',
        paddingHorizontal: Spacing.sm,
        paddingVertical: Spacing.xs,
        borderRadius: BorderRadius.full,
        gap: 4,
    },
});

export default React.memo(ChildModeBadge);
