import { Redirect, useLocalSearchParams } from 'expo-router';

export default function LegacyQuestsRoute() {
  const { questId } = useLocalSearchParams<{ questId?: string }>();
  return <Redirect href={{ pathname: '/activity', params: { view: 'quests', questId } }} />;
}
