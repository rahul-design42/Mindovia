import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm } from '@/ui/dialog';
import { back, Body, Button, Card, Field, Footer, Header, IconButton, Link, Row, Screen, T } from '@/ui/kit';
import { paiseOf, rupees, typedOf } from '@/ui/money';
import { dateOf, DayDialog, dayKey, dayName } from '@/ui/when';

import type { ClassFees, Plan } from './class-fees';

type Part = { key: string; _id?: string; title: string; amount: string; dueOn: string };

/** A fee of a class, in one or more instalments. Params: id (class), plan when one is changed. */
export default function FeePlanScreen() {
  const { id, plan } = useLocalSearchParams<{ id?: string; plan?: string }>();
  const { data, error, reload } = useLoad<ClassFees>(id ? `/fees/class/${id}` : null);
  const found = data?.plans.find((p) => p._id === plan);
  return (
    <Screen>
      {data && (!plan || found) ? (
        <Form key={plan ?? 'new'} data={data} plan={found} />
      ) : (
        <>
          <Header title="Fee" />
          <Body>
            <Waiting error={data ? 'This fee is no longer there.' : id ? error : 'Open a class from Fees.'} retry={reload} />
          </Body>
        </>
      )}
    </Screen>
  );
}

/** The same day a month later, or the last day of a shorter month. */
const monthLater = (key: string) => {
  const d = dateOf(key);
  const last = new Date(d.getFullYear(), d.getMonth() + 2, 0).getDate();
  return dayKey(new Date(d.getFullYear(), d.getMonth() + 1, Math.min(d.getDate(), last)));
};

function Form({ data, plan }: { data: ClassFees; plan?: Plan }) {
  const [title, setTitle] = useState(plan?.title ?? '');
  const [made, setMade] = useState(1);
  const [parts, setParts] = useState<Part[]>(
    () => plan?.parts.map((p) => ({ key: p._id, _id: p._id, title: p.title, amount: typedOf(p.amount), dueOn: p.dueOn })) ?? [{ key: 'new0', title: '', amount: '', dueOn: '' }],
  );
  const [day, setDay] = useState('');
  const [removing, setRemoving] = useState(false);
  const { busy, error, run } = useAction();
  const change = (key: string, more: Partial<Part>) => setParts(parts.map((p) => (p.key === key ? { ...p, ...more } : p)));
  const amounts = parts.map((p) => paiseOf(p.amount));
  const ready = !!title.trim() && parts.every((p, i) => amounts[i] && p.dueOn);
  const add = () => {
    // Instalments are mostly alike: the next one copies the last, a month on.
    const last = parts[parts.length - 1];
    setParts([...parts, { key: `new${made}`, title: '', amount: last.amount, dueOn: last.dueOn ? monthLater(last.dueOn) : '' }]);
    setMade(made + 1);
  };
  const save = () =>
    run(async () => {
      const body = { title, parts: parts.map((p, i) => ({ _id: p._id, title: p.title, amount: amounts[i], dueOn: p.dueOn })) };
      if (plan) await api.put(`/fees/plans/${plan._id}`, body);
      else await api.post(`/fees/class/${data.class._id}/plans`, body);
      back();
    });
  const picking = parts.find((p) => p.key === day);
  return (
    <>
      <Header
        title={plan ? 'Change the fee' : 'New fee'}
        subtitle={data.class.name}
        right={plan ? <IconButton icon="trash" label="Remove this fee" onPress={() => setRemoving(true)} /> : undefined}
      />
      <Body>
        <Field label="Name" value={title} onChangeText={setTitle} maxLength={80} placeholder="For example: Tuition 2026-27" />
        {parts.map((p, i) => (
          <Card key={p.key} lift={4} gap={10}>
            {parts.length > 1 ? (
              <Row gap={10}>
                <T size={15} w={800} style={{ flex: 1 }}>{`Instalment ${i + 1}`}</T>
                <Link title="Remove" onPress={() => setParts(parts.filter((x) => x.key !== p.key))} />
              </Row>
            ) : null}
            {parts.length > 1 ? <Field label="Name, if it has one" value={p.title} onChangeText={(v) => change(p.key, { title: v })} maxLength={60} /> : null}
            <Field label="Amount in rupees" value={p.amount} onChangeText={(v) => change(p.key, { amount: v.replace(/[^\d.,]/g, '') })} keyboardType="decimal-pad" maxLength={14} />
            <Button title={p.dueOn ? `Due ${dayName(p.dueOn)}` : 'Choose when it is due'} icon="calendar" height={44} onPress={() => setDay(p.key)} />
          </Card>
        ))}
        {parts.length < 24 ? <Button title="Add an instalment" icon="plus" height={44} onPress={add} /> : null}
        {parts.length > 1 ? (
          <T w={800} center>
            {`${rupees(amounts.reduce<number>((n, a) => n + (a ?? 0), 0))} in all`}
          </T>
        ) : null}
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button title={busy ? 'Saving…' : 'Save'} dark iconRight="check" flex off={busy || !ready} onPress={save} />
      </Footer>
      {picking ? (
        <DayDialog
          value={picking.dueOn || undefined}
          onClose={() => setDay('')}
          onPick={(d) => {
            change(picking.key, { dueOn: d });
            setDay('');
          }}
        />
      ) : null}
      <Confirm
        open={removing}
        title={`Remove ${plan?.title ?? 'this fee'}?`}
        text="Nobody owes it any more. What was paid stays with each student."
        yes={busy ? 'Removing…' : 'Remove'}
        bad
        busy={busy}
        onYes={async () => {
          const ok = await run(() => api.delete(`/fees/plans/${plan!._id}`));
          setRemoving(false);
          if (ok) back();
        }}
        onNo={() => setRemoving(false)}
      />
    </>
  );
}
