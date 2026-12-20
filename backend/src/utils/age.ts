/** Under this age a person is a child: who may write to them is limited. */
export const ADULT_AGE = 18;

export const ageOn = (born: Date, now = new Date()) => {
  const years = now.getUTCFullYear() - born.getUTCFullYear();
  const before = now.getUTCMonth() - born.getUTCMonth() || now.getUTCDate() - born.getUTCDate();
  return before < 0 ? years - 1 : years;
};

/** Reads "2011-04-30". Null when it is no real day, or no age a person could have. */
export const readBirthDate = (value: unknown): Date | null => {
  const text = String(value ?? '');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(text)) return null;
  const date = new Date(`${text}T00:00:00Z`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== text) return null;
  const age = ageOn(date);
  return age >= 3 && age <= 110 ? date : null;
};

/**
 * Only student accounts can belong to a child; the others are for adults, who say so when they sign up.
 * A student whose date of birth is not known yet is treated as a child.
 */
export const isChild = (u: any) => !!u && ['Student', 'User'].includes(u.globalRole) && (!u.birthDate || ageOn(new Date(u.birthDate)) < ADULT_AGE);
