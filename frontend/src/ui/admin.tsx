import { View } from 'react-native';

import { Row, T } from './kit';
import { c } from './theme';

/* Small parts the platform admin screens share. */

export type AdminUser = {
  _id: string;
  displayName: string;
  username: string;
  email: string;
  avatar?: string;
  globalRole: string;
  emailVerified: boolean;
  deletionStatus: string;
  suspended: boolean;
  suspendReason: string;
  createdAt: string;
  lastSeen: string | null;
};
/** An institution's own account is shown as that, not by the role's internal name. */
export const roleName = (role: string) =>
  role === 'Institution Admin' ? 'Institution account' : role === 'Platform Admin' ? 'Platform admin' : role;
export const userState = (u: AdminUser) =>
  u.suspended
    ? { tag: 'Suspended', bg: c.coral }
    : u.deletionStatus !== 'Active'
      ? { tag: 'Being deleted', bg: c.coral }
      : u.emailVerified
        ? { tag: 'Active', bg: c.green }
        : { tag: 'Unverified', bg: c.yellow };
export const placeState = (status: string) =>
  status === 'Active'
    ? { tag: 'Open', bg: c.green }
    : status === 'Pending Approval'
      ? { tag: 'Waiting', bg: c.yellow }
      : status === 'Suspended'
        ? { tag: 'Suspended', bg: c.coral }
        : status === 'Rejected'
          ? { tag: 'Not approved', bg: c.coral }
          : { tag: status, bg: c.white };

/** Facts in two columns: a name on the left, its value on the right. */
export function Facts({ items }: { items: [string, string | number][] }) {
  return (
    <View style={{ gap: 8 }}>
      {items.map(([name, value]) => (
        <Row key={name} gap={12} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <T size={15} lh={21} w={600} color={c.soft}>
            {name}
          </T>
          <T size={15} lh={21} w={700} style={{ flexShrink: 1, textAlign: 'right' }}>
            {value}
          </T>
        </Row>
      ))}
    </View>
  );
}
