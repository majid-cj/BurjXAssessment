import * as ImagePicker from 'expo-image-picker';
import { useState } from 'react';
import { ActivityIndicator, Alert, Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { scanDocumentImage } from '~/services';

import { colors, radius, spacing } from '../theme';

interface DocumentCaptureProps {
  imageUri?: string;
  /** Fired after a successful capture + OCR scan. `documentNumber` is null on a low read. */
  onScanned: (result: { uri: string; documentNumber: string | null }) => void;
}

type Busy = 'capturing' | 'scanning' | null;

export function DocumentCapture({ imageUri, onScanned }: DocumentCaptureProps) {
  const [busy, setBusy] = useState<Busy>(null);

  async function run(source: 'camera' | 'library') {
    try {
      const permission =
        source === 'camera'
          ? await ImagePicker.requestCameraPermissionsAsync()
          : await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert(
          'Permission needed',
          `Allow ${source === 'camera' ? 'camera' : 'photo'} access to attach your document.`,
        );
        return;
      }

      setBusy('capturing');
      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({ quality: 0.6, allowsEditing: true })
          : await ImagePicker.launchImageLibraryAsync({
              quality: 0.6,
              allowsEditing: true,
              mediaTypes: ['images'],
            });

      if (result.canceled) return;
      const asset = result.assets[0];
      if (!asset) return;

      setBusy('scanning');
      const scan = await scanDocumentImage(asset.uri);
      onScanned({ uri: asset.uri, documentNumber: scan.documentNumber });
    } catch {
      Alert.alert('Capture failed', 'Could not capture the document. Please try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>Document photo</Text>

      <View style={styles.preview}>
        {imageUri ? (
          <Image source={{ uri: imageUri }} style={styles.image} resizeMode="cover" />
        ) : (
          <Text style={styles.previewHint}>No document captured yet</Text>
        )}
        {busy ? (
          <View style={styles.overlay}>
            <ActivityIndicator color={colors.primary} />
            <Text style={styles.overlayText}>
              {busy === 'scanning' ? 'Scanning… (OCR)' : 'Opening…'}
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.actions}>
        <Pressable
          accessibilityRole="button"
          disabled={busy !== null}
          onPress={() => void run('camera')}
          style={styles.action}
        >
          <Text style={styles.actionText}>Take photo</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          disabled={busy !== null}
          onPress={() => void run('library')}
          style={styles.action}
        >
          <Text style={styles.actionText}>Choose file</Text>
        </Pressable>
      </View>

      <Text style={styles.hint}>
        The number is auto-filled by simulated on-device OCR — edit it to use a demo trigger.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: spacing.md },
  label: { color: colors.muted, fontSize: 13, marginBottom: spacing.xs },
  preview: {
    height: 160,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  image: { width: '100%', height: '100%' },
  previewHint: { color: colors.muted, fontSize: 14 },
  overlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.55)',
    gap: spacing.sm,
  },
  overlayText: { color: colors.text, fontSize: 13 },
  actions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  action: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: spacing.sm + 2,
    borderRadius: radius.sm,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.inputBg,
  },
  actionText: { color: colors.text, fontSize: 14, fontWeight: '600' },
  hint: { color: colors.muted, fontSize: 12, marginTop: spacing.sm },
});
