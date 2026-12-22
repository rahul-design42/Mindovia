import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { SITE } from '@/services/api';
import { openLink } from '@/ui/files';
import { Logo } from '@/ui/logo';
import { Icon, type IconName } from '@/ui/icons';
import { Button, Card, Col, go, Link, Press, replace, Row, T, Tile, useTitle } from '@/ui/kit';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

import { move } from './motion';
import { People } from './people';
import { CheckArt, ClockArt, Roomy, Shelf, Thing, UploadArt } from './things';

const Brand = ({ size = 56 }: { size?: number }) => (
  <Row gap={12}>
    <Logo size={size} />
    <T size={size * 0.54} lh={size * 0.66} w={800}>
      Mindoviaa
    </T>
  </Row>
);

type Point = [IconName, string, string, string];
const ALONE: Point[] = [
  ['clock', c.blue, 'Practice', 'Pick a subject and how many questions, with a clock or without.'],
  ['target', c.green, 'Weak topics', 'See where marks are lost and practise only those questions.'],
  ['bookmark', c.coral, 'Revision on time', 'What you got wrong comes back after 1, 3, 7 and 16 days.'],
];
const PLACE: Point[] = [
  ['grad', c.purple, 'Exams and results', 'Set a paper, mark it, see ranks and which questions went wrong.'],
  ['pencil', c.yellow, 'Homework and library', 'Give work, check it, and keep notes and lectures in one place.'],
  ['check', c.green, 'Attendance and fees', 'Mark a class in a minute. Know who has paid and give receipts.'],
  ['chat', c.blue, 'Messages', 'Teachers and classes talk inside the institution.'],
];

const STEPS: [string, React.ReactNode][] = [
  ['Upload a printed paper', <UploadArt key="1" />],
  ['Check the questions', <CheckArt key="2" />],
  ['Take it with a clock', <ClockArt key="3" />],
];
const SUBJECTS: [string, IconName][] = [
  ['Physics', 'target'],
  ['Chemistry', 'filter'],
  ['Maths', 'grid'],
  ['Biology', 'eye'],
  ['English', 'book'],
  ['History', 'clock'],
  ['Geography', 'globe'],
  ['Economics', 'chart'],
  ['Hindi', 'pencil'],
  ['Computer Science', 'key'],
];

/** The first page in a wide window. */
export function Landing() {
  useTitle('Mindoviaa');
  return (
    <ScrollView style={{ flex: 1, backgroundColor: c.cream }}>
      <View style={s.page}>
        <Row style={s.top}>
          <Brand />
          <Row gap={12}>
            <Button title="Sign in" height={46} padX={22} onPress={() => go('signIn')} />
            <Button title="Create account" dark height={46} size={16} padX={22} onPress={() => go('signUp')} />
          </Row>
        </Row>

        <Row gap={56} style={s.hero}>
          <Col gap={22} style={{ flex: 1.1, minWidth: 0 }} {...move('rise')}>
            <T size={60} lh={66} w={800} heading>
              Turn any question paper into <Text {...move('marker')}>practice.</Text>
            </T>
            <T size={20} lh={30} w={600} color={c.soft} style={{ maxWidth: 520 }}>
              For students who prepare, and for the schools and coaching centres that teach them.
            </T>
            <Row gap={14} style={{ marginTop: 4 }}>
              <Button title="Create account" dark arrow height={56} padX={28} onPress={() => go('signUp')} />
              <Button title="I have an account" height={56} size={18} padX={24} onPress={() => go('signIn')} />
            </Row>
          </Col>
          <View style={{ flex: 1, minWidth: 0 }}>
            <View style={s.sun} {...move('pop')} />
            <View>
              <People />
            </View>
            <Thing name="plane" size={78} how="plane" style={{ top: -62, left: -34 }} />
            <Thing name="bulb" size={62} delay={900} style={{ top: -66, right: 60 }} />
            <Thing name="star" size={46} how="sway" style={{ top: 168, left: -52 }} />
          </View>
        </Row>
      </View>

      <Strip />

      <View style={s.page}>
        <Steps />

        <Points title="Study on your own" points={ALONE} />
        <Points title="Run your institution" points={PLACE} />

        <View style={s.shelf} {...move('reveal')}>
          <Shelf />
        </View>
        <Row gap={22} style={s.foot}>
          <T size={15} w={600} color={c.soft} style={{ flex: 1 }}>
            Mindoviaa
          </T>
          <Link title="Privacy policy" onPress={() => void openLink(`${SITE}/privacy`)} />
          <Link title="Terms of use" onPress={() => void openLink(`${SITE}/terms`)} />
          <Link title="Delete an account" onPress={() => void openLink(`${SITE}/delete-account`)} />
        </Row>
      </View>
    </ScrollView>
  );
}

