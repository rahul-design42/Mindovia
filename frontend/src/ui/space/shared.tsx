import { type Institution, isAdmin } from '@/ui/data';
import { Icon } from '@/ui/icons';
import { Press, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

export type Space = Institution & { stats: { students: number; teachers: number; classes: number } };

/** What this person may do in the institution. Nothing is made in one that is not open yet. */
export const can = (space: Space) => {
  const admin = isAdmin(space.myRole);
  const open = space.status === 'Active';
  return { admin, owner: space.myRole === 'Owner', staff: open && (admin || space.myRole === 'Teacher'), open };
};

/** The dashed row that starts something new. */
export function AddRow({ title, onPress }: { title: string; onPress: () => void }) {
  return (
    <Press
      row
      gap={12}
      onPress={onPress}
      style={{ paddingVertical: 12, paddingHorizontal: 16, borderRadius: 20, borderWidth: 2.5, borderColor: c.ink, borderStyle: 'dashed' }}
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
