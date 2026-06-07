import { StatusBar } from 'expo-status-bar';
import { StyleSheet, View } from 'react-native';

import { WizardHost } from '~/ui';
import { colors } from '~/ui/theme';

export default function App() {
  return (
    <View style={styles.root}>
      <StatusBar style="light" />
      <WizardHost />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
});
