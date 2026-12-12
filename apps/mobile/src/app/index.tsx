import { Redirect } from 'expo-router';
import { useSession } from '@/features/session';

export default function Index() {
  const onboarded = useSession((s) => s.onboarded);
  return <Redirect href={onboarded ? '/home' : '/intro'} />;
}
