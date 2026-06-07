import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from 'react-native';

import { stepForRequiredFields } from '~/domain/kyc';
import { useKycStore } from '~/store/appStore';

import { Button } from '../components/Button';
import { StepHeader } from '../components/StepHeader';
import { colors, spacing } from '../theme';

export function StatusScreen() {
  const server = useKycStore((s) => s.server);
  const phase = useKycStore((s) => s.phase);
  const lastError = useKycStore((s) => s.lastError);
  const pollAttempts = useKycStore((s) => s.pollAttempts);
  const startPolling = useKycStore((s) => s.startPolling);
  const goToStep = useKycStore((s) => s.goToStep);
  const reset = useKycStore((s) => s.reset);

  const status = server?.status ?? 'not_started';
  const pollTimedOut = phase === 'error' && lastError === 'POLL_TIMEOUT';

  function renderBody() {
    if (pollTimedOut) {
      return (
        <>
          <Text style={styles.title}>Taking longer than expected</Text>
          <Text style={styles.body}>We couldn&apos;t confirm your verification in time.</Text>
          <Button title="Retry" onPress={() => startPolling()} />
        </>
      );
    }

    switch (status) {
      case 'submitted':
        return (
          <>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={styles.title}>Verifying…</Text>
            <Text style={styles.body}>Attempt {pollAttempts}. This usually takes a few seconds.</Text>
          </>
        );
      case 'approved':
        return (
          <>
            <Text style={[styles.title, { color: colors.success }]}>✓ Approved</Text>
            <Text style={styles.body}>Your identity has been verified.</Text>
            <Button title="Start a new application" variant="secondary" onPress={() => reset()} />
          </>
        );
      case 'rejected':
        return (
          <>
            <Text style={[styles.title, { color: colors.danger }]}>Verification failed</Text>
            <Text style={styles.body}>{server?.rejectionReason ?? 'Your application was rejected.'}</Text>
            <Button title="Start over" variant="secondary" onPress={() => reset()} />
          </>
        );
      case 'requires_more_info': {
        const fields = server?.requiredFields ?? [];
        return (
          <>
            <Text style={styles.title}>We need a bit more</Text>
            <Text style={styles.body}>Please update: {fields.join(', ')}</Text>
            <Button title="Fix now" onPress={() => goToStep(stepForRequiredFields(fields))} />
          </>
        );
      }
      default:
        return <Text style={styles.body}>Preparing your application…</Text>;
    }
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <StepHeader step="status" />
      <View style={styles.center}>{renderBody()}</View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: spacing.lg, backgroundColor: colors.bg, flexGrow: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, paddingTop: spacing.xl },
  title: { color: colors.text, fontSize: 22, fontWeight: '700', textAlign: 'center' },
  body: { color: colors.muted, fontSize: 15, textAlign: 'center', marginBottom: spacing.sm },
});
