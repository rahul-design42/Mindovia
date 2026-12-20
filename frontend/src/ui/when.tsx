import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Button, Card, Press, Row, T } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

const WEEK = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const two = (n: number) => String(n).padStart(2, '0');
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());

/** Picks a day and a time, in the app's own look on every platform. Times already past cannot be chosen. */
export function WhenPicker({ value, onChange, label = 'Day and time' }: { value: Date | null; onChange: (d: Date) => void; label?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        title={value ? `Change the ${label.toLowerCase()}` : `Set the ${label.toLowerCase()}`}
        icon="calendar"
        height={44}
        onPress={() => setOpen(true)}
      />
      {open ? (
        <Picker
          label={label}
          value={value}
          onClose={() => setOpen(false)}
          onSet={(d) => {
            onChange(d);
            setOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

function Picker({ label, value, onSet, onClose }: { label: string; value: Date | null; onSet: (d: Date) => void; onClose: () => void }) {
  // Starts on the chosen time, or an hour from now.
  const [from] = useState(() => {
    const d = value ? new Date(value) : new Date(Date.now() + 3600_000);
    d.setSeconds(0, 0);
    return d;
  });
  const [now] = useState(() => new Date());
  const [month, setMonth] = useState(() => new Date(from.getFullYear(), from.getMonth(), 1));
  const [day, setDay] = useState(() => startOfDay(from));
  const [hour, setHour] = useState(from.getHours() % 12 || 12);
  const [minute, setMinute] = useState(from.getMinutes());
  const [pm, setPm] = useState(from.getHours() >= 12);

  const chosen = new Date(day.getFullYear(), day.getMonth(), day.getDate(), (hour % 12) + (pm ? 12 : 0), minute);
  const past = chosen.getTime() <= Date.now();
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessible={false} style={s.back} onPress={onClose}>
        {/* Taps on the card itself must not close it. */}
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[16, 16]} gap={12}>
            <MonthGrid month={month} onMonth={setMonth} min={dayKey(now)} chosen={dayKey(day)} onPick={(k) => setDay(dateOf(k))} />
            <Row gap={8} style={s.time}>
              <Dial label="Hour" text={String(hour)} onDown={() => setHour((h) => (h === 1 ? 12 : h - 1))} onUp={() => setHour((h) => (h === 12 ? 1 : h + 1))} />
              <T size={22} lh={28} w={800}>
                :
              </T>
              <Dial
                label="Minute"
                text={two(minute)}
                onDown={() => setMinute((m) => (m + 59) % 60)}
                onUp={() => setMinute((m) => (m + 1) % 60)}
              />
              <View style={s.half}>
                {['AM', 'PM'].map((name, i) => {
                  const on = pm === (i === 1);
                  return (
                    <Press key={name} accessibilityState={{ selected: on }} onPress={() => setPm(i === 1)} style={[s.halfTab, on && s.halfOn]}>
                      <T size={14} lh={18} w={800} color={on ? c.white : c.ink}>
                        {name}
                      </T>
                    </Press>
                  );
                })}
              </View>
            </Row>
            <T size={15} lh={20} w={700} center color={past ? c.bad : c.ink}>
              {past
                ? 'That time has already passed'
                : chosen.toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
            </T>
            <Row gap={10}>
              <Button title="Cancel" height={46} flex onPress={onClose} />
              <Button title={`Set ${label.toLowerCase()}`} height={46} flex bg={c.yellow} off={past} onPress={() => onSet(chosen)} />
            </Row>
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/** 'YYYY-MM-DD', the way the server writes a day. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
export const dateOf = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d || 1);
};
/** "Fri, 18 Dec", with the year when it is another one. */
export const dayName = (key: string) => {
  const d = dateOf(key);
  return d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', ...(d.getFullYear() === new Date().getFullYear() ? {} : { year: 'numeric' }) });
};

/** One month of days. `min` and `max` limit which can be pressed; `tint` colours a day. Without `onPick` it is only read. */
export function MonthGrid({
  month,
  onMonth,
  min,
  max,
  chosen,
  tint,
  onPick,
}: {
  month: Date;
  onMonth: (d: Date) => void;
  min?: string;
  max?: string;
  chosen?: string;
  tint?: (key: string) => { bg: string; say: string } | undefined;
  onPick?: (key: string) => void;
}) {
  const lead = (month.getDay() + 6) % 7; // the week starts on Monday
  const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
  const cells: (number | null)[] = [...Array<null>(lead).fill(null), ...Array.from({ length: count }, (_, i) => i + 1)];
  const turn = (by: number) => onMonth(new Date(month.getFullYear(), month.getMonth() + by, 1));
  const here = dayKey(month).slice(0, 7);
  const today = dayKey(new Date());
  return (
    <View style={{ gap: 12 }}>
      <Row gap={10}>
        <T size={20} lh={26} w={800} heading style={s.fill}>
          {month.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
        </T>
        <Arrow label="Earlier month" back off={!!min && here <= min.slice(0, 7)} onPress={() => turn(-1)} />
        <Arrow label="Later month" off={!!max && here >= max.slice(0, 7)} onPress={() => turn(1)} />
      </Row>
      <View>
        <Row>
          {WEEK.map((d) => (
            <T key={d} size={12} lh={18} w={700} color={c.soft} center style={s.cell}>
              {d}
            </T>
          ))}
        </Row>
        <View style={s.grid}>
          {cells.map((n, i) => {
            if (n === null) return <View key={`gap${i}`} style={s.cell} />;
            const key = `${here}-${two(n)}`;
            const gone = (!!min && key < min) || (!!max && key > max);
            const on = key === chosen;
            const look = tint?.(key);
            const name = dateOf(key).toLocaleDateString('en-IN', { day: 'numeric', month: 'long' });
            return (
              <View key={n} style={s.cell}>
                <Press
                  label={look ? `${name}: ${look.say}` : name}
                  accessibilityState={{ selected: on, disabled: gone || !onPick }}
                  disabled={gone || !onPick}
                  onPress={() => onPick?.(key)}
                  style={[s.day, key === today && s.dayToday, look && { backgroundColor: look.bg, borderColor: c.ink }, on && s.dayOn, on && shadow(2), gone && s.gone]}
                >
                  <T size={16} lh={20} w={on || look ? 800 : 600}>
                    {n}
                  </T>
                </Press>
              </View>
            );
          })}
        </View>
      </View>
    </View>
  );
}

/** Picks a day without a time, in a dialog. */
export function DayDialog({ value, min, max, onPick, onClose }: { value?: string; min?: string; max?: string; onPick: (key: string) => void; onClose: () => void }) {
  const [month, setMonth] = useState(() => {
    const d = dateOf(value || (max && max < dayKey(new Date()) ? max : dayKey(new Date())));
    return new Date(d.getFullYear(), d.getMonth(), 1);
  });
  return (
    <Modal visible transparent animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <Pressable accessible={false} style={s.back} onPress={onClose}>
        <Pressable accessible={false} style={s.box}>
          <Card lift={6} pad={[16, 16]} gap={12}>
            <MonthGrid month={month} onMonth={setMonth} min={min} max={max} chosen={value} onPick={onPick} />
            <Button title="Cancel" height={46} onPress={onClose} />
          </Card>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function Arrow({ label, back, off, onPress }: { label: string; back?: boolean; off?: boolean; onPress: () => void }) {
  return (
    <Press label={label} disabled={off} onPress={onPress} style={[s.arrow, off && s.gone]}>
      <Icon name={back ? 'back' : 'next'} size={18} stroke={2.75} />
    </Press>
  );
}

/** A number with a button on each side to take it down or up. Holding a button keeps it going. */
function Dial({ label, text, onDown, onUp }: { label: string; text: string; onDown: () => void; onUp: () => void }) {
  const running = useRef<ReturnType<typeof setInterval>>(undefined);
  const stop = () => clearInterval(running.current);
  const keep = (step: () => void) => () => {
    stop();
    running.current = setInterval(step, 90);
  };
  useEffect(() => stop, []);
  return (
    <Row style={s.dial}>
      <Press label={`${label} down`} onPress={onDown} onLongPress={keep(onDown)} onPressOut={stop} delayLongPress={350} style={s.dialEnd}>
        <T size={22} lh={26} w={800}>
          −
        </T>
      </Press>
      <T size={20} lh={26} w={800} center style={s.dialText}>
        {text}
      </T>
      <Press label={`${label} up`} onPress={onUp} onLongPress={keep(onUp)} onPressOut={stop} delayLongPress={350} style={s.dialEnd}>
        <T size={22} lh={26} w={800}>
          +
        </T>
      </Press>
    </Row>
  );
}

const s = StyleSheet.create({
  back: { flex: 1, backgroundColor: 'rgba(26,26,26,0.45)', justifyContent: 'center', padding: 20 },
  box: { width: '100%', maxWidth: 400, alignSelf: 'center' },
  fill: { flex: 1 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 2 },
  day: { width: 38, height: 38, borderRadius: 12, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: 'transparent' },
  dayOn: { backgroundColor: c.yellow, borderColor: c.ink },
  dayToday: { borderColor: c.line },
  gone: { opacity: 0.3 },
  arrow: { width: 38, height: 38, borderRadius: 12, borderWidth: 2.5, borderColor: c.ink, alignItems: 'center', justifyContent: 'center', backgroundColor: c.white },
  time: { justifyContent: 'center' },
  dial: { height: 44, borderRadius: 14, borderWidth: 2.5, borderColor: c.ink, backgroundColor: c.white, overflow: 'hidden' },
  dialEnd: { width: 32, height: '100%', alignItems: 'center', justifyContent: 'center' },
  dialText: { width: 30 },
  half: { flexDirection: 'row', height: 44, padding: 3, gap: 2, borderRadius: 14, borderWidth: 2.5, borderColor: c.ink, backgroundColor: c.white },
  halfTab: { paddingHorizontal: 9, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  halfOn: { backgroundColor: c.ink },
});
