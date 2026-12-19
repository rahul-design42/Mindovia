import { Body, go, Header, Press, Screen, T } from '@/ui/kit';
import { R, type ScreenKey } from '@/ui/routes';
import { c } from '@/ui/theme';

/** Development list: opens any screen directly. Remove before release. */
export default function AllScreens() {
  const keys = (Object.keys(R) as ScreenKey[]).filter((k) => k !== 'all');
  return (
    <Screen>
      <Header title="All screens" subtitle={`${keys.length} screens · for testing`} />
      <Body gap={0}>
        {keys.map((k) => (
          <Press key={k} onPress={() => go(k)} style={{ paddingVertical: 10, borderBottomWidth: 2, borderColor: c.line }}>
            <T w={700}>{k.replace(/([A-Z])/g, ' $1').replace(/^./, (l) => l.toUpperCase())}</T>
          </Press>
        ))}
      </Body>
    </Screen>
  );
}
