import { useMemo, useRef, useState } from 'react';
import { PanResponder, Pressable, ScrollView, View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { when } from '@/ui/exams';
import { CheckLine } from '@/ui/inputs';
import { Button, Card, Chips, Col, Field, go, IconButton, Link, Press, Row, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';
import { FORM, Grid } from '@/ui/wide';
import { dayKey } from '@/ui/when';

import { can, Quiet, type Space } from './shared';

export type CalendarEvent = {
  _id: string;
  title: string;
  description: string;
  eventType: string;
  date: string;
  recurringYearly?: boolean;
  visibility?: 'Institution-wide' | 'Specific-Classes' | 'Personal' | string;
  personal?: boolean;
  targetClasses?: { _id: string; name: string }[];
  mine: boolean;
  canPostShared?: boolean;
  calendarPosting?: 'admins' | 'staff' | 'everyone';
  calendarPostingRoles?: string[];
};
type SpaceExam = { _id: string; title: string; startAt: string | null; state: string };
type ClassOption = { _id: string; name: string };
type RoleInfo = { _id: string; name: string; builtIn?: string };
type MemberInfo = { role: string; roleId?: string; userId?: { _id: string } };

const KINDS: [string, string][] = [
  ['Class', 'Lecture'],
  ['Exam', 'Exam'],
  ['Deadline', 'Deadline'],
  ['Holiday', 'Holiday'],
  ['Event', 'Workshop'],
  ['Birthday', 'Birthday'],
  ['Other', 'Notice'],
];
const TINT: Record<string, string> = {
  Lecture: c.blue,
  Exam: c.purple,
  Deadline: c.coral,
  Holiday: c.green,
  Workshop: c.yellow,
  Birthday: c.coral,
  Notice: c.white,
};
const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const kindName = (type: string) => KINDS.find((k) => k[1] === type)?.[0] ?? type;

export const upcoming = <T extends { date: string }>(events: T[]) => {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  return events.filter((e) => new Date(e.date) >= start).sort((a, b) => a.date.localeCompare(b.date));
};

const pad2 = (n: number) => String(n).padStart(2, '0');
const formatTime24 = (hour24: number, minute: number, second: number) => `${pad2(hour24)}:${pad2(minute)}:${pad2(second)}`;

const ITEM_H = 38;
/** Scrollable wheel column for selecting a number (snap-to-row). */
function WheelColumn({
  label,
  max,
  value,
  onChange,
}: {
  label: string;
  max: number;
  value: number;
  onChange: (n: number) => void;
}) {
  const values = useMemo(() => Array.from({ length: max + 1 }, (_, i) => i), [max]);
  const scrollRef = useRef<ScrollView>(null);
  return (
    <Col gap={4} style={{ flex: 1, alignItems: 'center' }}>
      <T size={12} lh={16} w={700} color={c.soft}>
        {label}
      </T>
      <View
        style={{
          width: '100%',
          height: ITEM_H * 3,
          borderRadius: 14,
          borderWidth: 2,
          borderColor: c.ink,
          backgroundColor: c.white,
          overflow: 'hidden',
        }}
      >
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: ITEM_H,
            height: ITEM_H,
            backgroundColor: c.yellow,
            borderTopWidth: 1.5,
            borderBottomWidth: 1.5,
            borderColor: c.ink,
          }}
        />
        <ScrollView
          ref={scrollRef}
          nestedScrollEnabled
          showsVerticalScrollIndicator={false}
          snapToInterval={ITEM_H}
          decelerationRate="fast"
          contentContainerStyle={{ paddingVertical: ITEM_H }}
          contentOffset={{ x: 0, y: value * ITEM_H }}
          onMomentumScrollEnd={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
            onChange(Math.max(0, Math.min(max, idx)));
          }}
          onScrollEndDrag={(e) => {
            const idx = Math.round(e.nativeEvent.contentOffset.y / ITEM_H);
            onChange(Math.max(0, Math.min(max, idx)));
          }}
        >
          {values.map((n) => {
            const active = n === value;
            return (
              <Pressable
                key={n}
                onPress={() => {
                  onChange(n);
                  scrollRef.current?.scrollTo({ y: n * ITEM_H, animated: true });
                }}
                style={{ height: ITEM_H, alignItems: 'center', justifyContent: 'center' }}
              >
                <T size={active ? 20 : 15} lh={24} w={active ? 800 : 600} color={active ? c.ink : c.soft}>
                  {pad2(n)}
                </T>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    </Col>
  );
}

export function EventRow({
  title,
  at,
  note,
  bg = c.blue,
  tags,
  right,
  onPress,
}: {
  title: string;
  at: string;
  note: string;
  bg?: string;
  tags?: string[];
  right?: React.ReactNode;
  onPress?: () => void;
}) {
  const d = new Date(at);
  return (
    <Row gap={12} style={{ alignItems: 'center' }}>
      <Press row gap={12} onPress={onPress} disabled={!onPress} style={{ flex: 1 }}>
        <Tile size={48} bg={bg}>
          <T size={11} lh={13} w={800}>
            {d.toLocaleDateString('en-IN', { weekday: 'short' }).toUpperCase()}
          </T>
          <T size={18} lh={21} w={800}>
            {d.getDate()}
          </T>
        </Tile>
        <Col flex gap={2}>
          <T size={17} w={700} lines={1}>
            {title}
          </T>
          <T size={14} lh={18} w={600} color={c.soft} lines={2}>
            {note}
          </T>
          {tags?.length ? (
            <Row gap={6} style={{ flexWrap: 'wrap', marginTop: 2 }}>
              {tags.map((t) => (
                <Tag key={t} title={t} bg={t === 'Personal' ? c.yellow : t === 'Every year' ? c.coral : c.white} />
              ))}
            </Row>
          ) : null}
        </Col>
      </Press>
      {right}
    </Row>
  );
}

/** Simple inline dropdown matching the app's warm bold style. */
function Dropdown({
  label,
  value,
  options,
  onSelect,
}: {
  label: string;
  value: string;
  options: { key: string; label: string }[];
  onSelect: (key: string) => void;
}) {
  const [open, setOpen] = useState(false);
  return (
    <Col gap={6}>
      <T size={14} lh={18} w={700} color={c.soft}>
        {label}
      </T>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}`}
        onPress={() => setOpen((v) => !v)}
        style={{
          minHeight: 46,
          paddingHorizontal: 14,
          borderRadius: 14,
          borderWidth: 2,
          borderColor: c.ink,
          backgroundColor: c.white,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        <T size={16} lh={20} w={700}>
          {value}
        </T>
        <T size={14} lh={18} w={700} color={c.soft}>
          {open ? '▲' : '▼'}
        </T>
      </Pressable>
      {open ? (
        <Card gap={4} pad={6} lift={3}>
          {options.map((opt) => {
            const active = opt.label === value;
            return (
              <Pressable
                key={opt.key}
                onPress={() => {
                  onSelect(opt.key);
                  setOpen(false);
                }}
                style={{
                  minHeight: 40,
                  paddingHorizontal: 12,
                  borderRadius: 10,
                  justifyContent: 'center',
                  backgroundColor: active ? c.yellow : 'transparent',
                }}
              >
                <T size={15} lh={20} w={active ? 800 : 600}>
                  {opt.label}
                </T>
              </Pressable>
            );
          })}
        </Card>
      ) : null}
    </Col>
  );
}

/** Real swipeable month calendar with Month/Year picker, Today circle at bottom, dropdown event form, and yearly birthdays. */
export function Calendar({
  space,
  showSettings = false,
  onCloseSettings,
}: {
  space: Space;
  showSettings?: boolean;
  onCloseSettings?: () => void;
}) {
  const isAdmin = can(space).may('calendar.manage');
  const events = useLoad<CalendarEvent[]>(`/institutions/${space._id}/calendar`);
  const exams = useLoad<SpaceExam[]>(`/exams/space/${space._id}`);
  const classesLoad = useLoad<{ classes: ClassOption[] }>(`/materials?institutionId=${space._id}`);
  const rolesLoad = useLoad<{ roles: RoleInfo[] }>(isAdmin && showSettings ? `/institutions/${space._id}/roles` : null);
  const membersLoad = useLoad<MemberInfo[]>(isAdmin && showSettings ? `/institutions/${space._id}/members` : null);
  const classes = classesLoad.data?.classes ?? [];

  const now = new Date();
  const today = dayKey(now);
  const [cursor, setCursor] = useState(() => ({ year: now.getFullYear(), month: now.getMonth() }));
  const [selectedDay, setSelectedDay] = useState<string>(today);
  const [showAllUpcoming, setShowAllUpcoming] = useState(false);
  const [pickingMonthYear, setPickingMonthYear] = useState(false);

  const [adding, setAdding] = useState(false);
  const [title, setTitle] = useState('');
  const [eventType, setEventType] = useState('Lecture');
  const [visibility, setVisibility] = useState<'Personal' | 'Institution-wide' | 'Specific-Classes'>('Personal');
  const [pickedClasses, setPickedClasses] = useState<number[]>([]);
  const [hour, setHour] = useState(9);
  const [minute, setMinute] = useState(0);
  const [second, setSecond] = useState(0);
  const [note, setNote] = useState('');
  const [sure, setSure] = useState('');
  const action = useAction();

  const sampleMeta = events.data?.[0];
  const postingRoles = sampleMeta?.calendarPostingRoles ?? ['Institution Admin', 'Teacher'];
  const canPostShared = sampleMeta?.canPostShared ?? can(space).may('calendar.add');

  const isViewingToday = cursor.year === now.getFullYear() && cursor.month === now.getMonth() && selectedDay === today && !showAllUpcoming;

  const shiftMonth = (by: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + by, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  // Horizontal swipe on the calendar grid: swipe left = next month, swipe right = previous month.
  const swipeResponder = useRef(
    PanResponder.create({
      onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 18 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderRelease: (_, g) => {
        if (g.dx < -45) shiftMonth(1);
        else if (g.dx > 45) shiftMonth(-1);
      },
    }),
  ).current;

  const allRows = useMemo(() => {
    const base = [
      ...(events.data ?? []).map((e) => ({ ...e, exam: false })),
      ...(exams.data ?? [])
        .filter((x) => x.startAt)
        .map((x) => ({
          _id: x._id,
          title: x.title,
          description: '',
          eventType: 'Exam',
          date: x.startAt!,
          recurringYearly: false,
          visibility: 'Institution-wide',
          personal: false,
          targetClasses: [],
          mine: false,
          exam: true,
        })),
    ];
    return base.sort((a, b) => a.date.localeCompare(b.date));
  }, [events.data, exams.data]);

  // Project recurring birthdays onto the currently viewed year so they appear every year on that date.
  const byDay = useMemo(() => {
    const map = new Map<string, typeof allRows>();
    for (const r of allRows) {
      const d = new Date(r.date);
      const isBirthday = !!(r.recurringYearly || r.eventType === 'Birthday');
      const k = isBirthday ? dayKey(new Date(cursor.year, d.getMonth(), d.getDate())) : dayKey(d);
      map.set(k, [...(map.get(k) ?? []), r]);
    }
    return map;
  }, [allRows, cursor.year]);

  const monthStart = new Date(cursor.year, cursor.month, 1);
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate();
  const leadEmpty = (monthStart.getDay() + 6) % 7; // Monday start
  const cells: (number | null)[] = [
    ...Array<null>(leadEmpty).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  const jumpToToday = () => {
    setCursor({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDay(today);
    setShowAllUpcoming(false);
    setPickingMonthYear(false);
  };

  const openAdd = () => {
    setVisibility(canPostShared ? 'Institution-wide' : 'Personal');
    setAdding((v) => !v);
  };

  const add = () =>
    action.run(async () => {
      const [y, m, d] = selectedDay.split('-').map(Number);
      const chosen = new Date(y, m - 1, d, hour, minute, second, 0);
      await api.post(`/institutions/${space._id}/calendar`, {
        title,
        eventType,
        date: chosen.toISOString(),
        description: note,
        visibility,
        targetClasses: visibility === 'Specific-Classes' ? pickedClasses.map((i) => classes[i]?._id).filter(Boolean) : [],
      });
      setTitle('');
      setNote('');
      setPickedClasses([]);
      setAdding(false);
      await events.reload();
    });

  const remove = (id: string) =>
    action.run(async () => {
      await api.delete(`/institutions/${space._id}/calendar/${id}`);
      await events.reload();
    });

  const toggleRole = (roleKey: string, enabled: boolean) =>
    action.run(async () => {
      const next = enabled
        ? [...new Set([...postingRoles, roleKey])]
        : postingRoles.filter((r) => r !== roleKey);
      await api.put(`/institutions/${space._id}/calendar/settings`, { calendarPostingRoles: next });
      await events.reload();
    });

  if (!events.data) return <Waiting error={events.error} retry={events.reload} />;

  const visChoices: { key: 'Personal' | 'Institution-wide' | 'Specific-Classes'; label: string }[] = canPostShared
    ? [
        { key: 'Institution-wide', label: 'Everyone' },
        ...(classes.length ? [{ key: 'Specific-Classes' as const, label: 'Specific classes' }] : []),
        { key: 'Personal', label: 'Personal only' },
      ]
    : [{ key: 'Personal', label: 'Personal only' }];

  const customRoles = (rolesLoad.data?.roles ?? []).filter((r) => !r.builtIn);
  const activeMembers = membersLoad.data ?? [];
  const hasAdminRole = activeMembers.some((m) => m.role === 'Institution Admin');
  const hasPlainTeacher = activeMembers.some((m) => m.role === 'Teacher' && !m.roleId) || (rolesLoad.data?.roles ?? []).some((r) => r.builtIn === 'Teacher');
  const hasStudents = activeMembers.some((m) => m.role === 'Student');
  // Owner is always allowed implicitly. Only show roles that actually exist in this institution.
  const roleBoxes: { key: string; label: string }[] = [
    ...(hasAdminRole ? [{ key: 'Institution Admin', label: 'Admin' }] : []),
    ...(hasPlainTeacher ? [{ key: 'Teacher', label: 'Teacher' }] : []),
    ...customRoles.map((r) => ({ key: String(r._id), label: r.name })),
    ...(hasStudents ? [{ key: 'Student', label: 'Student' }] : []),
  ];

  const selectedDateLabel = new Date(`${selectedDay}T00:00:00`).toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
  const shownRows = showAllUpcoming ? upcoming(allRows) : (byDay.get(selectedDay) ?? []);

  return (
    <>
      {isAdmin && showSettings ? (
        <Card bg={c.cream} lift={4} gap={10}>
          <Row gap={10} style={{ alignItems: 'center' }}>
            <Col flex>
              <T size={17} lh={22} w={800}>
                Calendar permissions
              </T>
              <T size={13} lh={17} w={500} color={c.soft}>
                Choose which roles can mark shared events. Everyone can always add personal reminders.
              </T>
            </Col>
            <IconButton icon="close" label="Close settings" onPress={onCloseSettings} />
          </Row>
          <Card gap={4} pad={[8, 12]}>
            {roleBoxes.map((rb) => (
              <CheckLine
                key={rb.key}
                title={rb.label}
                on={postingRoles.includes(rb.key)}
                onChange={(on) => {
                  if (!action.busy) void toggleRole(rb.key, on);
                }}
              />
            ))}
          </Card>
        </Card>
      ) : null}

      <Card lift={4} gap={12}>
        <Row gap={8} style={{ alignItems: 'center' }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Choose month and year"
            onPress={() => setPickingMonthYear((v) => !v)}
            style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4 }}
          >
            <T size={19} lh={24} w={800} heading>
              {monthStart.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </T>
            <T size={14} lh={18} w={700} color={c.soft}>
              {pickingMonthYear ? '▲' : '▼'}
            </T>
          </Pressable>
          <IconButton icon={adding ? 'close' : 'plus'} label={adding ? 'Close add event' : 'Add event'} bg={c.yellow} onPress={openAdd} />
        </Row>

        {pickingMonthYear ? (
          <Card bg={c.cream} gap={10} pad={12}>
            <Row gap={10} style={{ alignItems: 'center', justifyContent: 'space-between' }}>
              <IconButton icon="back" label="Previous year" onPress={() => setCursor((prev) => ({ ...prev, year: prev.year - 1 }))} />
              <T size={18} lh={24} w={800}>
                {cursor.year}
              </T>
              <IconButton icon="next" label="Next year" onPress={() => setCursor((prev) => ({ ...prev, year: prev.year + 1 }))} />
            </Row>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'space-between' }}>
              {MONTHS.map((m, idx) => {
                const active = cursor.month === idx;
                return (
                  <Pressable
                    key={m}
                    onPress={() => {
                      setCursor((prev) => ({ ...prev, month: idx }));
                      setPickingMonthYear(false);
                    }}
                    style={{
                      width: '23%',
                      height: 36,
                      borderRadius: 10,
                      borderWidth: 1.5,
                      borderColor: active ? c.ink : 'rgba(26,26,26,0.2)',
                      backgroundColor: active ? c.yellow : c.white,
                      alignItems: 'center',
                      justifyContent: 'center',
                    }}
                  >
                    <T size={13} lh={16} w={active ? 800 : 600}>
                      {m}
                    </T>
                  </Pressable>
                );
              })}
            </View>
          </Card>
        ) : null}

        <View {...swipeResponder.panHandlers}>
          <Row style={{ justifyContent: 'space-between' }}>
            {WEEKDAYS.map((w, i) => (
              <View key={i} style={{ width: '14.28%', alignItems: 'center', paddingVertical: 4 }}>
                <T size={12} lh={16} w={800} color={c.soft}>
                  {w}
                </T>
              </View>
            ))}
          </Row>

          <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
            {cells.map((dayNum, i) => {
              if (!dayNum) return <View key={i} style={{ width: '14.28%', height: 48 }} />;
              const key = dayKey(new Date(cursor.year, cursor.month, dayNum));
              const dayEvents = byDay.get(key) ?? [];
              const isSelected = !showAllUpcoming && selectedDay === key;
              const isToday = today === key;
              return (
                <Pressable
                  key={key}
                  accessibilityRole="button"
                  accessibilityLabel={`${key}, ${dayEvents.length} events`}
                  onPress={() => {
                    setSelectedDay(key);
                    setShowAllUpcoming(false);
                  }}
                  style={{ width: '14.28%', height: 48, alignItems: 'center', justifyContent: 'center' }}
                >
                  <View
                    style={{
                      width: 38,
                      height: 38,
                      borderRadius: isToday ? 19 : 12,
                      alignItems: 'center',
                      justifyContent: 'center',
                      backgroundColor: isSelected ? c.yellow : isToday ? c.blue : 'transparent',
                      borderWidth: isSelected || isToday ? 2 : 0,
                      borderColor: c.ink,
                    }}
                  >
                    <T size={15} lh={19} w={isSelected || isToday ? 800 : 600}>
                      {dayNum}
                    </T>
                    {dayEvents.length ? (
                      <Row gap={3} style={{ marginTop: 1 }}>
                        {dayEvents.slice(0, 3).map((ev) => (
                          <View
                            key={ev._id}
                            style={{
                              width: 5,
                              height: 5,
                              borderRadius: 3,
                              backgroundColor: ev.personal ? c.ink : TINT[ev.eventType] === c.white ? c.coral : TINT[ev.eventType],
                              borderWidth: ev.personal ? 0 : 0.75,
                              borderColor: c.ink,
                            }}
                          />
                        ))}
                      </Row>
                    ) : null}
                  </View>
                </Pressable>
              );
            })}
          </View>
        </View>

        <Row style={{ justifyContent: 'space-between', alignItems: 'center', paddingTop: 2 }}>
          <T size={12} lh={16} w={600} color={c.soft}>
            Swipe left or right to change month
          </T>
          {!isViewingToday ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Back to today (${now.getDate()})`}
              onPress={jumpToToday}
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: 6,
                paddingVertical: 2,
                paddingLeft: 8,
                paddingRight: 4,
                borderRadius: 18,
              }}
            >
              <T size={12} lh={16} w={700} color={c.ink}>
                Today
              </T>
              <View
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 16,
                  backgroundColor: c.blue,
                  borderWidth: 2,
                  borderColor: c.ink,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <T size={13} lh={16} w={800}>
                  {now.getDate()}
                </T>
              </View>
            </Pressable>
          ) : null}
        </Row>
      </Card>

      {adding ? (
        <Card lift={4} gap={12} style={FORM}>
          <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
            <T size={18} lh={24} w={800} heading>
              New event
            </T>
            <Tag title={selectedDateLabel} bg={c.blue} />
          </Row>
          <Field label="Event title" value={title} onChangeText={setTitle} maxLength={120} autoFocus />

          <Dropdown
            label="Category"
            value={kindName(eventType)}
            options={KINDS.map(([label, key]) => ({ key, label }))}
            onSelect={setEventType}
          />
          {eventType === 'Birthday' ? (
            <T size={13} lh={18} w={600} color={c.soft}>
              Repeats automatically every year on this date.
            </T>
          ) : null}

          <Dropdown
            label="Who sees this event?"
            value={visChoices.find((v) => v.key === visibility)?.label ?? 'Personal only'}
            options={visChoices}
            onSelect={(k) => setVisibility(k as 'Personal' | 'Institution-wide' | 'Specific-Classes')}
          />

          {visibility === 'Specific-Classes' && classes.length ? (
            <Col gap={6}>
              <T size={14} lh={18} w={700} color={c.soft}>
                Select classes
              </T>
              <Chips multi items={classes.map((k) => k.name)} value={pickedClasses} onPick={setPickedClasses} />
            </Col>
          ) : null}

          <Col gap={6}>
            <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
              <T size={14} lh={18} w={700} color={c.soft}>
                Time (24-hour)
              </T>
              <Tag title={formatTime24(hour, minute, second)} bg={c.yellow} />
            </Row>
            <Row gap={8} style={{ alignItems: 'center' }}>
              <WheelColumn label="HH" max={23} value={hour} onChange={setHour} />
              <T size={22} lh={28} w={800} style={{ marginTop: 18 }}>
                :
              </T>
              <WheelColumn label="MM" max={59} value={minute} onChange={setMinute} />
              <T size={22} lh={28} w={800} style={{ marginTop: 18 }}>
                :
              </T>
              <WheelColumn label="SS" max={59} value={second} onChange={setSecond} />
            </Row>
          </Col>

          <Field label="Note, if any" value={note} onChangeText={setNote} maxLength={500} placeholder="Room, link or what to bring" />
          <Row gap={10}>
            <Button title="Cancel" height={42} flex onPress={() => setAdding(false)} />
            <Button
              title={action.busy ? 'Adding…' : 'Add event'}
              icon="check"
              bg={c.green}
              height={42}
              flex
              off={action.busy || !title.trim() || (visibility === 'Specific-Classes' && !pickedClasses.length)}
              onPress={add}
            />
          </Row>
        </Card>
      ) : null}

      <Note bad text={action.error} />

      <Row style={{ justifyContent: 'space-between', alignItems: 'center' }}>
        <T size={18} lh={24} w={800} heading>
          {showAllUpcoming ? 'Upcoming events' : selectedDateLabel}
        </T>
        <Link title={showAllUpcoming ? 'Back to selected day' : 'Show all upcoming'} onPress={() => setShowAllUpcoming((v) => !v)} />
      </Row>

      {shownRows.length === 0 ? <Quiet text={showAllUpcoming ? 'Nothing is coming up.' : 'No events on this day.'} /> : null}
      <Grid rows min={400}>
        {shownRows.map((e) => (
          <EventRow
            key={e._id}
            title={e.title}
            at={e.date}
            bg={TINT[e.eventType]}
            tags={[
              ...(e.personal ? ['Personal'] : []),
              ...(e.recurringYearly || e.eventType === 'Birthday' ? ['Every year'] : []),
              ...(e.targetClasses ?? []).map((cls) => cls.name),
            ]}
            note={[kindName(e.eventType), when(e.date).split(', ').slice(-1)[0], e.description].filter(Boolean).join(' · ')}
            onPress={e.exam ? () => go('instructions', { id: e._id }) : undefined}
            right={
              e.mine ? (
                <Link title={sure === e._id ? 'Tap again' : 'Delete'} onPress={() => (sure === e._id ? void remove(e._id) : setSure(e._id))} />
              ) : undefined
            }
          />
        ))}
      </Grid>
    </>
  );
}
