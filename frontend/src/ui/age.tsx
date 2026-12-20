import { useState } from 'react';

import { SITE } from '@/services/api';
import { openLink } from './files';
import { Col, Field, Run, T } from './kit';
import { c } from './theme';

/* Date of birth, and the line about the terms. */

/** "30 / 04 / 2011" to "2011-04-30", or '' while it is no day that could be someone's birthday. */
const read = (typed: string) => {
  const [d, m, y] = typed.split(' / ').map(Number);
  if (typed.length < 14) return '';
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return '';
  const age = ageOf(date.toISOString());
  return age >= 3 && age <= 110 ? date.toISOString().slice(0, 10) : '';
};
const ageOf = (iso: string) => {
  const born = new Date(iso);
  const now = new Date();
  const before = now.getUTCMonth() - born.getUTCMonth() || now.getUTCDate() - born.getUTCDate();
  return now.getUTCFullYear() - born.getUTCFullYear() - (before < 0 ? 1 : 0);
};

export type Age = { typed: string; birthDate: string };
export const NO_AGE: Age = { typed: '', birthDate: '' };
export const ageOk = (age: Age) => !!age.birthDate;
/** What the server is sent. */
export const ageFields = (age: Age) => ({ birthDate: age.birthDate });

export function AgeFields({ value, onChange }: { value: Age; onChange: (age: Age) => void }) {
  const [left, setLeft] = useState(false);
  const type = (raw: string) => {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    const typed = [digits.slice(0, 2), digits.slice(2, 4), digits.slice(4)].filter(Boolean).join(' / ');
    onChange({ typed, birthDate: read(typed) });
  };
  const wrong = !value.birthDate && (value.typed.length >= 14 || (left && !!value.typed));
  return (
    <>
      <Col gap={4}>
        <Field
          label="Date of birth"
          placeholder="DD / MM / YYYY"
          value={value.typed}
          onChangeText={type}
          onBlur={() => setLeft(true)}
          keyboardType="number-pad"
          autoComplete="birthdate-full"
        />
        {wrong ? (
          <T size={14} lh={18} w={700} color={c.bad}>
            Enter the day, month and year
          </T>
        ) : null}
      </Col>
    </>
  );
}

/** Shown over the button that makes an account. `adult`: for accounts that are not a student's. */
export function Agree({ adult }: { adult?: boolean }) {
  const link = (title: string, page: string) => (
    <Run w={800} color={c.link} onPress={() => openLink(`${SITE}/${page}`)}>
      {title}
    </Run>
  );
  return (
    <T size={14} lh={19} w={600} color={c.soft} center>
      {adult ? 'By creating an account you confirm that you are 18 or older, and agree to the ' : 'By continuing you agree to the '}
      {link('terms', 'terms')}
      {' and the '}
      {link('privacy policy', 'privacy')}
    </T>
  );
}
