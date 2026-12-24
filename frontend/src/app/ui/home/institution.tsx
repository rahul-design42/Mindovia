import * as Clipboard from 'expo-clipboard';
import { useState } from 'react';
import { Image, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import api from '@/services/api';
import { useAuth } from '@/context/AuthContext';
import { day, Empty, type Institution, isAdmin, type Membership, Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, Menu } from '@/ui/dialog';
import { when } from '@/ui/exams';
import { Icon, type IconName } from '@/ui/icons';
import { Bell, Body, BottomNav, Button, Card, Col, Field, go, Link, Press, Row, Screen, T, Tile, Toggle, TopBar } from '@/ui/kit';
import { rupees } from '@/ui/money';
import { Avatar, pickPicture, sendPicture } from '@/ui/pictures';
import { c } from '@/ui/theme';

type FeedKind = 'member' | 'notice' | 'exam' | 'class';

type Dashboard = {
  stats: {
    totalMembers: number;
    totalTeachers: number;
    totalStudents?: number;
    newThisWeek: number;
    totalClasses?: number;
    pendingRequests: number;
  };
  oldestRequestAt: string | null;
  todayAttendance?: {
    today: string;
    holiday: string | null;
    sheetsTotal: number;
    sheetsTaken: number;
    absent: number;
  };
  academicPulse?: {
    publishedExams: number;
    upcomingExams: number;
  };
  feesSummary?: {
    thisMonth: number;
    outstanding: number;
    overdue: number;
    toConfirm: number;
  } | null;
  recentActivity?: {
    _id: string;
    kind?: FeedKind;
    label: string;
    by: string;
    at: string;
  }[];
};

const FEED_META: Record<FeedKind, { icon: IconName; bg: string }> = {
  member: { icon: 'person', bg: c.green },
  notice: { icon: 'horn', bg: c.coral },
  exam: { icon: 'file', bg: c.blue },
  class: { icon: 'grad', bg: c.purple },
};

const DETAIL_FIELDS = [
  ['name', 'Name', 120],
  ['city', 'City', 80],
  ['director', 'Head or director', 120],
  ['description', 'About it', 1000],
  ['email', 'Contact email', 120],
  ['phone', 'Phone', 30],
  ['website', 'Website', 200],
] as const;

/**
 * Institution Admin Home = Complete Command Center:
 * bright banner & logo with discreet inline edit triggers, Details popup, Roles & permissions,
 * operational pulse, join codes with regenerate, simplified joining toggles, and campus feed.
 */
export default function InstitutionHomeScreen() {
  const { user } = useAuth();
  const spaces = useLoad<Membership[]>('/institutions/memberships');
  const mine = spaces.data?.filter((m) => m.state === 'member' && isAdmin(m.role)).map((m) => m.institution) ?? [];
  const place = mine.find((i) => i.status === 'Active') ?? mine.find((i) => i.status !== 'Rejected') ?? mine[0];
  const open = place?.status === 'Active';

  const inst = useLoad<Institution>(open ? `/institutions/${place._id}` : null);
  const dash = useLoad<Dashboard>(open ? `/institutions/${place._id}/dashboard` : null);
  const [copied, setCopied] = useState<'S' | 'T' | ''>('');
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [mediaMenu, setMediaMenu] = useState<'logo' | 'banner' | null>(null);
  const [confirmRegen, setConfirmRegen] = useState<'S' | 'T' | null>(null);
  const settingAct = useAction();
  const mediaAct = useAction();
  const codeAct = useAction();

  const livePlace = inst.data ?? place;

  const copyCode = async (type: 'S' | 'T', value?: string) => {
    if (!value) return;
    await Clipboard.setStringAsync(value);
    setCopied(type);
    setTimeout(() => setCopied(''), 2000);
  };

  const regenerateCode = async (type: 'S' | 'T') => {
    if (!place) return;
    await codeAct.run(async () => {
      await api.post(`/institutions/${place._id}/invitation/regenerate`, { type });
      await Promise.all([inst.reload(), spaces.reload()]);
    });
    setConfirmRegen(null);
  };

  const saveSetting = (change: object) =>
    settingAct.run(async () => {
      try {
        await api.patch(`/institutions/${place!._id}/settings`, change);
      } finally {
        await inst.reload();
      }
    });

  const changeLogo = () =>
    mediaAct.run(async () => {
      const picked = await pickPicture();
      if (!picked) return;
      await sendPicture('patch', `/institutions/${place!._id}`, 'logo', picked);
      await Promise.all([inst.reload(), spaces.reload()]);
    });

  const removeLogo = () =>
    mediaAct.run(async () => {
      await api.patch(`/institutions/${place!._id}`, { removeLogo: true });
      await Promise.all([inst.reload(), spaces.reload()]);
    });

  const changeBanner = () =>
    mediaAct.run(async () => {
      const picked = await pickPicture([3, 1]);
      if (!picked) return;
      await sendPicture('patch', `/institutions/${place!._id}`, 'banner', picked);
      await Promise.all([inst.reload(), spaces.reload()]);
    });

  const removeBanner = () =>
    mediaAct.run(async () => {
      await api.patch(`/institutions/${place!._id}`, { removeBanner: true });
      await Promise.all([inst.reload(), spaces.reload()]);
    });

  const firstName = user?.displayName?.trim().split(/\s+/)[0] || '';
  const att = dash.data?.todayAttendance;
  const fees = dash.data?.feesSummary;
  const academic = dash.data?.academicPulse;
  const activity = dash.data?.recentActivity ?? [];
  const totalUnmarked = att && !att.holiday ? Math.max(0, att.sheetsTotal - att.sheetsTaken) : 0;
  const coverageRatio = att && att.sheetsTotal > 0 ? Math.min(1, att.sheetsTaken / att.sheetsTotal) : 0;
  const feesTotal = fees ? fees.thisMonth + fees.outstanding : 0;
  const feesRatio = feesTotal > 0 ? Math.min(1, fees!.thisMonth / feesTotal) : 0;

  return (
    <Screen>
      <TopBar eyebrow={livePlace?.institutionType || 'Institution admin'} title={firstName ? `Today, ${firstName}` : 'Overview'} right={<Bell />} />
      <Body gap={14}>
        {!spaces.data ? (
          <Waiting error={spaces.error} retry={spaces.reload} />
        ) : !place ? (
          <Empty
            icon="building"
            title="Set up your institution"
            text="Tell us about it. We check every new institution before it opens."
            action="Start"
            onPress={() => go('createInstitution')}
          />
        ) : place.status === 'Rejected' ? (
          <Empty
            icon="info"
            title="Not approved"
            text={place.reviewNote ? `Reason: ${place.reviewNote}` : 'Mindoviaa did not approve this institution.'}
            action="Send a new one"
            onPress={() => go('createInstitution')}
          />
        ) : !open ? (
          <Empty
            icon="clock"
            title={place.status === 'Pending Approval' ? 'We are checking your institution' : `This institution is ${place.status.toLowerCase()}`}
            text={
              place.status === 'Pending Approval'
                ? 'Your join codes start working once it is approved. We will email you.'
                : place.status === 'Suspended'
                  ? `${place.reviewNote ? `Reason: ${place.reviewNote}. ` : ''}Nothing in it can be used until Mindoviaa restores it.`
                  : 'New people cannot join it now.'
            }
          />
        ) : !dash.data ? (
          <Waiting error={dash.error} retry={dash.reload} />
        ) : (
          <>
            {/* Bright Banner + Overlapping Logo Hero (discreet corner edit buttons) */}
            <Card lift={4} pad={[0, 0]} gap={0} radius={22} style={{ overflow: 'hidden' }}>
              <View style={s.bannerWrap}>
                {livePlace?.banner ? (
                  <Image source={{ uri: livePlace.banner }} style={s.bannerImg} resizeMode="cover" />
                ) : (
                  <View style={s.bannerFallback}>
                    <View style={[s.bannerCircle, { top: -24, right: -16, backgroundColor: c.yellow }]} />
                    <View style={[s.bannerCircle, { bottom: -36, left: 60, width: 110, height: 110, backgroundColor: c.blue }]} />
                  </View>
                )}
                <Pressable
                  accessibilityLabel="Change banner"
                  onPress={() => (mediaAct.busy ? undefined : setMediaMenu('banner'))}
                  style={s.bannerEditBtn}
                >
                  <Icon name="pencil" size={14} color={c.ink} />
                </Pressable>
              </View>

              <View style={s.heroBody}>
                <View style={s.logoAnchor}>
                  <View style={s.logoFrame}>
                    <Avatar uri={livePlace?.logo} name={livePlace?.name ?? 'I'} size={62} bg={c.yellow} square />
                  </View>
                  <Pressable
                    accessibilityLabel="Change logo"
                    onPress={() => (mediaAct.busy ? undefined : setMediaMenu('logo'))}
                    style={s.logoEditBtn}
                  >
                    <Icon name="pencil" size={11} color={c.ink} />
                  </Pressable>
                </View>

                <Col flex gap={1} style={{ paddingTop: 6 }}>
                  <T size={19} lh={24} w={800} heading lines={1}>
                    {livePlace?.name}
                  </T>
                  <T size={13} lh={17} w={600} color={c.soft} lines={1}>
                    {[livePlace?.institutionType, livePlace?.city].filter(Boolean).join(' · ') || 'Active institution'}
                  </T>
                </Col>
              </View>
              <Note bad text={mediaAct.error} />
            </Card>

            {/* Primary Management Buttons: Details + Roles & permissions */}
            <Row gap={10}>
              <Button
                title="Details"
                icon="pencil"
                bg={c.white}
                height={44}
                flex
                onPress={() => setDetailsOpen(true)}
              />
              <Button
                title="Roles & permissions"
                icon="key"
                bg={c.purple}
                height={44}
                flex
                onPress={() => go('spaceRoles', { id: place._id })}
              />
            </Row>

            {/* Action Queue — only items requiring admin action right now */}
            {dash.data.stats.pendingRequests > 0 || (fees?.toConfirm ?? 0) > 0 || totalUnmarked > 0 ? (
              <Col gap={8}>
                <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                  NEEDS ATTENTION
                </T>
                {dash.data.stats.pendingRequests > 0 ? (
                  <Card lift={3} pad={[0, 0]} gap={0} radius={18} style={{ overflow: 'hidden' }}>
                    <Row style={{ alignItems: 'stretch' }}>
                      <View style={[s.accentBar, { backgroundColor: c.yellow }]} />
                      <Row flex gap={10} style={s.alertBody}>
                        <Col flex gap={1}>
                          <T size={14} lh={19} w={800}>
                            {`${dash.data.stats.pendingRequests} join request${dash.data.stats.pendingRequests === 1 ? '' : 's'}`}
                          </T>
                          {dash.data.oldestRequestAt ? (
                            <T size={12} lh={15} w={600} color={c.soft}>
                              {`Oldest from ${day(dash.data.oldestRequestAt)}`}
                            </T>
                          ) : null}
                        </Col>
                        <Button
                          title="Review"
                          bg={c.yellow}
                          height={36}
                          padX={14}
                          onPress={() => go('spaceSection', { id: place._id, part: 'People' })}
                        />
                      </Row>
                    </Row>
                  </Card>
                ) : null}

                {(fees?.toConfirm ?? 0) > 0 ? (
                  <Card lift={3} pad={[0, 0]} gap={0} radius={18} style={{ overflow: 'hidden' }}>
                    <Row style={{ alignItems: 'stretch' }}>
                      <View style={[s.accentBar, { backgroundColor: c.green }]} />
                      <Row flex gap={10} style={s.alertBody}>
                        <Col flex gap={1}>
                          <T size={14} lh={19} w={800}>
                            {`${fees!.toConfirm} payment${fees!.toConfirm === 1 ? '' : 's'} to verify`}
                          </T>
                          <T size={12} lh={15} w={600} color={c.soft}>
                            Waiting for confirmation
                          </T>
                        </Col>
                        <Button
                          title="Open"
                          bg={c.green}
                          height={36}
                          padX={14}
                          onPress={() => go('spaceSection', { id: place._id, part: 'Fees' })}
                        />
                      </Row>
                    </Row>
                  </Card>
                ) : null}

                {totalUnmarked > 0 ? (
                  <Card lift={3} pad={[0, 0]} gap={0} radius={18} style={{ overflow: 'hidden' }}>
                    <Row style={{ alignItems: 'stretch' }}>
                      <View style={[s.accentBar, { backgroundColor: c.coral }]} />
                      <Row flex gap={10} style={s.alertBody}>
                        <Col flex gap={1}>
                          <T size={14} lh={19} w={800}>
                            {`${totalUnmarked} attendance sheet${totalUnmarked === 1 ? '' : 's'} pending`}
                          </T>
                          <T size={12} lh={15} w={600} color={c.soft}>
                            {`${att!.sheetsTaken} of ${att!.sheetsTotal} marked today`}
                          </T>
                        </Col>
                        <Button
                          title="Check"
                          bg={c.blue}
                          height={36}
                          padX={14}
                          onPress={() => go('spaceSection', { id: place._id, part: 'Attendance' })}
                        />
                      </Row>
                    </Row>
                  </Card>
                ) : null}
              </Col>
            ) : null}

            {/* Today's Operational Coverage (no blended attendance %) */}
            {att ? (
              <Col gap={8}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
                  <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                    TODAY'S OPERATIONS
                  </T>
                  <Link title="Attendance" onPress={() => go('spaceSection', { id: place._id, part: 'Attendance' })} />
                </Row>
                <Card lift={4} pad={[14, 14]} radius={20} gap={12}>
                  {att.holiday ? (
                    <Row gap={10} style={{ alignItems: 'center' }}>
                      <Tile size={38} radius={11} bg={c.coral}>
                        <Icon name="calendar" size={18} />
                      </Tile>
                      <Col flex>
                        <T size={15} lh={20} w={800}>
                          {`Holiday · ${att.holiday}`}
                        </T>
                        <T size={12} lh={16} w={600} color={c.soft}>
                          No attendance scheduled today
                        </T>
                      </Col>
                    </Row>
                  ) : (
                    <>
                      <Row style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
                        <Row gap={6} style={{ alignItems: 'baseline' }}>
                          <T size={24} lh={28} w={800} heading>
                            {`${att.sheetsTaken}/${att.sheetsTotal}`}
                          </T>
                          <T size={13} lh={17} w={700} color={c.soft}>
                            sheets marked
                          </T>
                        </Row>
                        <T size={12} lh={15} w={800} color={totalUnmarked === 0 && att.sheetsTotal > 0 ? '#17693A' : c.soft}>
                          {att.sheetsTotal === 0 ? 'No classes yet' : totalUnmarked === 0 ? 'All complete' : `${totalUnmarked} left`}
                        </T>
                      </Row>

                      <View style={s.barTrack}>
                        <View
                          style={[
                            s.barFill,
                            {
                              width: `${Math.round(coverageRatio * 100)}%`,
                              backgroundColor: totalUnmarked === 0 && att.sheetsTotal > 0 ? c.green : c.yellow,
                            },
                          ]}
                        />
                      </View>

                      <Row gap={10}>
                        <View style={[s.pulseMini, { backgroundColor: '#E3F6EA' }]}>
                          <T size={15} lh={18} w={800} color="#17693A">
                            {att.sheetsTaken}
                          </T>
                          <T size={10} lh={13} w={700} color="#17693A">
                            Marked
                          </T>
                        </View>
                        <View style={[s.pulseMini, { backgroundColor: c.cream }]}>
                          <T size={15} lh={18} w={800} color={c.ink}>
                            {totalUnmarked}
                          </T>
                          <T size={10} lh={13} w={700} color={c.soft}>
                            Pending
                          </T>
                        </View>
                        <View style={[s.pulseMini, { backgroundColor: att.absent > 0 ? '#FFE1DC' : c.cream }]}>
                          <T size={15} lh={18} w={800} color={att.absent > 0 ? '#B42318' : c.ink}>
                            {att.absent}
                          </T>
                          <T size={10} lh={13} w={700} color={att.absent > 0 ? '#B42318' : c.soft}>
                            Absent today
                          </T>
                        </View>
                      </Row>
                    </>
                  )}
                </Card>
              </Col>
            ) : null}

            {/* Academic Pulse */}
            {academic ? (
              <Col gap={8}>
                <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                  ACADEMIC PULSE
                </T>
                <Row gap={10}>
                  <Press onPress={() => go('spaceSection', { id: place._id, part: 'Classes' })} style={{ flex: 1 }}>
                    <Card lift={3} pad={[12, 10]} radius={18} gap={2} style={{ alignItems: 'center' }}>
                      <T size={20} lh={24} w={800} heading>
                        {dash.data.stats.totalClasses ?? 0}
                      </T>
                      <T size={11} lh={14} w={700} color={c.soft}>
                        Classes
                      </T>
                    </Card>
                  </Press>
                  <Press onPress={() => go('spaceSection', { id: place._id, part: 'Exams' })} style={{ flex: 1 }}>
                    <Card lift={3} pad={[12, 10]} radius={18} gap={2} style={{ alignItems: 'center' }}>
                      <T size={20} lh={24} w={800} heading>
                        {academic.publishedExams}
                      </T>
                      <T size={11} lh={14} w={700} color={c.soft}>
                        Exams
                      </T>
                    </Card>
                  </Press>
                  <Press onPress={() => go('spaceSection', { id: place._id, part: 'Exams' })} style={{ flex: 1 }}>
                    <Card lift={3} pad={[12, 10]} radius={18} gap={2} style={{ alignItems: 'center', backgroundColor: academic.upcomingExams > 0 ? '#FFF8D6' : c.white }}>
                      <T size={20} lh={24} w={800} heading>
                        {academic.upcomingExams}
                      </T>
                      <T size={11} lh={14} w={700} color={c.soft}>
                        Upcoming
                      </T>
                    </Card>
                  </Press>
                </Row>
              </Col>
            ) : null}

            {/* Financial Health Snapshot */}
            {fees ? (
              <Col gap={8}>
                <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
                  <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                    FEES HEALTH
                  </T>
                  <Link title="View fees" onPress={() => go('spaceSection', { id: place._id, part: 'Fees' })} />
                </Row>
                <Card lift={3} pad={[12, 14]} radius={18} gap={10}>
                  <Row gap={10}>
                    <Col flex gap={2}>
                      <T size={11} lh={14} w={700} color="#17693A">
                        Collected (month)
                      </T>
                      <T size={20} lh={24} w={800} color="#17693A" heading>
                        {rupees(fees.thisMonth)}
                      </T>
                    </Col>
                    <Col flex gap={2} style={{ alignItems: 'flex-end' }}>
                      <T size={11} lh={14} w={700} color={fees.overdue > 0 ? '#B42318' : c.soft}>
                        {fees.overdue > 0 ? 'Overdue' : 'Outstanding'}
                      </T>
                      <T size={20} lh={24} w={800} color={fees.overdue > 0 ? '#B42318' : c.ink} heading>
                        {rupees(fees.overdue > 0 ? fees.overdue : fees.outstanding)}
                      </T>
                    </Col>
                  </Row>
                  {feesTotal > 0 ? (
                    <View style={s.barTrack}>
                      <View style={[s.barFill, { width: `${Math.round(feesRatio * 100)}%`, backgroundColor: c.green }]} />
                    </View>
                  ) : null}
                </Card>
              </Col>
            ) : null}

            {/* Join Codes (with Copy & Change code) */}
            <Col gap={8}>
              <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 2 }}>
                <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                  JOIN CODES
                </T>
                {dash.data.stats.newThisWeek > 0 ? (
                  <T size={11} lh={14} w={800} color="#17693A">
                    {`+${dash.data.stats.newThisWeek} joined this week`}
                  </T>
                ) : null}
              </Row>
              <Note bad text={codeAct.error} />
              <Row gap={10}>
                {livePlace?.studentJoinCode ? (
                  <Card lift={3} pad={[10, 12]} radius={16} gap={6} bg={copied === 'S' ? '#E3F6EA' : c.yellow} style={{ flex: 1 }}>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <T size={11} lh={14} w={700}>
                        Student
                      </T>
                      <Pressable onPress={() => void copyCode('S', livePlace.studentJoinCode)}>
                        <Icon name={copied === 'S' ? 'check' : 'copy'} size={15} color={copied === 'S' ? '#17693A' : c.ink} />
                      </Pressable>
                    </Row>
                    <T size={17} lh={22} w={800} style={{ letterSpacing: 1.5 }} lines={1}>
                      {livePlace.studentJoinCode}
                    </T>
                    <Link title="Change code" onPress={() => setConfirmRegen('S')} style={{ alignSelf: 'flex-start' }} />
                  </Card>
                ) : null}
                {livePlace?.teacherJoinCode ? (
                  <Card lift={3} pad={[10, 12]} radius={16} gap={6} bg={copied === 'T' ? '#E3F6EA' : c.green} style={{ flex: 1 }}>
                    <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
                      <T size={11} lh={14} w={700}>
                        Teacher
                      </T>
                      <Pressable onPress={() => void copyCode('T', livePlace.teacherJoinCode)}>
                        <Icon name={copied === 'T' ? 'check' : 'copy'} size={15} color={copied === 'T' ? '#17693A' : c.ink} />
                      </Pressable>
                    </Row>
                    <T size={17} lh={22} w={800} style={{ letterSpacing: 1.5 }} lines={1}>
                      {livePlace.teacherJoinCode}
                    </T>
                    <Link title="Change code" onPress={() => setConfirmRegen('T')} style={{ alignSelf: 'flex-start' }} />
                  </Card>
                ) : null}
              </Row>
            </Col>

            {/* Joining Settings: Approve students + Public only */}
            {inst.data ? (
              <Col gap={8}>
                <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                  JOINING
                </T>
                <Card lift={3} pad={[6, 14]} radius={18} gap={4}>
                  <Note bad text={settingAct.error} />
                  <Row gap={12} style={{ minHeight: 46, alignItems: 'center' }}>
                    <Col flex>
                      <T size={15} w={700}>
                        Approve students
                      </T>
                    </Col>
                    <Toggle
                      key={`approve-${inst.data.settings?.studentJoining}`}
                      label="Approve students"
                      initial={inst.data.settings?.studentJoining !== 'Auto Approve'}
                      onChange={(on) => saveSetting({ studentJoining: on ? 'Require Approval' : 'Auto Approve' })}
                    />
                  </Row>
                  <View style={s.hairline} />
                  <Row gap={12} style={{ minHeight: 46, alignItems: 'center' }}>
                    <Col flex>
                      <T size={15} w={700}>
                        Public
                      </T>
                    </Col>
                    <Toggle
                      key={`public-${inst.data.settings?.visibility}`}
                      label="Public"
                      initial={inst.data.settings?.visibility !== 'Private'}
                      onChange={(on) => saveSetting({ visibility: on ? 'Public' : 'Private' })}
                    />
                  </Row>
                </Card>
              </Col>
            ) : null}

            {/* Curated Campus Feed (real people & academic events only) */}
            {activity.length ? (
              <Col gap={8}>
                <T size={11} lh={14} w={800} color={c.soft} style={s.eyebrow}>
                  CAMPUS FEED
                </T>
                <Card lift={3} pad={[4, 14]} radius={20} gap={0}>
                  {activity.map((item, idx) => {
                    const meta = FEED_META[item.kind ?? 'class'];
                    return (
                      <Row
                        key={item._id}
                        gap={10}
                        style={[s.activityRow, idx < activity.length - 1 && s.activityDivider]}
                      >
                        <Tile size={32} radius={10} bg={meta.bg}>
                          <Icon name={meta.icon} size={15} />
                        </Tile>
                        <Col flex gap={1}>
                          <T size={13} lh={17} w={700} lines={1}>
                            {item.label}
                          </T>
                          <T size={11} lh={14} w={600} color={c.soft} lines={1}>
                            {[item.by, when(item.at)].filter(Boolean).join(' · ')}
                          </T>
                        </Col>
                      </Row>
                    );
                  })}
                </Card>
              </Col>
            ) : null}
          </>
        )}
      </Body>

      {/* Details Edit Popup */}
      {livePlace ? (
        <DetailsModal
          open={detailsOpen}
          place={livePlace}
          onClose={() => setDetailsOpen(false)}
          onSaved={async () => {
            await Promise.all([inst.reload(), spaces.reload()]);
            setDetailsOpen(false);
          }}
        />
      ) : null}

      {/* Logo / Banner Quick Menu */}
      <Menu
        open={mediaMenu !== null}
        title={mediaMenu === 'banner' ? 'Institution banner' : 'Institution logo'}
        onClose={() => setMediaMenu(null)}
        items={
          mediaMenu === 'banner'
            ? [
                { title: 'Change banner', icon: 'pencil' as IconName, onPress: () => void changeBanner() },
                ...(livePlace?.banner ? [{ title: 'Remove banner', icon: 'trash' as IconName, bad: true, onPress: () => void removeBanner() }] : []),
              ]
            : [
                { title: 'Change logo', icon: 'pencil' as IconName, onPress: () => void changeLogo() },
                ...(livePlace?.logo ? [{ title: 'Remove logo', icon: 'trash' as IconName, bad: true, onPress: () => void removeLogo() }] : []),
              ]
        }
      />

      {/* Confirm Regenerate Code */}
      <Confirm
        open={confirmRegen !== null}
        title={confirmRegen === 'S' ? 'Change student code?' : 'Change teacher code?'}
        text="The old code will stop working immediately."
        yes={codeAct.busy ? 'Changing…' : 'Change code'}
        busy={codeAct.busy}
        onYes={() => void regenerateCode(confirmRegen!)}
        onNo={() => setConfirmRegen(null)}
      />

      <BottomNav active="Home" />
    </Screen>
  );
}

