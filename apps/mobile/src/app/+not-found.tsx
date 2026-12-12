import { View } from 'react-native';
import { router } from 'expo-router';
import { StateView } from '@/shared/ui';
import { color } from '@/shared/theme';

export default function NotFound() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg.base, justifyContent: 'center' }}>
      <StateView
        icon="notfound"
        title="Page not found"
        body="The link may be wrong."
        action={{ label: 'Go home', onPress: () => router.replace('/home') }}
      />
    </View>
  );
}
