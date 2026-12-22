import { View } from 'react-native';

import { type Institution, isAdmin, TINTS } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Card, Press, T, Tag, Tile } from '@/ui/kit';
import { Avatar } from '@/ui/pictures';
import { c } from '@/ui/theme';
import { Grid, useWide } from '@/ui/wide';

export type Space = Institution & {
  /** A platform admin looks at it, and can change nothing in it. Set from the answer of the server. */
  viewing?: boolean;
  stats: { students: number; teachers: number; classes: number };
  /** The name of the person's role here, as the institution calls it. */
  myTitle?: string | null;
  /** Join requests still to be answered, for those who answer them. */
  waiting?: number;
  /** For a student: homework not handed in whose time is not up. For a teacher: work handed in to them and not checked. */
  homeworkToDo?: number;
  homeworkToCheck?: number;
  /** In paise. For a student: what they owe. For those who look after fees: payments to confirm. */
  fees?: { outstanding?: number; overdue?: number; toConfirm?: number };
  /** For a student: their percentage. For staff: whether they see attendance, and how many sheets they still have to take today. */
  attendance?: { percent?: number | null; low?: boolean; see?: boolean; toTake?: number };
};

/** Suspended or closed: only its front page can be read. */
export const isShut = (space: { status: string }) => ['Suspended', 'Rejected', 'Closing', 'Closed', 'Archived'].includes(space.status);

/**
 * What this person may do in the institution. `may` asks about one permission (see the server's list);
 * nothing is made in an institution that is not open yet.
 */
export const can = (space: Institution & { viewing?: boolean }) => {
  const admin = isAdmin(space.myRole);
  const open = space.status === 'Active';
  const allowed = space.viewing ? [] : (space.myPermissions ?? []);
  return {
    admin,
    owner: space.myRole === 'Owner',
    open,
    staff: open && !!space.myRole && space.myRole !== 'Student',
    student: space.myRole === 'Student',
    /** Allowed, whether or not the institution is open yet. */
    holds: (permission: string) => allowed.includes(permission),
    /** Allowed, and the institution is open. */
    may: (permission: string) => open && allowed.includes(permission),
  };
};

/** The dashed row that starts something new. */
export function AddRow({ title, onPress }: { title: string; onPress: () => void }) {
  const wide = useWide();
  return (
    <Press
      row
      gap={12}
      onPress={onPress}
      style={[{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, borderWidth: 2.5, borderColor: c.ink, borderStyle: 'dashed' }, wide && { alignSelf: 'flex-start', minWidth: 320 }]}
    >
      <Tile size={46}>
        <Icon name="plus" />
      </Tile>
      <T size={17} w={700}>
        {title}
      </T>
    </Press>
  );
}

export function Quiet({ text }: { text: string }) {
  return (
    <T size={15} lh={21} w={600} color={c.soft}>
      {text}
    </T>
  );
}

export function Heading({ title }: { title: string }) {
  return (
    <T size={19} lh={24} w={800} heading>
      {title}
    </T>
  );
}

export type PersonCardData = { _id: string; displayName: string; avatar?: string; title?: string };

/** People as small square cards, three to a row on a phone, each in one of the theme's colours in turn. A card opens the person when onOpen is given. */
export function PeopleGrid({ people, onOpen }: { people: PersonCardData[]; onOpen?: (id: string) => void }) {
  const wide = useWide();
  const width = wide ? undefined : ('31%' as const);
  const cards = people.map((p, i) => {
    const special = !!p.title && p.title !== 'Teacher' && p.title !== 'Student';
    const card = (
      <Card
        bg={TINTS[i % TINTS.length]}
        lift={3}
        pad={[10, 8]}
        gap={8}
        style={{ alignItems: 'center', justifyContent: 'center', aspectRatio: 0.84 }}
      >
        <Avatar uri={p.avatar} name={p.displayName} size={38} bg={c.white} />
        <T size={14} lh={17} w={700} lines={special ? 1 : 2} center>
          {p.displayName}
        </T>
        {special ? <Tag title={p.title!} style={{ maxWidth: '100%', alignSelf: 'center' }} /> : null}
      </Card>
    );
    return onOpen ? (
      <Press key={p._id} label={p.displayName} onPress={() => onOpen(p._id)} style={{ width }}>
        {card}
      </Press>
    ) : (
      <View key={p._id} style={{ width }}>
        {card}
      </View>
    );
  });
  return wide ? (
    <Grid min={140} gap={14}>
      {cards}
    </Grid>
  ) : (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>{cards}</View>
  );
}
