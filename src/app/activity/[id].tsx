import { Redirect, useLocalSearchParams } from 'expo-router';

export default function ActivityDeepLinkRedirect() {
  const { id, tab } = useLocalSearchParams<{ id: string; tab?: string }>();
  return <Redirect href={{ pathname: '/event/[id]', params: { id: String(id ?? ''), ...(tab ? { tab } : {}) } }} />;
}
