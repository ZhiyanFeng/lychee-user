import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Text } from '../ui';
import { BidTruck, BidLineItem } from '../../store/slices/bidSlice';
import { formatCents } from '../../utils/bid';

interface BidBreakdownProps {
  crewSize: number;
  trucks: BidTruck[];
  lineItems: BidLineItem[];
}

/**
 * Full, non-truncated breakdown of a bid's crew/trucks/extra-charge line
 * items — shared between the compare-bids screen's expandable card and the
 * standalone bid detail screen so the two never drift apart.
 */
export function BidBreakdown({ crewSize, trucks, lineItems }: BidBreakdownProps) {
  return (
    <View style={styles.container}>
      <View style={styles.metaRow}>
        <Text style={styles.metaLabel}>Crew size</Text>
        <Text style={styles.metaValue}>{crewSize > 0 ? `${crewSize} movers` : 'Not specified'}</Text>
      </View>

      {trucks.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Trucks offered</Text>
          {trucks.map((truck, index) => (
            <View key={`${truck.truckTypeCode}-${index}`} style={styles.metaRow}>
              <Text style={styles.metaValue}>{truck.truckTypeDisplayName || truck.truckTypeCode}</Text>
              <Text style={styles.metaValue}>×{truck.quantity}</Text>
            </View>
          ))}
        </View>
      ) : null}

      {lineItems.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Additional charges</Text>
          {lineItems.map((item) => (
            <View key={item.id} style={styles.lineItemRow}>
              <View style={styles.lineItemLabelColumn}>
                <Text style={styles.lineItemLabel} numberOfLines={2}>
                  {item.label}
                </Text>
                {item.isConditional ? (
                  <Text style={styles.conditionalTag}>May apply</Text>
                ) : null}
              </View>
              <Text style={styles.lineItemPrice}>
                {formatCents(Math.round(item.unitPriceCents * item.quantity))}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 10,
  },
  section: {
    gap: 6,
  },
  sectionLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#64748B',
    textTransform: 'uppercase',
  },
  metaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  metaLabel: {
    fontSize: 13,
    color: '#64748B',
  },
  metaValue: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
  lineItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 8,
  },
  lineItemLabelColumn: {
    flex: 1,
    gap: 2,
  },
  lineItemLabel: {
    fontSize: 13,
    color: '#334155',
  },
  conditionalTag: {
    fontSize: 11,
    fontWeight: '700',
    color: '#B45309',
  },
  lineItemPrice: {
    fontSize: 13,
    fontWeight: '600',
    color: '#0F172A',
  },
});
