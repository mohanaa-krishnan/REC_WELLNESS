import React from 'react';
import { StyleSheet, View } from 'react-native';
import { Text } from 'react-native-paper';

import { humanizeEnum } from '../lib/format';
import { palette, radius } from '../theme';

interface Tone {
  bg: string;
  border: string;
  ink: string;
}

function toneFor(value: string): Tone {
  switch (value) {
    case 'ATTENDED':
    case 'AVAILABLE':
    case 'APPROVED':
    case 'ACTIVE':
    case 'COMPLETED':
      return { bg: palette.successBg, border: palette.successBorder, ink: palette.successInk };
    case 'PENDING':
    case 'RESCHEDULED':
    case 'ON_DUTY':
    case 'IN_PROGRESS':
      return { bg: palette.warningBg, border: palette.warningBorder, ink: palette.warningInk };
    case 'ABSENT':
    case 'UNAVAILABLE':
    case 'REJECTED':
    case 'CANCELLED':
    case 'SUSPENDED':
      return { bg: palette.dangerBg, border: palette.dangerBorder, ink: palette.dangerInk };
    case 'ONLINE':
    case 'LEAVE':
    case 'SCHEDULED':
    case 'COUNSELLOR':
      return { bg: palette.infoBg, border: palette.infoBorder, ink: palette.infoInk };
    default:
      return { bg: palette.neutralBg, border: palette.neutralBorder, ink: palette.neutralInk };
  }
}

export function StatusPill({
  value,
  label,
}: {
  value: string;
  label?: string;
}): React.JSX.Element {
  const tone = toneFor(value);
  return (
    <View
      style={[
        styles.pill,
        { backgroundColor: tone.bg, borderColor: tone.border },
      ]}
    >
      <Text style={[styles.text, { color: tone.ink }]}>{label ?? humanizeEnum(value)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    borderWidth: 1,
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 16,
  },
});