function DetailsModal({
  open,
  place,
  onClose,
  onSaved,
}: {
  open: boolean;
  place: Institution;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [values, setValues] = useState(
    () => Object.fromEntries(DETAIL_FIELDS.map(([key]) => [key, place[key] ?? ''])) as Record<string, string>,
  );
  const { busy, error, run } = useAction();
  const changed = DETAIL_FIELDS.some(([key]) => values[key].trim() !== (place[key] ?? ''));

  const save = () =>
    run(async () => {
      await api.patch(`/institutions/${place._id}`, values);
      await onSaved();
    });

  return (
    <Modal visible={open} transparent animationType="fade" statusBarTranslucent onRequestClose={() => (busy ? undefined : onClose())}>
      <Pressable
        accessible={false}
        style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 18 }}
        onPress={() => (busy ? undefined : onClose())}
      >
        <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', maxWidth: 440, alignSelf: 'center', maxHeight: '88%' }}>
          <Pressable accessible={false}>
            <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
              <Card lift={6} pad={[18, 18]} gap={10}>
                <T size={20} lh={26} w={800} heading>
                  Institution details
                </T>
                {DETAIL_FIELDS.map(([key, label, max]) => (
                  <Field
                    key={key}
                    label={label}
                    value={values[key]}
                    maxLength={max}
                    multiline={key === 'description'}
                    boxStyle={key === 'description' ? { minHeight: 80, paddingVertical: 10 } : undefined}
                    autoCapitalize={key === 'email' || key === 'website' ? 'none' : undefined}
                    keyboardType={key === 'email' ? 'email-address' : key === 'phone' ? 'phone-pad' : undefined}
                    onChangeText={(v) => setValues({ ...values, [key]: v })}
                  />
                ))}
                <Note bad text={error} />
                <Row gap={10}>
                  <Button title="Cancel" height={44} flex off={busy} onPress={onClose} />
                  <Button
                    title={busy ? 'Saving…' : 'Save details'}
                    icon="check"
                    bg={c.green}
                    height={44}
                    flex
                    off={busy || !changed || !values.name.trim()}
                    onPress={save}
                  />
                </Row>
              </Card>
            </ScrollView>
          </Pressable>
        </KeyboardAvoidingView>
      </Pressable>
    </Modal>
  );
}

