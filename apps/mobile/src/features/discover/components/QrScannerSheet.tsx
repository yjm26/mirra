import { useEffect, useRef, useState } from 'react';
import { PermissionsAndroid, Platform, StyleSheet, View } from 'react-native';
import * as Haptics from 'expo-haptics';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { ScanLine } from 'lucide-react-native';
import { color, fontFamily, radius, space } from '@/shared/theme';
import { Button, Sheet, Text, toast } from '@/shared/ui';
import { extractSolAddress } from '@/shared/ui/ClipboardBanner';
import { askOrSettings } from '@/shared/lib/permissions';

// QR Camera Scanner for Solana tokens, Solana Pay URIs, and wallet addresses.
export function QrScannerSheet({
  open,
  onClose,
  onAddress,
  title = 'Scan QR code',
}: {
  open: boolean;
  onClose: () => void;
  onAddress: (address: string) => void;
  title?: string;
}) {
  const [perm, requestPerm, getPerm] = useCameraPermissions();
  const [note, setNote] = useState<string | null>(null);
  const handledRef = useRef(false);

  useEffect(() => {
    if (open) handledRef.current = false;
  }, [open]);
  // Clear the last note each time the sheet opens.
  const [shownFor, setShownFor] = useState(open);
  if (shownFor !== open) {
    setShownFor(open);
    if (open) setNote(null);
  }

  const handleBarcode = ({ data }: { data: string }) => {
    if (handledRef.current) return;
    const addr = extractSolAddress(data);
    if (!addr) {
      setNote('Not a Solana token or wallet QR.');
      return;
    }
    handledRef.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onClose();
    onAddress(addr);
  };

  return (
    <Sheet open={open} onClose={onClose} label={title}>
      <View style={{ gap: space[4] }}>
        <View style={{ gap: 3 }}>
          <Text style={styles.title}>{title}</Text>
          <Text variant="caption" tone="muted">
            Point at a token CA, Solana Pay QR, or wallet address.
          </Text>
        </View>

        {Platform.OS === 'web' ? (
          <View style={styles.fallback}>
            <ScanLine size={28} color={color.text.muted} strokeWidth={1.75} />
            <Text variant="bodyStrong">Camera scanner runs on Android / Seeker</Text>
            <Text variant="caption" tone="muted" align="center">
              On web, paste a token CA or wallet address directly in the search bar.
            </Text>
          </View>
        ) : !perm ? (
          <View style={styles.fallback}>
            <Text variant="caption" tone="muted">
              Checking camera permission…
            </Text>
          </View>
        ) : !perm.granted ? (
          <View style={styles.fallback}>
            <ScanLine size={28} color={color.text.primary} strokeWidth={1.75} />
            <Text variant="bodyStrong">Camera access needed</Text>
            <Text variant="caption" tone="muted" align="center">
              Allow camera access to scan token and wallet QR codes before you buy or track.
            </Text>
            <Button
              label="Allow camera"
              size="sm"
              onPress={async () => {
                if (Platform.OS === 'android') await askOrSettings(PermissionsAndroid.PERMISSIONS.CAMERA);
                const res = Platform.OS === 'android' ? await getPerm() : await requestPerm();
                if (!res.granted) toast.error('Camera permission denied');
              }}
            />
          </View>
        ) : (
          <View style={styles.camWrap}>
            <CameraView
              style={StyleSheet.absoluteFill}
              facing="back"
              barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
              onBarcodeScanned={handleBarcode}
            />
            {/* Clean targeting reticle */}
            <View pointerEvents="none" style={styles.reticleWrap}>
              <View style={styles.reticle} />
            </View>
          </View>
        )}

        {note ? (
          <Text variant="caption" tone="down" align="center">
            {note}
          </Text>
        ) : null}

        <Button label="Cancel" variant="secondary" full onPress={onClose} />
      </View>
    </Sheet>
  );
}

const styles = StyleSheet.create({
  title: { fontFamily: fontFamily.display, fontSize: 20, lineHeight: 26, letterSpacing: -0.4, color: color.text.primary },
  camWrap: {
    height: 280,
    borderRadius: radius.lg,
    overflow: 'hidden',
    backgroundColor: '#000000',
    borderWidth: 1,
    borderColor: color.border.hairline,
  },
  reticleWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  reticle: {
    width: 184,
    height: 184,
    borderRadius: 24,
    borderWidth: 2,
    borderColor: 'rgba(255,255,255,0.85)',
  },
  fallback: {
    height: 200,
    borderRadius: radius.lg,
    backgroundColor: color.bg.base,
    borderWidth: 1,
    borderColor: color.border.hairline,
    padding: space[5],
    alignItems: 'center',
    justifyContent: 'center',
    gap: space[2],
  },
});
