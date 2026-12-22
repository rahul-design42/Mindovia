import mongoose from 'mongoose';
import User from '../../models/User';
import Class from '../../models/Class';
import Institution from '../../models/Institution';
import InstitutionMember from '../../models/InstitutionMember';
import { SHUT } from '../../utils/membership';
import { isChild } from '../../utils/age';

/*
 * Who may write to whom, worked out fresh from where people are now. Leaving an institution or a class therefore
 * ends at once what it allowed.
 *
 * Two adults: any shared institution. Two children: the same.
 * A platform admin and any other adult: always, so that Mindoviaa can reach the people who use it.
 * An adult and a child: only a class they share (its teacher, a subject's teacher or an adult classmate), unless the
 * institution has turned this off; and the institution's own account, which is the institution and not a person.
 */

export const linksOf = async (people: unknown[]) => {
  const ids = [...new Set(people.map(String))].filter((id) => mongoose.isValidObjectId(id));
  const users = await User.find({ _id: { $in: ids } }).select('globalRole birthDate').lean<any[]>();
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const children = ids.filter((id) => isChild(byId.get(id)));

  const members = await InstitutionMember.find({ userId: { $in: ids }, status: 'Active' }).select('userId institutionId role').lean<any[]>();
  const places = await Institution.find({ _id: { $in: members.map((m) => m.institutionId) }, status: { $nin: SHUT } })
    .select('settings.childChat ownerId').lean<any[]>();
  const open = new Map(places.map((p) => [String(p._id), p]));
  const placesOf = new Map<string, Set<string>>(ids.map((id) => [id, new Set<string>()]));
  for (const m of members) if (open.has(String(m.institutionId))) placesOf.get(String(m.userId))!.add(String(m.institutionId));

  // Child -> the people of their classes.
  const classmates = new Map<string, Set<string>>(children.map((id) => [id, new Set<string>()]));
  if (children.length && ids.length > 1) {
    const classes = await Class.find({ students: { $in: children } }).select('institutionId teacherId subjects.teacherId students').lean<any[]>();
    for (const k of classes) {
      const place = String(k.institutionId);
      if (!open.has(place) || open.get(place).settings?.childChat === false) continue;
      const inPlace = (id: string) => !!placesOf.get(id)?.has(place);
      const all = [k.teacherId, ...(k.subjects ?? []).map((s: any) => s.teacherId), ...k.students].map(String);
      for (const child of children) {
        if (!inPlace(child) || !k.students.some((s: any) => String(s) === child)) continue;
        for (const id of all) if (inPlace(id)) classmates.get(child)!.add(id);
      }
    }
  }

  const child = (id: unknown) => classmates.has(String(id));
  const admin = (id: unknown) => byId.get(String(id))?.globalRole === 'Platform Admin';
  const shares = (a: unknown, b: unknown) => {
    const mine = placesOf.get(String(a)), theirs = placesOf.get(String(b));
    return !!mine && !!theirs && [...mine].some((p) => theirs.has(p));
  };
  /** The institution's own account, for someone who is in it. */
  const isPlace = (id: string, ofWhom: string) =>
    byId.get(id)?.globalRole === 'Institution Admin' && [...(placesOf.get(ofWhom) ?? [])].some((p) => String(open.get(p).ownerId) === id);
  const linked = (x: unknown, y: unknown): boolean => {
    const a = String(x), b = String(y);
    if (!byId.has(a) || !byId.has(b)) return false;
    if (!child(a) && !child(b) && (admin(a) || admin(b))) return true;
    if (child(a) === child(b)) return shares(a, b);
    const [kid, adult] = child(a) ? [a, b] : [b, a];
    return classmates.get(kid)!.has(adult) || isPlace(adult, kid);
  };
  return { child, admin, shares, linked, anyChild: children.length > 0 };
};
export type Links = Awaited<ReturnType<typeof linksOf>>;

/** People of a group who may not be together in it: each child with everyone they are not linked to. */
export const clashes = (links: Links, ids: string[]) => {
  const count = new Map<string, number>();
  if (!links.anyChild) return count;
  for (let i = 0; i < ids.length; i++) {
    for (let j = i + 1; j < ids.length; j++) {
      if ((!links.child(ids[i]) && !links.child(ids[j])) || links.linked(ids[i], ids[j])) continue;
      for (const id of [ids[i], ids[j]]) count.set(id, (count.get(id) ?? 0) + 1);
    }
  }
  return count;
};
