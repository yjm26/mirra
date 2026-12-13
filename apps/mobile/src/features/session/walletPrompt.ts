import { DeviceEventEmitter, NativeModules, Platform } from 'react-native';
import { create } from 'zustand';

// Seeker Connect's own "Continue in your wallet" card is turned off (patches/); the app draws it.
export type PromptKind = 'sign-in' | 'trade';
export const useWalletPrompt = create<{ open: boolean; kind: PromptKind }>(() => ({ open: false, kind: 'sign-in' }));

export function setPromptKind(kind: PromptKind) {
  useWalletPrompt.setState({ kind });
}

// Stops waiting for the wallet; the pending call then fails as cancelled.
export function cancelWalletPrompt() {
  NativeModules.SeekerConnect?.cancelPrompt?.();
}

if (Platform.OS === 'android') {
  DeviceEventEmitter.addListener('SeekerConnectPrompt', (e: { state?: string }) => {
    useWalletPrompt.setState({ open: e.state === 'started' });
  });
}
