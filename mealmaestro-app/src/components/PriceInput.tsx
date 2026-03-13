/**
 * PriceInput — Compact inline price input with euro prefix
 *
 * @created Phase 7D
 */

import React, { useState } from 'react';
import { View, TextInput, StyleSheet } from 'react-native';
import Animated, { FadeInRight } from 'react-native-reanimated';
import { useTheme } from '../contexts/ThemeContext';
import Typography from './Typography';
import { Spacing, BorderRadius } from '../constants/theme';

interface PriceInputProps {
    value: number | undefined;
    onChangePrice: (price: number) => void;
}

const PriceInput: React.FC<PriceInputProps> = ({ value, onChangePrice }) => {
    const { theme } = useTheme();
    const numValue = typeof value === 'number' ? value : parseFloat(String(value)) || 0;
    const [text, setText] = useState(numValue ? numValue.toFixed(2) : '');

    const handleBlur = () => {
        const num = parseFloat(text.replace(',', '.'));
        if (!isNaN(num) && num >= 0) {
            setText(num.toFixed(2));
            onChangePrice(num);
        }
    };

    return (
        <Animated.View entering={FadeInRight.duration(250)} style={styles.container}>
            <Typography variant="bodySmall" color={theme.textSecondary} style={styles.prefix}>
                €
            </Typography>
            <TextInput
                style={[styles.input, { color: theme.text, borderColor: theme.border, backgroundColor: theme.background }]}
                value={text}
                onChangeText={setText}
                onBlur={handleBlur}
                keyboardType="decimal-pad"
                placeholder="0.00"
                placeholderTextColor={theme.textLight}
                accessibilityLabel="Prix en euros"
                accessibilityRole="spinbutton"
            />
        </Animated.View>
    );
};

const styles = StyleSheet.create({
    container: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    prefix: {
        fontWeight: '600',
    },
    input: {
        width: 60,
        height: 32,
        borderWidth: 1,
        borderRadius: BorderRadius.md,
        paddingHorizontal: Spacing.xs,
        textAlign: 'right',
        fontSize: 13,
    },
});

export default React.memo(PriceInput);
