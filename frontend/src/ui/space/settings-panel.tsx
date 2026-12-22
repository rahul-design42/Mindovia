import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';

import api from '@/services/api';
import { type Institution, KINDS, Note, SOLO, useAction, useLoad, Waiting } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Button, Card, Col, Field, go, Link, Press, Row, T, Tabs, Tile, Toggle } from '@/ui/kit';
import { can } from '@/ui/space/shared';
import { pickPicture, PictureEditor, sendPicture } from '@/ui/pictures';
import { c } from '@/ui/theme';

/**
 * Design 44: everything an institution sets about itself. Shown on the settings screen (teachers who may change
 * settings or roles) and, for an institution account, as its Home. Rendered inside a screen's Body.
 */
export function SettingsPanel({ id }: { id: string }) {
  const { data, error, reload } = useLoad<Institution>(`/institutions/${id}`);
  const [copied, setCopied] = useState('');
  const action = useAction();
  const save = (change: object) =>
    action.run(async () => {
      try {
        await api.patch(`/institutions/${id}/settings`, change);
      } finally {
        await reload();
      }
    });
  const newCode = (type: 'S' | 'T') =>
    action.run(async () => {
      await api.post(`/institutions/${id}/invitation/regenerate`, { type });
      await reload();
    });
  const logo = useAction();
  const changeLogo = () =>
    logo.run(async () => {
      const picked = await pickPicture();
      if (!picked) return;
      await sendPicture('patch', `/institutions/${id}`, 'logo', picked);
      await reload();
    });
  const removeLogo = () =>
    logo.run(async () => {
      await api.patch(`/institutions/${id}`, { removeLogo: true });
      await reload();
    });
  const banner = useAction();
  const changeBanner = () =>
    banner.run(async () => {
      const picked = await pickPicture([3, 1]);
      if (!picked) return;
      await sendPicture('patch', `/institutions/${id}`, 'banner', picked);
      await reload();
    });
  const removeBanner = () =>
    banner.run(async () => {
      await api.patch(`/institutions/${id}`, { removeBanner: true });
      await reload();
    });
  // Someone may be here only for the roles, or only for the rest.
  const all = !!data && can(data).holds('settings');
  const kinds = [...KINDS, ['Solo', SOLO]];
  const setKind = (i: number) =>
    action.run(async () => {
      await api.patch(`/institutions/${id}`, { institutionType: kinds[i][1] });
      await reload();
    });
  const codes = [
    { type: 'S', title: 'Student join code', code: data?.studentJoinCode, bg: c.yellow },
    { type: 'T', title: 'Teacher join code', code: data?.teacherJoinCode, bg: c.green },
  ] as const;

  return (
    <>
      {!data ? (
        <Waiting error={error} retry={reload} />
      ) : !all ? (
        <RolesRow id={data._id} />
      ) : (
        <>
          {data.status !== 'Active' ? <Note icon="clock" text="These codes start working when Mindoviaa approves your institution." /> : null}
          <Note bad text={action.error} />
          <DetailsCard key={data._id} place={data} onSaved={reload} />
          <Card lift={4} gap={10}>
            <T size={17} w={800}>
              Logo
            </T>
            <PictureEditor uri={data.logo} name={data.name} what="logo" square busy={logo.busy} onPick={changeLogo} onRemove={removeLogo} />
            <Note bad text={logo.error} />
          </Card>
          <Card lift={4} gap={10}>
            <T size={17} w={800}>
              Banner
            </T>
            <PictureEditor uri={data.banner} name={data.name} what="banner" square busy={banner.busy} onPick={changeBanner} onRemove={removeBanner} />
            <Note bad text={banner.error} />
          </Card>
          {can(data).holds('roles') ? <RolesRow id={data._id} /> : null}
          {can(data).admin ? (
            <Card lift={4} gap={10}>
              <T size={17} w={800}>
                Kind
              </T>
              <Tabs
                key={data.institutionType}
                items={kinds.map((k) => k[0])}
                initial={Math.max(
                  0,
                  kinds.findIndex((k) => k[1] === data.institutionType),
                )}
                onChange={setKind}
              />
            </Card>
          ) : null}
          {codes.map((x) => (
            <Card key={x.type} bg={x.bg} lift={5} gap={4}>
              <T size={14} lh={18} w={600}>
                {x.title}
              </T>
              <Row gap={12}>
                <T size={32} lh={36} w={800} style={{ flex: 1, minWidth: 0, letterSpacing: 3.84 }}>
                  {x.code}
                </T>
                <Button
                  title={copied === x.code ? 'Copied' : 'Copy'}
                  icon={copied === x.code ? 'check' : 'copy'}
                  height={40}
                  onPress={async () => {
                    await Clipboard.setStringAsync(x.code ?? '');
                    setCopied(x.code ?? '');
                  }}
                />
              </Row>
              <Row gap={10}>
                <Link title="Make a new code" onPress={() => newCode(x.type)} />
                <T size={14} lh={18} w={600} style={{ flexShrink: 1 }}>
                  The old one stops working
                </T>
              </Row>
            </Card>
          ))}
          <Card lift={4} gap={6}>
            <T size={17} w={800}>
              Joining
            </T>
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Approve students before they join</T>
              </Col>
              <Toggle
                key={`approve-${data.settings?.studentJoining}`}
                label="Approve students before they join"
                initial={data.settings?.studentJoining !== 'Auto Approve'}
                onChange={(on) => save({ studentJoining: on ? 'Require Approval' : 'Auto Approve' })}
              />
            </Row>
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Anyone can find us and ask to join</T>
              </Col>
              <Toggle
                key={`public-${data.settings?.visibility}`}
                label="Anyone can find us and ask to join"
                initial={data.settings?.visibility !== 'Private'}
                onChange={(on) => save({ visibility: on ? 'Public' : 'Private' })}
              />
            </Row>
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Students see every class</T>
              </Col>
              <Toggle
                key={`classes-${data.settings?.showClasses}`}
                label="Students see every class"
                initial={data.settings?.showClasses !== false}
                onChange={(showClasses) => save({ showClasses })}
              />
            </Row>
          </Card>
          <Card lift={4} gap={6}>
            <T size={17} w={800}>
              Messages
            </T>
            <Row gap={12} style={{ minHeight: 44 }}>
              <Col flex>
                <T w={700}>Students under 18 can message adults of their classes</T>
              </Col>
              <Toggle
                key={`child-${data.settings?.childChat}`}
                label="Students under 18 can message adults of their classes"
                initial={data.settings?.childChat !== false}
                onChange={(childChat) => save({ childChat })}
              />
            </Row>
          </Card>
        </>
      )}
    </>
  );
}

