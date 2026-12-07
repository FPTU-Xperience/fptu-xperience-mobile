import { Redirect, useLocalSearchParams } from 'expo-router';

export default function ActivityDeepLinkRedirect() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <Redirect href={{ pathname: '/event/[id]', params: { id: String(id ?? '') } }} />;
}