function Points({ title, points }: { title: string; points: Point[] }) {
  return (
    <Col gap={18} style={{ marginTop: 72 }}>
      <T size={32} lh={40} w={800} heading>
        {title}
      </T>
      <Grid fit min={240} gap={18} style={{ alignItems: 'stretch' } as object}>
        {points.map(([icon, bg, name, text]) => (
          <View key={name} {...move('reveal')}>
            <Card bg={bg} lift={5} pad={20} gap={10} style={{ flexGrow: 1 }}>
              <Tile size={48}>
                <Icon name={icon} />
              </Tile>
              <T size={21} lh={27} w={800}>
                {name}
              </T>
              <T size={16} lh={24} w={600}>
                {text}
              </T>
            </Card>
          </View>
        ))}
      </Grid>
    </Col>
  );
}

/** From a paper to an exam, in three pictures. */
function Steps() {
  return (
    <Col gap={18} style={{ marginTop: 72 }}>
      <T size={32} lh={40} w={800} heading>
        From a paper to an exam
      </T>
      <Row gap={18} style={{ alignItems: 'center' }}>
        {STEPS.map(([name, art], i) => (
          <React.Fragment key={name}>
            {i ? (
              <View {...move('reveal')}>
                <Icon name="next" size={34} />
              </View>
            ) : null}
            <View style={{ flex: 1, minWidth: 0 }} {...move('reveal')}>
              <Card lift={5} pad={22} gap={14} style={{ alignItems: 'center' }}>
                {art}
                <T size={20} lh={26} w={800} style={{ textAlign: 'center' }}>
                  {name}
                </T>
              </Card>
            </View>
          </React.Fragment>
        ))}
      </Row>
    </Col>
  );
}

/** Subjects that slide past. The row is there more than once, so that it has no end, also on a very wide screen. */
function Strip() {
  return (
    <View aria-hidden style={s.strip}>
      <View style={s.stripRow} {...move('strip')}>
        {[0, 1, 2, 3].map((half) => (
          <View key={half} style={s.stripHalf}>
            {SUBJECTS.map(([name, icon]) => (
              <Row key={name} gap={12}>
                <Icon name={icon} size={24} />
                <T size={22} lh={30} w={800} lines={1}>
                  {name}
                </T>
              </Row>
            ))}
          </View>
        ))}
      </View>
    </View>
  );
}

/** Beside signing in and signing up. */
export function AuthSide() {
  return (
    <View style={s.side}>
      <Thing name="plane" size={84} how="plane" style={{ top: 48, right: 64 }} />
      <Roomy>
        <Thing name="bulb" size={60} delay={900} style={{ bottom: 44, right: 48 }} />
        <Thing name="sums" size={50} how="sway" delay={2100} style={{ bottom: 36, left: 56 }} />
      </Roomy>
      <Press label="Mindoviaa, first page" onPress={() => replace('welcome')} style={{ alignSelf: 'flex-start' }}>
        <Brand size={62} />
      </Press>
      <Col gap={34} style={{ flex: 1, justifyContent: 'center', maxWidth: 560 }}>
        <T size={48} lh={54} w={800}>
          Turn any question paper into <Text {...move('marker')}>practice.</Text>
        </T>
        <View {...move('rise', 120)}>
          <People />
        </View>
      </Col>
    </View>
  );
}

const s = StyleSheet.create({
  page: { width: '100%', maxWidth: 1240, alignSelf: 'center', paddingHorizontal: 40, paddingBottom: 28 },
  top: { justifyContent: 'space-between', paddingVertical: 22 },
  hero: { alignItems: 'center', paddingTop: 84, paddingBottom: 40 },
  sun: { position: 'absolute', top: '4%', left: '14%', width: '78%', aspectRatio: 1, borderRadius: 999, backgroundColor: c.purple },
  strip: { overflow: 'hidden', backgroundColor: c.yellow, borderTopWidth: 2.5, borderBottomWidth: 2.5, borderColor: c.ink, marginTop: 24 },
  stripRow: { flexDirection: 'row', alignSelf: 'flex-start' },
  stripHalf: { flexDirection: 'row', flexShrink: 0, gap: 54, paddingRight: 54, paddingVertical: 14 },
  shelf: { alignItems: 'flex-end', marginTop: 72, marginBottom: -2 },
  foot: { paddingTop: 18, borderTopWidth: 2, borderColor: c.line, flexWrap: 'wrap' },
  side: { overflow: 'hidden', backgroundImage: 'radial-gradient(#1A1A1A22 2px, transparent 2.5px)', backgroundSize: '26px 26px', flex: 1, minWidth: 0, backgroundColor: c.purple, borderRightWidth: 2.5, borderColor: c.ink, padding: 44 },
});
