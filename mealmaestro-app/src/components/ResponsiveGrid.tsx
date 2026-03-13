/**
 * ResponsiveGrid - Reusable responsive grid layout
 *
 * Uses useBreakpoint() to calculate item widths.
 * Centers content with maxWidth constraint.
 */

import React from 'react';
import { View, StyleSheet, ViewStyle } from 'react-native';
import { Spacing, LayoutConstraints } from '../constants/theme';
import { useBreakpoint } from '../hooks/useBreakpoint';

interface ResponsiveGridProps {
    children: React.ReactNode;
    minItemWidth?: number;
    gap?: number;
    maxColumns?: number;
    contentMaxWidth?: number;
    style?: ViewStyle;
}

const ResponsiveGrid: React.FC<ResponsiveGridProps> = ({
    children,
    minItemWidth = 280,
    gap = Spacing.md,
    maxColumns = 4,
    contentMaxWidth = LayoutConstraints.maxContentWidth,
    style,
}) => {
    const { width } = useBreakpoint();

    const availableWidth = Math.min(width, contentMaxWidth);
    const calculatedColumns = Math.floor((availableWidth + gap) / (minItemWidth + gap));
    const columns = Math.max(1, Math.min(calculatedColumns, maxColumns));
    const itemWidth = (availableWidth - gap * (columns - 1)) / columns;

    const childArray = React.Children.toArray(children);

    return (
        <View style={[styles.container, { maxWidth: contentMaxWidth }, style]}>
            <View style={[styles.grid, { gap }]}>
                {childArray.map((child, index) => (
                    <View key={index} style={{ width: columns === 1 ? '100%' : itemWidth }}>
                        {child}
                    </View>
                ))}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    container: {
        width: '100%',
        alignSelf: 'center',
    },
    grid: {
        flexDirection: 'row',
        flexWrap: 'wrap',
    },
});

export default ResponsiveGrid;
