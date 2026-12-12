import { View } from 'react-native';
import { router } from 'expo-router';
import { SearchX } from 'lucide-react-native';
import { StateView } from '@/shared/ui';
import { color } from '@/shared/theme';

export default function NotFound() {
  return (
    <View style={{ flex: 1, backgroundColor: color.bg.base, justifyContent: 'center' }}>
      <StateView
        icon={<SearchX color={color.text.secondary} size={28} strokeWidth={1.5} />}
        title="This page doesn’t exist"
        body="This page doesn’t exist."
        action={{ label: 'Go home', onPress: () => router.replace('/home') }}
      />
    </View>
  );
}
