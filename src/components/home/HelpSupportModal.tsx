import React, { useState } from 'react';
import { Modal, View, StyleSheet, TouchableOpacity, ScrollView, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Text, Button } from '../ui';
import { useTheme } from '../../hooks';
import { SPACING, FONT_SIZES } from '../../constants';

interface Faq {
  question: string;
  answer: string;
}

const FAQS: Faq[] = [
  {
    question: 'How bidding works',
    answer:
      'Once you submit a request, verified local movers review your details and send in competing quotes. You can compare prices and accept the one that works best for you — there\u2019s no obligation until you accept a bid.',
  },
  {
    question: 'Rescheduling a move',
    answer:
      'Message your mover directly from your booking to request a new date. If you haven\u2019t accepted a bid yet, you can simply update your move date in your request before accepting one.',
  },
  {
    question: 'Move-day issues',
    answer:
      'If something comes up on move day (a delay, a question about access, etc.), message your mover directly from the booking first — they\u2019re the fastest way to sort things out. If you need extra help, email our support team below.',
  },
];

interface FaqItemProps {
  faq: Faq;
  expanded: boolean;
  onToggle: () => void;
}

function FaqItem({ faq, expanded, onToggle }: FaqItemProps) {
  const { colors } = useTheme();

  return (
    <View style={[styles.faqItem, { borderColor: colors.border }]}>
      <TouchableOpacity style={styles.faqHeader} onPress={onToggle} activeOpacity={0.7}>
        <Text variant="body" style={styles.faqQuestion}>
          {faq.question}
        </Text>
        <Ionicons
          name={expanded ? 'chevron-up' : 'chevron-down'}
          size={18}
          color={colors.text}
        />
      </TouchableOpacity>
      {expanded ? (
        <Text variant="caption" style={[styles.faqAnswer, { color: colors.text }]}>
          {faq.answer}
        </Text>
      ) : null}
    </View>
  );
}

interface HelpSupportModalProps {
  visible: boolean;
  onClose: () => void;
}

/**
 * "Help & Support" bottom sheet triggered by the Home header's `?` icon —
 * a few collapsible quick FAQs plus an "Email Support" CTA that opens the
 * device's mail client via a `mailto:` link.
 */
export function HelpSupportModal({ visible, onClose }: HelpSupportModalProps) {
  const { colors } = useTheme();
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  const handleEmailSupport = () => {
    Linking.openURL('mailto:support@lycheemove.com');
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <TouchableOpacity style={styles.backdrop} activeOpacity={1} onPress={onClose} />

        <View style={[styles.sheet, { backgroundColor: colors.background }]}>
          <View style={styles.sheetHeader}>
            <Text variant="title" style={styles.sheetTitle}>
              Help & Support
            </Text>
            <TouchableOpacity
              style={styles.closeButton}
              onPress={onClose}
              accessibilityLabel="Close"
            >
              <Ionicons name="close" size={22} color={colors.text} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.faqList} showsVerticalScrollIndicator={false}>
            {FAQS.map((faq, index) => (
              <FaqItem
                key={faq.question}
                faq={faq}
                expanded={expandedIndex === index}
                onToggle={() => setExpandedIndex(expandedIndex === index ? null : index)}
              />
            ))}
          </ScrollView>

          <Button title="Email Support" onPress={handleEmailSupport} style={styles.emailButton} />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  sheet: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    padding: SPACING.lg,
    maxHeight: '75%',
  },
  sheetHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: SPACING.md,
  },
  sheetTitle: {
    flex: 1,
  },
  closeButton: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  faqList: {
    marginBottom: SPACING.md,
  },
  faqItem: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: SPACING.md,
  },
  faqHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  faqQuestion: {
    fontWeight: '600',
    flex: 1,
    paddingRight: SPACING.sm,
  },
  faqAnswer: {
    marginTop: SPACING.sm,
    lineHeight: 20,
  },
  emailButton: {
    marginTop: SPACING.xs,
  },
});
