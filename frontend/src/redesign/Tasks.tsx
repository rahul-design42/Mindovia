import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import Svg, { Line, Path } from 'react-native-svg';
import { tap } from './haptics';
import { exams, homework } from './sampleData';
import { c, f } from './tokens';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function ExamTickets({ onOpen }: { onOpen: (title: string) => void }) {
  return (
    <View style={{ gap: 14 }}>
      {exams.map((e) => {
        const date = new Date();
        date.setDate(date.getDate() + e.inDays);
        return (
          <Pressable
            key={e.id}
            accessibilityRole="button"
            accessibilityLabel={`${e.title}, in ${e.inDays} days, ${e.time}, ${e.length}`}
            onPress={() => { tap(); onOpen(e.title); }}
            style={({ pressed }) => [styles.ticket, { backgroundColor: e.color }, pressed && { transform: [{ scale: 0.98 }, { rotate: '-0.6deg' }] }]}
          >
            <View style={styles.stub}>
              <Text style={styles.day}>{DAYS[date.getDay()]}</Text>
              <Text style={styles.date}>{date.getDate()}</Text>
            </View>
            <View style={styles.perforation}>
              <View style={[styles.notch, { top: -11 }]} />
              <Svg width={2} height="100%"><Line x1={1} y1={16} x2={1} y2="88%" stroke={c.ink} strokeWidth={2} strokeDasharray="2 7" strokeLinecap="round" /></Svg>
              <View style={[styles.notch, { bottom: -11 }]} />
            </View>
            <View style={styles.ticketBody}>
              <Text style={styles.countdown}>In {e.inDays} days</Text>
              <Text style={styles.ticketTitle}>{e.title}</Text>
              <Text style={styles.ticketMeta}>{e.time}, {e.length}</Text>
              <Text style={styles.ticketMeta} numberOfLines={1}>{e.by}</Text>
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

const ROTATION = [-1.2, 2.2, -3.4];

function Sheet({ item, position, count }: { item: (typeof homework)[number]; position: number; count: number }) {
  const p = useSharedValue(position);
  useEffect(() => { p.set(withSpring(position, { damping: 15, stiffness: 150 })); }, [position, p]);
  const move = useAnimatedStyle(() => ({
    transform: [
      { translateY: p.value * 20 },
      { scale: 1 - p.value * 0.045 },
      { rotate: `${p.value < 1 ? ROTATION[0] + p.value * (ROTATION[1] - ROTATION[0]) : ROTATION[1] + (p.value - 1) * (ROTATION[2] - ROTATION[1])}deg` },
    ],
  }));
  return (
    <Animated.View style={[styles.sheet, { zIndex: count - position, elevation: count - position }, move]}>
      <Svg width={34} height={34} style={styles.fold}><Path d="M0 0h34v34z" fill={c.mist} /><Path d="M0 0v22a12 12 0 0 0 12 12h22z" fill={c.line} /></Svg>
      <View style={[styles.due, { backgroundColor: item.urgent ? c.coral : c.line }]}><Text style={styles.dueText}>{item.due}</Text></View>
      <Text style={styles.sheetTitle} numberOfLines={3}>{item.title}</Text>
      <Text style={styles.sheetGroup} numberOfLines={1}>{item.group}</Text>
    </Animated.View>
  );
}

export function HomeworkStack() {
  const [front, setFront] = useState(0);
  const n = homework.length;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Homework ${front + 1} of ${n}. ${homework[front].title}. ${homework[front].due}. Tap for the next one`}
      onPress={() => { tap(); setFront((front + 1) % n); }}
      style={styles.stack}
    >
      {homework.map((h, i) => <Sheet key={h.id} item={h} position={(i - front + n) % n} count={n} />)}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  ticket: { flexDirection: 'row', borderRadius: 24, minHeight: 138 },
  stub: { width: 96, alignItems: 'center', justifyContent: 'center' },
  day: { fontFamily: f.bold, fontSize: 18, lineHeight: 22, color: c.ink },
  date: { fontFamily: f.display, fontSize: 54, lineHeight: 60, color: c.ink },
  perforation: { width: 2, alignItems: 'center' },
  notch: { position: 'absolute', width: 22, height: 22, borderRadius: 11, backgroundColor: c.mist, zIndex: 1 },
  ticketBody: { flex: 1, padding: 18, justifyContent: 'center' },
  countdown: { fontFamily: f.bold, fontSize: 15, lineHeight: 21, color: c.ink },
  ticketTitle: { fontFamily: f.heading, fontSize: 23, lineHeight: 28, color: c.ink, marginBottom: 2 },
  ticketMeta: { fontFamily: f.medium, fontSize: 15, lineHeight: 22, color: c.ink },
  stack: { height: 232 },
  sheet: { position: 'absolute', left: 4, right: 4, height: 178, backgroundColor: c.white, borderRadius: 10, padding: 20, borderWidth: 1, borderColor: c.line, shadowColor: c.ink, shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 4 } },
  fold: { position: 'absolute', top: -1, right: -1 },
  due: { alignSelf: 'flex-start', borderRadius: 99, paddingHorizontal: 12, paddingVertical: 3, marginBottom: 10 },
  dueText: { fontFamily: f.bold, fontSize: 14, lineHeight: 20, color: c.ink },
  sheetTitle: { fontFamily: f.bold, fontSize: 22, lineHeight: 29, color: c.ink },
  sheetGroup: { fontFamily: f.medium, fontSize: 15, lineHeight: 22, color: c.inkSoft, marginTop: 4 },
});
