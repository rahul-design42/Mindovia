import Constants from 'expo-constants';
import { useEffect, useState } from 'react';
import { Linking, Modal, Pressable, StyleSheet, View } from 'react-native';

import api from '@/services/api';
import { Icon } from './icons';
import { Button, Card, Col, Row, T, Tile } from './kit';
import { c } from './theme';
import { web } from './wide';

type VersionInfo = {
  latestVersion: string | null;
  downloadUrl: string;
  forceUpdate: boolean;
  notes: string;
  updateAvailable: boolean;
};

/**
 * Checks Firestore (via GET /api/app/version) on native app launch.
 * Shows a clean Mindoviaa-themed prompt when a newer APK is published in Firebase.
 */
export function UpdatePrompt() {
  const [info, setInfo] = useState<VersionInfo | null>(null);
  const [dismissed, setDismissed] = useState(false);

  const currentVersion = Constants.expoConfig?.version ?? '1.0.0';

  useEffect(() => {
    if (web) return;
    let active = true;
    api
      .get('/app/version', { params: { version: currentVersion } })
      .then((res) => {
        const data: VersionInfo | undefined = res.data?.data;
        if (active && data?.updateAvailable && data.downloadUrl) {
          setInfo(data);
        }
      })
      .catch(() => {
        // Silent: never block app startup if the version check fails.
      });
    return () => {
      active = false;
    };
  }, [currentVersion]);

  if (web || !info || (dismissed && !info.forceUpdate)) return null;

  const openDownload = () => {
    void Linking.openURL(info.downloadUrl).catch(() => {});
  };

  return (
    <Modal
      visible
      transparent
      animationType="fade"
      statusBarTranslucent
      onRequestClose={() => (info.forceUpdate ? undefined : setDismissed(true))}
    >
      <Pressable
        accessible={false}
        style={s.back}
        onPress={info.forceUpdate ? undefined : () => setDismissed(true)}
      >
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[20, 18]} gap={12}>
            <Row gap={12} style={{ alignItems: 'center' }}>
              <Tile size={46} radius={14} bg={c.yellow}>
                <Icon name="download" size={22} />
              </Tile>
              <Col flex gap={2}>
                <T size={20} lh={24} w={800} heading>
                  Update available
                </T>
                <T size={13} lh={17} w={700} color={c.soft}>
                  {`v${currentVersion} → v${info.latestVersion}`}
                </T>
              </Col>
            </Row>

            <T size={15} lh={21} w={600} color={c.ink}>
              {info.notes || 'A newer version of Mindoviaa is ready to download and install.'}
            </T>

            <View style={{ height: 2 }} />
            <Row gap={10}>
              {!info.forceUpdate ? (
                <Button title="Later" height={46} flex onPress={() => setDismissed(true)} />
              ) : null}
              <Button title="Download & install" icon="download" bg={c.green} height={46} flex onPress={openDownload} />
            </Row>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(26,26,26,0.5)', justifyContent: 'center', padding: 24 },
  box: { width: '100%', maxWidth: 420, alignSelf: 'center' },
});
