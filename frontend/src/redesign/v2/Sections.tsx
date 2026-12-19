import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { result, tap } from '../haptics';
import { Press } from './Press';
import { daily, exams, plan, subjects } from './sampleData';
import { c, f, PAD } from './tokens';

const move = LinearTransition.duration(260);
const minutes = (m: number) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`);

function Title({ children, side }: { children: string; side?: string }) {
  return (
    <View style={styles.titleRow}>
      <Text style={styles.title} accessibilityRole="header">{children}</Text>
      {side ? <Text style={styles.side}>{side}</Text> : null}
    </View>
  );
}

function Fill({ to, color, delay = 0 }: { to: number; color: string; delay?: number }) {
  const w = useSharedValue(0);
  useEffect(() => {
    const t = setTimeout(() => w.set(withTiming(to, { duration: 600 })), delay);
    return () => clearTimeout(t);
  }, [to, delay, w]);
  const style = useAnimatedStyle(() => ({ width: `${w.value}%` }));
  return <Animated.View style={[{ height: '100%', borderRadius: 99, backgroundColor: color }, style]} />;
}

export function ResumeCard({ onPress }: { onPress: () => void }) {
  return (
    <View style={[styles.card, styles.raised]}>
      <Text style={styles.cardTitle}>Prelims practice, Mock 7</Text>
      <Text style={styles.meta}>23 of 100 answered, 1 h 12 min left</Text>
      <View style={styles.parts}>
        {[92, 0, 0, 0].map((v, i) => <View key={i} style={styles.part}><Fill to={v} color={c.ink} delay={350} /></View>)}
      </View>
      <Press onPress={onPress} style={styles.primary} accessibilityLabel="Resume Mock 7 at question 24">
        <Text style={styles.primaryText}>Resume at question 24</Text>
        <MaterialCommunityIcons name="arrow-right" size={20} color={c.white} />
      </Press>
    </View>
  );
}

function PlanRow({ item, done, first, onToggle }: { item: (typeof plan)[number]; done: boolean; first: boolean; onToggle: () => void }) {
  const p = useSharedValue(done ? 1 : 0);
  useEffect(() => { p.set(done ? withSpring(1, { damping: 14, stiffness: 260 }) : withTiming(0, { duration: 140 })); }, [done, p]);
  const check = useAnimatedStyle(() => ({ transform: [{ scale: p.value }] }));
  const text = useAnimatedStyle(() => ({ opacity: 1 - Math.min(1, p.value) * 0.42 }));
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: done }}
      accessibilityLabel={`${item.title}. ${item.note}. ${minutes(item.min)}`}
      onPress={() => { tap(); onToggle(); }}
      style={({ pressed }) => [styles.row, !first && styles.dividerTop, pressed && { backgroundColor: c.surface }]}
    >
      <View style={styles.box}>
        <Animated.View style={[StyleSheet.absoluteFill, styles.boxOn, check]}>
          <MaterialCommunityIcons name="check" size={17} color={c.white} />
        </Animated.View>
      </View>
      <Animated.View style={[{ flex: 1 }, text]}>
        <Text style={[styles.rowTitle, item.hindi && styles.hindi]}>{item.title}</Text>
        <Text style={styles.meta}>{item.min} min, {item.note}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function Plan() {
  const [done, setDone] = useState<Record<string, boolean>>(() => Object.fromEntries(plan.map((p) => [p.id, p.done])));
  const left = plan.filter((p) => !done[p.id]).reduce((a, p) => a + p.min, 0);
  // Finished tasks settle at the bottom so the next one is always on top.
  const rows = [...plan.filter((p) => !done[p.id]), ...plan.filter((p) => done[p.id])];
  return (
    <View>
      <Title side={left ? `${minutes(left)} left` : 'All done'}>Today’s plan</Title>
      <View style={[styles.card, { paddingVertical: 0, paddingHorizontal: 0, overflow: 'hidden' }]}>
        {rows.map((p, i) => (
          <Animated.View key={p.id} layout={LinearTransition.duration(320).delay(180)}>
            <PlanRow item={p} done={done[p.id]} first={i === 0} onToggle={() => setDone((d) => ({ ...d, [p.id]: !d[p.id] }))} />
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const LETTERS = ['A', 'B', 'C', 'D'];

export function Daily({ tone }: { tone: string }) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  return (
    <Animated.View layout={move} style={[styles.card, styles.dark, { backgroundColor: tone }]}>
      <Text style={styles.darkMeta}>Question of the day, {daily.subject}</Text>
      <Text style={styles.question}>{daily.question}</Text>
      <View style={{ gap: 8 }}>
        {daily.options.map((o, i) => {
          const right = answered && i === daily.correct;
          const wrong = picked === i && !right;
          const strong = right || wrong;
          return (
            <Press
              key={o}
              disabled={answered}
              accessibilityLabel={`${LETTERS[i]}, ${o}${right ? ', correct answer' : wrong ? ', your answer, incorrect' : ''}`}
              onPress={() => { setPicked(i); result(i === daily.correct); }}
              style={[styles.option, strong && { backgroundColor: c.white, borderColor: c.white }, answered && !strong && { opacity: 0.5 }]}
            >
              <Text style={[styles.optionLetter, strong && { color: c.ink }]}>{LETTERS[i]}</Text>
              <Text style={[styles.optionText, strong && { color: c.ink }]}>{o}</Text>
              {strong ? (
                <Animated.View entering={FadeIn.duration(180)}>
                  <MaterialCommunityIcons name={right ? 'check-circle' : 'close-circle'} size={24} color={right ? c.good : c.weak} />
                </Animated.View>
              ) : null}
            </Press>
          );
        })}
      </View>
      {answered ? (
        <Animated.View entering={FadeIn.duration(260).delay(120)} exiting={FadeOut.duration(100)} style={{ marginTop: 18 }}>
          <Text style={styles.verdict}>{picked === daily.correct ? 'That’s right.' : 'The answer is Article 249.'}</Text>
          <Text style={styles.explain}>{daily.explanation}</Text>
          <Pressable accessibilityRole="button" onPress={() => { tap(); setPicked(null); }} style={styles.again}>
            <Text style={styles.againText}>Try again</Text>
          </Pressable>
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

export function Subjects({ onPractise }: { onPractise: (s: string) => void }) {
  const [weakFirst, setWeakFirst] = useState(true);
  const [open, setOpen] = useState<string | null>('Economy');
  const [segment, setSegment] = useState(0);
  const slide = useSharedValue(0);
  const thumb = useAnimatedStyle(() => ({ transform: [{ translateX: slide.value * segment }] }));
  const rows = [...subjects].sort((a, b) => (weakFirst ? a.acc - b.acc : b.acc - a.acc));
  const choose = (weak: boolean) => {
    tap();
    setWeakFirst(weak);
    setOpen(null);
    slide.set(withTiming(weak ? 0 : 1, { duration: 200 }));
  };

  return (
    <Animated.View layout={move}>
      <Title>Subjects</Title>
      <View style={styles.segments} onLayout={(e) => setSegment((e.nativeEvent.layout.width - 6) / 2)}>
        <Animated.View style={[styles.thumb, { width: segment }, thumb]} />
        {[true, false].map((weak) => (
          <Pressable key={String(weak)} accessibilityRole="button" accessibilityState={{ selected: weakFirst === weak }} onPress={() => choose(weak)} style={styles.segment}>
            <Text style={[styles.segmentText, weakFirst === weak && { color: c.ink }]}>{weak ? 'Needs work' : 'Strongest'}</Text>
          </Pressable>
        ))}
      </View>
      <Animated.View layout={move} style={[styles.card, { padding: 0, overflow: 'hidden' }]}>
        {rows.map((s, i) => {
          const expanded = open === s.name;
          const low = s.acc < 55;
          return (
            <Animated.View key={s.name} layout={move} style={i < rows.length - 1 && styles.divider}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                accessibilityLabel={`${s.name}, ${s.acc} percent accuracy`}
                onPress={() => { tap(); setOpen(expanded ? null : s.name); }}
                style={styles.subject}
              >
                <View style={styles.subjectTop}>
                  <Text style={styles.subjectName}>{s.name}</Text>
                  <Text style={[styles.subjectAcc, low && { color: c.weak }]}>{s.acc}%</Text>
                  <MaterialCommunityIcons name={expanded ? 'chevron-up' : 'chevron-down'} size={22} color={c.inkSoft} />
                </View>
                <View style={styles.track}><Fill to={s.acc} color={low ? c.weak : c.ink} /></View>
              </Pressable>
              {expanded ? (
                <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(80)} style={styles.topics}>
                  {s.topics.map(([t, a]) => (
                    <View key={t} style={styles.topic}><Text style={styles.topicText}>{t}</Text><Text style={styles.topicAcc}>{a}%</Text></View>
                  ))}
                  <Press onPress={() => onPractise(`${s.name} practice`)} style={styles.secondary}>
                    <Text style={styles.secondaryText}>Practise these topics</Text>
                  </Press>
                </Animated.View>
              ) : null}
            </Animated.View>
          );
        })}
      </Animated.View>
    </Animated.View>
  );
}

export function Exams({ onOpen }: { onOpen: (s: string) => void }) {
  return (
    <Animated.View layout={move}>
      <Title>Next exams</Title>
      <View style={{ gap: 10 }}>
        {exams.map((e) => {
          const d = new Date();
          d.setDate(d.getDate() + e.inDays);
          return (
            <Press key={e.title} onPress={() => onOpen(e.title)} style={[styles.card, styles.exam]} accessibilityLabel={`${e.title}, in ${e.inDays} days, ${e.time}`}>
              <View style={styles.date}>
                <Text style={styles.dateNum}>{d.getDate()}</Text>
                <Text style={styles.dateDay}>{d.toLocaleDateString('en-IN', { weekday: 'short' })}</Text>
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{e.title}</Text>
                <Text style={styles.meta}>{e.time}, {e.length}</Text>
                <Text style={styles.meta}>{e.by}</Text>
              </View>
              <MaterialCommunityIcons name="chevron-right" size={24} color={c.inkSoft} />
            </Press>
          );
        })}
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: c.card, borderRadius: 22, padding: 18 },
  raised: { shadowColor: '#0A1A24', shadowOpacity: 0.14, shadowRadius: 26, shadowOffset: { width: 0, height: 12 }, elevation: 8 },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between', marginBottom: 12, paddingHorizontal: 4 },
  title: { fontFamily: f.semi, fontSize: 24, lineHeight: 30, letterSpacing: -0.5, color: c.ink },
  side: { fontFamily: f.medium, fontSize: 15, lineHeight: 21, color: c.inkSoft, fontVariant: ['tabular-nums'] },
  cardTitle: { fontFamily: f.semi, fontSize: 21, lineHeight: 27, letterSpacing: -0.4, color: c.ink },
  meta: { fontFamily: f.regular, fontSize: 15, lineHeight: 21, color: c.inkSoft },
  parts: { flexDirection: 'row', gap: 4, marginTop: 14, marginBottom: 16 },
  part: { flex: 1, height: 6, borderRadius: 99, backgroundColor: c.track, overflow: 'hidden' },
  primary: { minHeight: 54, borderRadius: 16, backgroundColor: c.ink, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  primaryText: { fontFamily: f.semi, fontSize: 17, lineHeight: 23, color: c.white },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 18, paddingVertical: 15, minHeight: 74 },
  divider: { borderBottomWidth: 1, borderBottomColor: c.line },
  box: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: '#A9B6BD' },
  boxOn: { margin: -2, borderRadius: 13, backgroundColor: c.good, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: f.semi, fontSize: 17, lineHeight: 23, letterSpacing: -0.2, color: c.ink },
  hindi: { fontFamily: f.hindi, fontSize: 18, lineHeight: 26, letterSpacing: 0 },
  dividerTop: { borderTopWidth: 1, borderTopColor: c.line },
  dark: { padding: 22 },
  darkMeta: { fontFamily: f.medium, fontSize: 15, lineHeight: 21, color: '#C3D0D8' },
  question: { fontFamily: f.medium, fontSize: 21, lineHeight: 30, letterSpacing: -0.3, color: c.white, marginTop: 8, marginBottom: 20 },
  option: { minHeight: 54, borderRadius: 16, borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.24)', paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  optionLetter: { fontFamily: f.semi, fontSize: 16, lineHeight: 22, color: '#C3D0D8', width: 14 },
  optionText: { fontFamily: f.medium, fontSize: 17, lineHeight: 23, color: c.white, flex: 1 },
  verdict: { fontFamily: f.semi, fontSize: 19, lineHeight: 26, color: c.white, marginBottom: 4 },
  explain: { fontFamily: f.regular, fontSize: 17, lineHeight: 25, color: '#D5DFE4' },
  again: { alignSelf: 'flex-start', minHeight: 44, justifyContent: 'center', marginTop: 4, marginBottom: -8 },
  againText: { fontFamily: f.semi, fontSize: 16, lineHeight: 22, color: c.sun },
  segments: { flexDirection: 'row', backgroundColor: '#E0E7EA', borderRadius: 14, padding: 3, marginBottom: 10 },
  thumb: { position: 'absolute', left: 3, top: 3, bottom: 3, borderRadius: 11, backgroundColor: c.card },
  segment: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontFamily: f.semi, fontSize: 15, lineHeight: 21, color: c.inkSoft },
  subject: { paddingHorizontal: 18, paddingVertical: 15 },
  subjectTop: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 9 },
  subjectName: { fontFamily: f.semi, fontSize: 17, lineHeight: 23, color: c.ink, flex: 1 },
  subjectAcc: { fontFamily: f.semi, fontSize: 17, lineHeight: 23, color: c.ink, fontVariant: ['tabular-nums'] },
  track: { height: 4, borderRadius: 99, backgroundColor: c.track, overflow: 'hidden' },
  topics: { paddingHorizontal: 18, paddingBottom: 18 },
  topic: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 6 },
  topicText: { fontFamily: f.regular, fontSize: 16, lineHeight: 22, color: c.ink, flex: 1 },
  topicAcc: { fontFamily: f.medium, fontSize: 16, lineHeight: 22, color: c.inkSoft, fontVariant: ['tabular-nums'] },
  secondary: { minHeight: 48, borderRadius: 14, backgroundColor: c.surface, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  secondaryText: { fontFamily: f.semi, fontSize: 16, lineHeight: 22, color: c.ink },
  exam: { flexDirection: 'row', alignItems: 'center', gap: PAD },
  date: { width: 52, alignItems: 'center' },
  dateNum: { fontFamily: f.medium, fontSize: 34, lineHeight: 38, letterSpacing: -1.2, color: c.ink },
  dateDay: { fontFamily: f.medium, fontSize: 14, lineHeight: 19, color: c.inkSoft },
});
