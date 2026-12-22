/**
 * What a new password must be. Passwords people already have keep working; this is asked when one is made or changed.
 * Answers what is wrong with it, or ''.
 */
const COMMON = new Set(('password passw pass qwerty qwertyuiop qwert asdf asdfgh asdfghjkl zxcvbn zxcvbnm qazwsx abc abcd abcde abcdef abcdefgh '
  + 'admin administrator root user guest login welcome letmein iloveyou love loveyou india bharat hindustan delhi mumbai krishna ganesh jaihind '
  + 'jaishreeram shriram sairam omsairam cricket football student teacher school college exam examination study mindovia mindoviaa demo test testing secret '
  + 'master dragon monkey sunshine princess superman batman pokemon google facebook instagram changeme default computer hello').split(' '));
const plain = (s: string) => s.toLowerCase().replace(/@/g, 'a').replace(/0/g, 'o').replace(/[$5]/g, 's').replace(/3/g, 'e').replace(/[1!]/g, 'i');
const letters = (s: string) => s.replace(/[^a-z]/g, '');

export const passwordProblem = (password: string, who: { username?: string; email?: string; displayName?: string } = {}) => {
  if (password.length < 8) return 'Use at least 8 characters in your password';
  if (!/[a-z]/i.test(password) || !/[0-9]/.test(password)) return 'Use letters and at least one number in your password';
  const low = password.toLowerCase();
  // The word in it, with the digits around it taken off: "Password123", "p@ssw0rd1", "qwerty2024".
  const words = [letters(low), letters(plain(password.replace(/^[^a-z]+|[^a-z]+$/gi, '')))];
  // "12345678a": nothing much is left once the digits in a row are taken out.
  const rest = low.replace(/0?12345(?:6(?:7(?:8(?:90?)?)?)?)?|987654(?:3(?:2(?:10?)?)?)?/g, '');
  if (rest.length < 4 || words.some((w) => COMMON.has(w)) || new Set(low).size < 5) return 'That password is easy to guess. Choose another';
  const names = [who.username, who.email?.split('@')[0], ...(who.displayName ?? '').split(/\s+/)]
    .map((n) => (n ?? '').toLowerCase()).filter((n) => n.length >= 4);
  // A name with a few characters added is the first thing somebody who knows the person tries.
  if (names.some((n) => low.includes(n) && low.length - n.length < 6)) return 'Do not use your name or email in your password';
  return '';
};
