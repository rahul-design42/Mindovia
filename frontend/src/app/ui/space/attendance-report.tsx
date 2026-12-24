import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Menu } from '@/ui/dialog';
import { download } from '@/ui/files';
import { Body, Button, Card, Col, Field, go, Header, IconButton, Row, Screen, T } from '@/ui/kit';
import { type Counts, type Mark, pct, type Rules } from '@/ui/space/attendance';
import { Quiet } from '@/ui/space/shared';
import { c } from '@/ui/theme';
import { dayKey } from '@/ui/when';

type RegisterDay = { day: string; taken: boolean; marks: Record<string, Mark> };

type Report = {
  class: { _id: string; name: string; institutionId: string };
  subject?: { _id: string; name: string } | null;
  attendanceBy?: 'class' | 'subject';
  rules: Rules;
  manage?: boolean;
  canEditMin?: boolean;
  today: string;
  taken: number;
  students: ({ _id: string; displayName: string; avatar?: string; guest?: boolean; percent: number | null; low: boolean; left: boolean } & Counts)[];
  register?: RegisterDay[];
};

const CELL_BG: Record<Mark, string> = {
  P: '#E3F6EA',
  A: '#FFE1DC',
  L: '#FFF4C8',
  E: '#E3EEFF',
};

const CELL_TEXT: Record<Mark, string> = {
  P: '#17693A',
  A: '#B42318',
  L: '#8A5A00',
  E: '#1D4ED8',
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const YEAR_BG = ['#E8F0FE', '#FEF3C7', '#E6F4EA', '#F3E8FF', '#FCE7F3', '#E0F2FE'] as const;
const yearBg = (iso: string) => YEAR_BG[Number(iso.slice(0, 4)) % YEAR_BG.length];
const shortDay = (iso: string) => {
  const [y, m, d] = iso.split('-');
  return { top: `${Number(d)} ${MONTHS[Number(m) - 1]}`, yr: `'${y.slice(2)}` };
};

/** Compact attendance register: pinned student names on the left, scrollable date columns on the right. */
export default function AttendanceReportScreen() {
  const { id, subject, subjectName } = useLocalSearchParams<{ id?: string; subject?: string; subjectName?: string }>();
  const today = dayKey(new Date());
  const [downloadMenu, setDownloadMenu] = useState(false);
  const [editingMin, setEditingMin] = useState(false);
  const [minInput, setMinInput] = useState('');
  const minAct = useAction();

  const query = `month=${subject ? `&subject=${encodeURIComponent(subject)}` : ''}`;
  const { data, error, viewing, reload } = useLoad<Report>(id ? `/attendance/class/${id}/report?${query}` : null);
  const { busy, error: problem, run } = useAction();

  const exportFile = (scope: 'today' | 'all') =>
    run(async () => {
      const targetDay = data?.today || today;
      const body = {
        ...(scope === 'today' ? { from: targetDay, to: targetDay } : { month: '' }),
        ...(subject ? { subjectId: subject } : {}),
      };
      const res = await api.post(`/attendance/class/${id}/download`, body);
      await download(res.data.data.path);
    });

  const headerTitle = subjectName || data?.subject?.name || data?.class.name || 'Attendance';
  const headerSubtitle = subject || data?.subject ? data?.class.name : 'Attendance register';
  const register = data?.register ?? [];

  return (
    <Screen size="page">
      <Header
        title={headerTitle}
        subtitle={headerSubtitle}
        right={
          data ? (
            <Row gap={8}>
              {data.taken && !viewing ? (
                <IconButton
                  icon="download"
                  label="Download attendance"
                  onPress={busy ? undefined : () => setDownloadMenu(true)}
                />
              ) : null}
              {(data.canEditMin ?? data.manage) && !viewing ? (
                <IconButton
                  icon="gear"
                  label="Minimum attendance percentage"
                  onPress={() => {
                    setMinInput(String(data.rules.low));
                    minAct.setError('');
                    setEditingMin(true);
                  }}
                />
              ) : null}
            </Row>
          ) : undefined
        }
      />
      <Body gap={10}>
        {data ? (
          <View style={{ alignItems: 'center' }}>
            <View
              style={{
                backgroundColor: c.cream,
                borderWidth: 1.5,
                borderColor: c.ink,
                borderRadius: 999,
                paddingHorizontal: 12,
                paddingVertical: 4,
              }}
            >
              <T size={12} lh={16} w={800} color={c.ink}>
                {`Minimum attendance = ${data.rules.low}%`}
              </T>
            </View>
          </View>
        ) : null}
        <Note bad text={problem} />

        {!data ? (
          <Waiting error={id ? error : 'Open a class or subject first.'} retry={reload} />
        ) : !data.students.length ? (
          <Quiet text={subject ? 'No students in this subject yet.' : 'No students in this class yet.'} />
        ) : !data.taken ? (
          <Quiet text="No attendance taken yet." />
        ) : !register.length ? (
          <Card lift={3} pad={[8, 12]} gap={6}>
            {data.students.map((st) => (
              <Row key={st._id} gap={10} style={{ minHeight: 34, alignItems: 'center' }}>
                <T size={13} lh={16} w={700} lines={1} style={{ flex: 1 }}>
                  {st.displayName}
                </T>
                <T size={12} lh={15} w={700} color={c.soft}>
                  {`${st.P}P · ${st.A}A`}
                </T>
                <T size={12} lh={15} w={800} color={st.percent === null ? c.soft : st.low ? '#B42318' : '#17693A'}>
                  {pct(st.percent)}
                </T>
              </Row>
            ))}
          </Card>
        ) : (
          <Card lift={3} pad={[0, 0]} gap={0}>
            <View style={[s.table, { borderRadius: 18, overflow: 'hidden' }]}>
              {/* Pinned left column: student names */}
              <View style={s.leftCol}>
                <View style={[s.headCell, s.nameHead]}>
                  <T size={11} lh={14} w={800} color={c.soft}>
                    STUDENT
                  </T>
                </View>
                {data.students.map((st, idx) => (
                  <Pressable
                    key={st._id}
                    disabled={st.left || !!st.guest}
                    onPress={() => go('attendanceRecord', { id: data.class.institutionId, user: st._id, name: st.displayName })}
                    style={[
                      s.nameCell,
                      idx % 2 === 1 && s.altRow,
                      st.low && { backgroundColor: '#FFF1EE' },
                    ]}
                  >
                    <T size={12} lh={15} w={700} lines={1} color={st.low ? '#B42318' : c.ink} style={{ flex: 1 }}>
                      {st.displayName}
                    </T>
                    <T size={11} lh={14} w={800} color={st.percent === null ? c.soft : st.low ? '#B42318' : '#17693A'}>
                      {pct(st.percent)}
                    </T>
                  </Pressable>
                ))}
              </View>

              {/* Scrollable right columns: dates from first marked day through today */}
              <ScrollView horizontal showsHorizontalScrollIndicator={true} style={{ flex: 1 }}>
                <View>
                  <View style={s.row}>
                    {register.map((col) => {
                      const label = shortDay(col.day);
                      const isToday = col.day === data.today;
                      return (
                        <View
                          key={col.day}
                          style={[
                            s.headCell,
                            s.dayCell,
                            { backgroundColor: yearBg(col.day) },
                            isToday && { borderBottomWidth: 2.5, borderBottomColor: c.ink },
                          ]}
                        >
                          <T size={9} lh={11} w={800} color={col.taken ? c.ink : c.soft} lines={1}>
                            {label.top}
                          </T>
                          <T size={8} lh={10} w={700} color={col.taken ? c.ink : c.soft} lines={1}>
                            {label.yr}
                          </T>
                        </View>
                      );
                    })}
                  </View>
                  {data.students.map((st, idx) => (
                    <View key={st._id} style={s.row}>
                      {register.map((col) => {
                        const mark = col.marks[st._id];
                        return (
                          <View
                            key={col.day}
                            style={[
                              s.markCell,
                              idx % 2 === 1 && s.altRow,
                              mark ? { backgroundColor: CELL_BG[mark] } : undefined,
                            ]}
                          >
                            <T
                              size={11}
                              lh={14}
                              w={800}
                              color={mark ? CELL_TEXT[mark] : '#9CA3AF'}
                            >
                              {mark ?? '–'}
                            </T>
                          </View>
                        );
                      })}
                    </View>
                  ))}
                </View>
              </ScrollView>
            </View>
          </Card>
        )}

        {data?.students.length && register.length ? (
          <Row gap={12} style={{ flexWrap: 'wrap', paddingHorizontal: 2 }}>
            <T size={11} lh={14} w={700} color={c.soft}>
              P = Present · A = Absent · – = Not marked
            </T>
          </Row>
        ) : null}
      </Body>

      <Menu
        open={downloadMenu}
        title="Download register"
        onClose={() => setDownloadMenu(false)}
        items={[
          { title: 'Today', icon: 'calendar', onPress: () => void exportFile('today') },
          { title: 'Full register', icon: 'download', onPress: () => void exportFile('all') },
        ]}
      />

      <Modal
        visible={editingMin && !!data}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => (minAct.busy ? undefined : setEditingMin(false))}
      >
        <Pressable
          accessible={false}
          style={{ flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 24 }}
          onPress={() => (minAct.busy ? undefined : setEditingMin(false))}
        >
          <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ width: '100%', maxWidth: 400, alignSelf: 'center' }}>
            <Pressable accessible={false}>
              <Card lift={6} pad={[18, 18]} gap={12}>
                <T size={20} lh={26} w={800} heading>
                  Minimum attendance
                </T>
                <Field
                  label="Percentage (0–100)"
                  value={minInput}
                  onChangeText={(v) => setMinInput(v.replace(/\D/g, '').slice(0, 3))}
                  keyboardType="number-pad"
                  autoFocus
                />
                <Note bad text={minAct.error} />
                <Row gap={10}>
                  <Button title="Cancel" height={44} flex off={minAct.busy} onPress={() => setEditingMin(false)} />
                  <Button
                    title={minAct.busy ? 'Saving…' : 'Save'}
                    bg={c.green}
                    height={44}
                    flex
                    off={minAct.busy || !minInput || Number(minInput) > 100}
                    onPress={() =>
                      minAct.run(async () => {
                        await api.put(`/attendance/class/${id}/min`, {
                          low: Number(minInput),
                          ...(subject ? { subjectId: subject } : {}),
                        });
                        await reload();
                        setEditingMin(false);
                      })
                    }
                  />
                </Row>
              </Card>
            </Pressable>
          </KeyboardAvoidingView>
        </Pressable>
      </Modal>
    </Screen>
  );
}

const s = StyleSheet.create({
  table: { flexDirection: 'row', width: '100%' },
  leftCol: { width: 148, borderRightWidth: 1.5, borderColor: c.ink, backgroundColor: c.white },
  row: { flexDirection: 'row' },
  headCell: {
    height: 30,
    justifyContent: 'center',
    borderBottomWidth: 1.5,
    borderColor: c.ink,
    backgroundColor: c.cream,
  },
  nameHead: { paddingHorizontal: 8 },
  dayCell: {
    width: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderColor: c.line,
  },
  nameCell: {
    height: 30,
    paddingHorizontal: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderBottomWidth: 1,
    borderColor: c.line,
    backgroundColor: c.white,
  },
  markCell: {
    width: 46,
    height: 30,
    alignItems: 'center',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: c.line,
    backgroundColor: c.white,
  },
  altRow: { backgroundColor: '#FAF9F6' },
});