function RolesRow({ id }: { id: string }) {
  return (
    <Press onPress={() => go('spaceRoles', { id })}>
      <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
        <Tile size={46} bg={c.purple}>
          <Icon name="key" />
        </Tile>
        <Col flex>
          <T size={17} w={700}>
            Roles and permissions
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Who may do what
          </T>
        </Col>
        <Icon name="chevron" size={20} stroke={2.5} />
      </Card>
    </Press>
  );
}

const FIELDS = [
  ['name', 'Name', 120],
  ['city', 'City', 80],
  ['director', 'Head or director', 120],
  ['description', 'About it', 1000],
  ['email', 'Contact email', 120],
  ['phone', 'Phone', 30],
  ['website', 'Website', 200],
] as const;

/** What members read on the institution's page. */
function DetailsCard({ place, onSaved }: { place: Institution; onSaved: () => Promise<void> }) {
  const [values, setValues] = useState(() => Object.fromEntries(FIELDS.map(([key]) => [key, place[key] ?? ''])) as Record<string, string>);
  const [saved, setSaved] = useState(false);
  const { busy, error, run } = useAction();
  const changed = FIELDS.some(([key]) => values[key].trim() !== (place[key] ?? ''));
  const save = () =>
    run(async () => {
      await api.patch(`/institutions/${place._id}`, values);
      await onSaved();
      setSaved(true);
    });
  return (
    <Card lift={4} gap={10}>
      <T size={17} w={800}>
        Details
      </T>
      {FIELDS.map(([key, label, max]) => (
        <Field
          key={key}
          label={label}
          value={values[key]}
          maxLength={max}
          multiline={key === 'description'}
          boxStyle={key === 'description' ? { minHeight: 84, paddingVertical: 10 } : undefined}
          autoCapitalize={key === 'email' || key === 'website' ? 'none' : undefined}
          keyboardType={key === 'email' ? 'email-address' : key === 'phone' ? 'phone-pad' : undefined}
          onChangeText={(v) => {
            setSaved(false);
            setValues({ ...values, [key]: v });
          }}
        />
      ))}
      <Note bad text={error} />
      <Button
        title={busy ? 'Saving…' : saved && !changed ? 'Saved' : 'Save details'}
        icon="check"
        bg={c.green}
        height={44}
        off={busy || !changed || !values.name.trim()}
        onPress={save}
      />
    </Card>
  );
}
