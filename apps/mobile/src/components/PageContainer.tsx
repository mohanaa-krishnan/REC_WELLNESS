import React from 'react';
import { RefreshControl, ScrollView, StyleSheet, View } from 'react-native';

import { palette } from '../theme';

interface PageScrollProps {
  children: React.ReactNode;
  refreshing?: boolean;
  onRefresh?: () => void;
  maxWidth?: number;
}

/**
 * Full-bleed warm alabaster canvas on mobile; cleanly centered column on wide web screens.
 */
export function PageScroll({
  children,
  refreshing = false,
  onRefresh,
  maxWidth = 680,
}: PageScrollProps): React.JSX.Element {
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.scrollContent}
      refreshControl={
        onRefresh ? (
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={palette.primary}
            colors={[palette.primary]}
          />
        ) : undefined
      }
    >
      <View style={[styles.inner, { maxWidth }]}>{children}</View>
    </ScrollView>
  );
}

export function Surface({
  children,
  style,
}: {
  children: React.ReactNode;
  style?: object;
}): React.JSX.Element {
  return <View style={[styles.surface, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: palette.bg,
  },
  scrollContent: {
    flexGrow: 1,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 36,
    alignItems: 'center',
  },
  inner: {
    width: '100%',
    maxWidth: 680,
  },
  surface: {
    backgroundColor: palette.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: palette.border,
    padding: 16,
  },
});
