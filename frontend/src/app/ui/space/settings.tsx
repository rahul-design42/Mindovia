import { useLocalSearchParams } from 'expo-router';

import { Waiting } from '@/ui/data';
import { Body, Header, Screen } from '@/ui/kit';
import { SettingsPanel } from '@/ui/space/settings-panel';

/** Institution settings, for a teacher whose role allows them. An institution account has the same on its Home. */
export default function SpaceSettingsScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return (
    <Screen>
      <Header title="Institution settings" />
      <Body>{id ? <SettingsPanel id={id} /> : <Waiting error="Open an institution from the Learn tab." retry={() => {}} />}</Body>
    </Screen>
  );
}