const s = StyleSheet.create({
  eyebrow: {
    letterSpacing: 1.1,
    paddingHorizontal: 2,
  },
  bannerWrap: {
    height: 132,
    width: '100%',
    backgroundColor: '#FFF3B0',
    position: 'relative',
    overflow: 'hidden',
  },
  bannerImg: {
    width: '100%',
    height: '100%',
  },
  bannerFallback: {
    flex: 1,
    backgroundColor: '#FFF6CC',
    position: 'relative',
  },
  bannerCircle: {
    position: 'absolute',
    width: 140,
    height: 140,
    borderRadius: 70,
    opacity: 0.75,
  },
  bannerEditBtn: {
    position: 'absolute',
    right: 10,
    bottom: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: 'rgba(255,255,255,0.92)',
    borderWidth: 1.5,
    borderColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  heroBody: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 14,
    paddingBottom: 14,
    paddingTop: 4,
    backgroundColor: c.white,
  },
  logoAnchor: {
    marginTop: -34,
    position: 'relative',
  },
  logoFrame: {
    borderRadius: 18,
    borderWidth: 3,
    borderColor: c.white,
    backgroundColor: c.white,
    overflow: 'hidden',
  },
  logoEditBtn: {
    position: 'absolute',
    right: -4,
    bottom: -4,
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: c.yellow,
    borderWidth: 1.5,
    borderColor: c.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accentBar: {
    width: 5,
  },
  alertBody: {
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
  },
  barTrack: {
    height: 10,
    borderRadius: 999,
    backgroundColor: c.cream,
    borderWidth: 1.5,
    borderColor: c.ink,
    overflow: 'hidden',
  },
  barFill: {
    height: '100%',
    borderRadius: 999,
  },
  pulseMini: {
    flex: 1,
    borderRadius: 12,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: c.line,
  },
  hairline: {
    height: 1,
    backgroundColor: c.line,
  },
  activityRow: {
    paddingVertical: 10,
    alignItems: 'center',
  },
  activityDivider: {
    borderBottomWidth: 1,
    borderColor: c.line,
  },
});
