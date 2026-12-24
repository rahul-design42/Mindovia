import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { useAuth } from '@/context/AuthContext';
import { Empty, isAdmin, type Membership, Note, useLoad, Waiting } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Body, BottomNav, Card, Col, go, Header, IconButton, Press, Row, Screen, T, Tag, Tile, TopBar } from '@/ui/kit';
import { rupees } from '@/ui/money';
import { Avatar } from '@/ui/pictures';
import { useOverview } from '@/ui/space/overview';
import { PrivacyTag, SpaceFacts } from '@/ui/space/admin-spaces';
import { can, isShut, type Space } from '@/ui/space/shared';
import { type Part, partLink, tilesOf } from '@/ui/space/tiles';
import { c } from '@/ui/theme';
import { Split, useWide } from '@/ui/wide';

const PRIMARY_PARTS = new Set<string>(['Classes', 'Exams', 'Attendance', 'Fees']);

/**
 * Institution Home dashboard: clean identity hero with live KPI strip, action alerts,
 * balanced primary workspace grid + secondary utility strip, and refined updates feed.
 */
export default function SpaceScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const { user } = useAuth();
  const asTab = !params.id && user?.globalRole === 'Institution Admin';
  const own = useLoad<Membership[]>(asTab ? '/institutions/memberships' : null);
  const id = params.id ?? own.data?.find((m) => m.state === 'member' && isAdmin(m.role))?.institution._id;
  const { data: found, error, viewing, reload } = useLoad<Space>(id ? `/learning/space/${id}` : null);
  const data = found && { ...found, viewing };

  const kind = data ? [data.institutionType, data.city].filter(Boolean).join(' · ') : undefined;
  const shut = !!data && isShut(data) && !viewing;
  const gear = viewing ? (
    <IconButton icon="gear" label="Manage this space" onPress={() => go('adminInstitution', { id: id! })} />
  ) : data && !shut && !asTab && (can(data).holds('settings') || can(data).holds('roles')) ? (
    <IconButton icon="gear" label="Institution settings" onPress={() => go('spaceSettings', { id: data._id })} />
  ) : undefined;
  const news = useOverview(shut ? null : data);
  const missing = asTab && own.data && !id;
  const allTiles = data ? tilesOf(data).filter((t) => !shut || t.title === 'About') : [];
  const primaryTiles = allTiles.filter((t) => PRIMARY_PARTS.has(t.title));
  const secondaryTiles = allTiles.filter((t) => !PRIMARY_PARTS.has(t.title));
  const open = (title: Part | 'About') => go(...partLink(data!._id, title));

  const wide = useWide();
  const isStudent = data ? can(data).student : false;
  const roleLabel = data ? data.myTitle || (data.myRole === 'Institution Admin' ? 'Admin' : data.myRole || '') : '';

  const alerts: { label: string; bg: string; target: Part }[] = data && !shut
    ? [
        ...(data.waiting ? [{ label: `${data.waiting} join request${data.waiting === 1 ? '' : 's'}`, bg: c.yellow, target: 'People' as Part }] : []),
        ...(data.attendance?.toTake ? [{ label: `${data.attendance.toTake} attendance pending`, bg: c.blue, target: 'Attendance' as Part }] : []),
        ...(data.fees?.toConfirm ? [{ label: `${data.fees.toConfirm} payment${data.fees.toConfirm === 1 ? '' : 's'} to verify`, bg: c.green, target: 'Fees' as Part }] : []),
        ...(data.fees?.overdue ? [{ label: 'Fees overdue', bg: c.coral, target: 'Fees' as Part }] : []),
        ...(data.attendance?.low ? [{ label: 'Attendance low', bg: c.coral, target: 'Attendance' as Part }] : []),
      ]
    : [];

  const workspace = data ? (
    <Col gap={14}>
      {primaryTiles.length ? (
        <Col gap={8}>
          <T size={11} lh={14} w={800} color={c.soft} style={s.sectionLabel}>
            WORKSPACE
          </T>
          <View style={s.primaryGrid}>
            {primaryTiles.map((t) => (
              <Press
                key={t.title}
                label={t.title}
                onPress={() => open(t.title)}
                style={{ width: wide ? '48.5%' : '48%' }}
              >
                <Card lift={3} pad={[12, 12]} gap={10} radius={18} style={s.primaryCard}>
                  <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                    <Tile size={38} radius={12} bg={t.bg}>
                      <Icon name={t.icon} size={19} />
                    </Tile>
                    {t.badge ? (
                      <View style={s.badgeDot}>
                        <T size={10} lh={12} w={800} color={c.white} lines={1}>
                          {t.badge}
                        </T>
                      </View>
                    ) : (
                      <Icon name="chevron" size={16} stroke={2.4} color={c.soft} />
                    )}
                  </Row>
                  <Col gap={1}>
                    <T size={15} lh={19} w={800} lines={1}>
                      {t.title}
                    </T>
                    <T size={12} lh={16} w={600} color={c.soft} lines={1}>
                      {t.note}
                    </T>
                  </Col>
                </Card>
              </Press>
            ))}
          </View>
        </Col>
      ) : null}

      {secondaryTiles.length ? (
        <Col gap={8}>
          <T size={11} lh={14} w={800} color={c.soft} style={s.sectionLabel}>
            QUICK ACCESS
          </T>
          <Row gap={10}>
            {secondaryTiles.map((t) => (
              <Press
                key={t.title}
                label={t.title}
                onPress={() => open(t.title)}
                style={{ flex: 1 }}
              >
                <Card lift={3} pad={[12, 8]} gap={6} radius={18} style={s.quickCard}>
                  <View style={{ position: 'relative' }}>
                    <Tile size={38} radius={12} bg={t.bg}>
                      <Icon name={t.icon} size={18} />
                    </Tile>
                    {t.badge ? <View style={s.notifDot} /> : null}
                  </View>
                  <T size={13} lh={16} w={800} lines={1} center>
                    {t.title}
                  </T>
                </Card>
              </Press>
            ))}
          </Row>
        </Col>
      ) : null}
    </Col>
  ) : null;

  return (
    <Screen size="page">
      {asTab ? (
        <TopBar eyebrow={kind ?? 'Your institution'} title={data?.name ?? 'Institution'} right={gear} />
      ) : (
        <Header title={data?.name ?? 'Institution'} subtitle={kind} right={gear} />
      )}
      <Body gap={14}>
        {missing ? (
          <Empty icon="building" title="No institution yet" text="This account has no institution. Set one up from Home." />
        ) : !data ? (
          <Waiting
            error={own.error ?? (id || asTab ? error : 'Open an institution from the Learn tab.')}
            retry={() => {
              void own.reload();
              void reload();
            }}
          />
        ) : (
          <>
            {data.status === 'Pending Approval' ? (
              <Note icon="clock" text="Mindoviaa is checking this institution. It opens once it is approved." />
            ) : null}
            {data.status === 'Suspended' ? (
              <Note
                bad
                text={data.reviewNote ? `Mindoviaa suspended this institution: ${data.reviewNote}` : 'Mindoviaa has suspended this institution.'}
              />
            ) : null}
            {data.status === 'Rejected' ? (
              <Note bad text={data.reviewNote ? `Not approved: ${data.reviewNote}` : 'Mindoviaa did not approve this institution.'} />
            ) : null}
            {isShut(data) && data.status !== 'Suspended' && data.status !== 'Rejected' ? <Note bad text="This institution has closed." /> : null}

            {/* Identity Hero Card with integrated KPI Strip */}
            <Card lift={4} pad={[0, 0]} gap={0} radius={22} style={{ overflow: 'hidden' }}>
              <Row gap={12} style={s.heroTop}>
                <Avatar uri={data.logo} name={data.name} size={52} bg={c.yellow} square />
                <Col flex gap={2}>
                  <T size={19} lh={24} w={800} heading lines={1}>
                    {data.name}
                  </T>
                  <T size={13} lh={17} w={600} color={c.soft} lines={1}>
                    {kind || 'Active workspace'}
                  </T>
                </Col>
                {viewing ? (
                  <PrivacyTag secret={data.settings?.visibility === 'Private'} />
                ) : roleLabel ? (
                  <Tag title={roleLabel} bg={c.cream} />
                ) : null}
              </Row>

              {!shut ? (
                <Row style={s.kpiRow}>
                  {isStudent ? (
                    <>
                      <View style={s.kpiCell}>
                        <T size={18} lh={22} w={800} color={data.attendance?.low ? c.bad : c.ink}>
                          {data.attendance?.percent === null || data.attendance?.percent === undefined
                            ? '–'
                            : `${data.attendance.percent}%`}
                        </T>
                        <T size={11} lh={14} w={700} color={c.soft}>
                          Attendance
                        </T>
                      </View>
                      <View style={[s.kpiCell, s.kpiDivider]}>
                        <T size={18} lh={22} w={800}>
                          {data.stats.classes}
                        </T>
                        <T size={11} lh={14} w={700} color={c.soft}>
                          Classes
                        </T>
                      </View>
                      <View style={[s.kpiCell, s.kpiDivider]}>
                        <T size={18} lh={22} w={800} color={data.fees?.overdue ? c.bad : c.ink}>
                          {data.fees?.outstanding ? rupees(data.fees.outstanding) : 'Paid'}
                        </T>
                        <T size={11} lh={14} w={700} color={c.soft}>
                          Fees
                        </T>
                      </View>
                    </>
                  ) : (
                    <>
                      <View style={s.kpiCell}>
                        <T size={18} lh={22} w={800}>
                          {data.stats.classes}
                        </T>
                        <T size={11} lh={14} w={700} color={c.soft}>
                          Classes
                        </T>
                      </View>
                      <View style={[s.kpiCell, s.kpiDivider]}>
                        <T size={18} lh={22} w={800}>
                          {data.stats.teachers}
                        </T>
                        <T size={11} lh={14} w={700} color={c.soft}>
                          Teachers
                        </T>
                      </View>
                      <View style={[s.kpiCell, s.kpiDivider]}>
                        <T size={18} lh={22} w={800}>
                          {data.stats.students}
                        </T>
                        <T size={11} lh={14} w={700} color={c.soft}>
                          Students
                        </T>
                      </View>
                    </>
                  )}
                </Row>
              ) : null}
            </Card>

            {/* Compact Needs-Attention Strip (only when actionable items exist) */}
            {alerts.length ? (
              <Row gap={8} style={{ flexWrap: 'wrap' }}>
                {alerts.map((a) => (
                  <Press key={a.label} onPress={() => open(a.target)}>
                    <View style={[s.alertPill, { backgroundColor: a.bg }]}>
                      <View style={s.alertDot} />
                      <T size={12} lh={15} w={800}>
                        {a.label}
                      </T>
                      <Icon name="chevron" size={13} stroke={2.5} />
                    </View>
                  </Press>
                ))}
              </Row>
            ) : null}

            <Split
              width={300}
              gap={16}
              main={workspace}
              side={viewing ? <>{news}<SpaceFacts space={data} /></> : news}
            />
          </>
        )}
      </Body>
      {asTab ? <BottomNav active="Learn" /> : null}
    </Screen>
  );
}

const s = StyleSheet.create({
  heroTop: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 14,
    backgroundColor: c.white,
  },
  kpiRow: {
    borderTopWidth: 1.5,
    borderColor: c.line,
    backgroundColor: c.cream,
    paddingVertical: 10,
  },
  kpiCell: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  kpiDivider: {
    borderLeftWidth: 1,
    borderColor: c.line,
  },
  sectionLabel: {
    letterSpacing: 1.1,
    paddingHorizontal: 2,
  },
  primaryGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  primaryCard: {
    minHeight: 104,
    justifyContent: 'space-between',
  },
  badgeDot: {
    backgroundColor: c.bad,
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderWidth: 1.5,
    borderColor: c.ink,
  },
  quickCard: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 82,
  },
  notifDot: {
    position: 'absolute',
    top: -3,
    right: -3,
    width: 11,
    height: 11,
    borderRadius: 6,
    backgroundColor: c.bad,
    borderWidth: 1.5,
    borderColor: c.white,
  },
  alertPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: c.ink,
  },
  alertDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: c.ink,
  },
});
