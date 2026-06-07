import { useEffect } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useShallow } from 'zustand/react/shallow';

import type { KycStep } from '~/domain/kyc';
import { selectBootstrapResult } from '~/store';
import { useKycStore } from '~/store/appStore';

import { AddressScreen } from './screens/AddressScreen';
import { DocumentScreen } from './screens/DocumentScreen';
import { PersonalInfoScreen } from './screens/PersonalInfoScreen';
import { ReviewScreen } from './screens/ReviewScreen';
import { StatusScreen } from './screens/StatusScreen';
import { colors, spacing } from './theme';

function renderStep(step: KycStep) {
  switch (step) {
    case 'personal_info':
      return <PersonalInfoScreen />;
    case 'address':
      return <AddressScreen />;
    case 'document':
      return <DocumentScreen />;
    case 'review':
      return <ReviewScreen />;
    case 'status':
      return <StatusScreen />;
    default:
      return null;
  }
}

export function WizardHost() {
  const currentStep = useKycStore((s) => s.currentStep);
  const droppedLocalChanges = useKycStore((s) => s.droppedLocalChanges);
  const serverStatus = useKycStore((s) => s.server?.status);
  const bootstrap = useKycStore((s) => s.bootstrap);
  const stopPolling = useKycStore((s) => s.stopPolling);
  // `selectBootstrapResult` builds a fresh envelope object each call; without a shallow
  // compare Zustand's Object.is check always fails → infinite re-render. useShallow caches it.
  const boot = useKycStore(useShallow(selectBootstrapResult));

  useEffect(() => {
    // Resume + reconcile on mount; cancel any polling on unmount.
    void bootstrap();
    return () => stopPolling();
  }, [bootstrap, stopPolling]);

  if (boot.loading) {
    return (
      <View style={[styles.host, styles.center]}>
        <ActivityIndicator color={colors.primary} size="large" />
        <Text style={styles.loadingText}>Loading your application…</Text>
      </View>
    );
  }

  return (
    <View style={styles.host}>
      {droppedLocalChanges ? (
        <View style={styles.banner}>
          <Text style={styles.bannerText}>
            Your unsynced edits were discarded because the application was already {serverStatus}.
          </Text>
        </View>
      ) : null}
      {renderStep(currentStep)}
    </View>
  );
}

const styles = StyleSheet.create({
  host: { flex: 1, backgroundColor: colors.bg, paddingTop: 48 },
  center: { alignItems: 'center', justifyContent: 'center', gap: spacing.md },
  loadingText: { color: colors.muted, fontSize: 15 },
  banner: {
    backgroundColor: colors.primaryTint,
    borderBottomWidth: 1,
    borderBottomColor: colors.primary,
    paddingVertical: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
  bannerText: { color: colors.primary, fontSize: 13 },
});
