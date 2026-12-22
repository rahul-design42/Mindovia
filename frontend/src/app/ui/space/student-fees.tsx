import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { CheckLine } from '@/ui/inputs';
import { Body, Button, Card, Chips, Field, go, Header, Row, Screen, T } from '@/ui/kit';
import { paiseOf, rupees, typedOf } from '@/ui/money';
import { type Account, type Line, Lines, Owed, Payments } from '@/ui/space/fees';
import { Heading, Quiet } from '@/ui/space/shared';
import { DayDialog, dayKey, dayName } from '@/ui/when';
import { Split } from '@/ui/wide';

type Data = Account & { student: { _id: string; displayName: string }; here: boolean };
const WAYS = [
  ['Cash', 'cash'],
  ['UPI', 'upi'],
  ['Bank', 'bank'],
  ['Cheque', 'cheque'],
];

/** One student's fees, for those who look after them: money taken, discounts. Params: id (institution), user. */
export default function StudentFeesScreen() {
  const { id, user } = useLocalSearchParams<{ id?: string; user?: string }>();
  const { data, error, viewing, reload } = useLoad<Data>(id && user ? `/fees/space/${id}/students/${user}` : null);
  const [taking, setTaking] = useState(false);
  const [line, setLine] = useState<Line | null>(null);
  return (
    <Screen size="page">
      <Header title={data?.student.displayName ?? 'Fees'} subtitle={data ? 'Fees' : undefined} />
      <Body>
        {!data ? (
          <Waiting error={id && user ? error : 'Open a student from Fees.'} retry={reload} />
        ) : (
          <Split
            first
            width={380}
            side={
              <>
                <Owed data={data} />
                {viewing ? null : taking ? (
                  <Take
                    institution={id!}
                    data={data}
                    cancel={() => setTaking(false)}
                    done={async () => {
                      await reload();
                      setTaking(false);
                    }}
                  />
                ) : (
                  <Button title="Take a payment" dark iconRight="plus" onPress={() => setTaking(true)} />
                )}
              </>
            }
            main={
              <>
                {data.lines.length ? <Heading title="Fees" /> : <Quiet text="No fees set for this student." />}
                {line ? (
                  <Adjust
                    key={line._id}
                    line={line}
                    more={data.lines.some((l) => l.planId === line.planId && l.dueOn > line.dueOn)}
                    cancel={() => setLine(null)}
                    done={async () => {
                      await reload();
                      setLine(null);
                    }}
                  />
                ) : (
                  <Lines lines={data.lines} onPress={viewing ? undefined : setLine} />
                )}
                {data.payments.length ? <Heading title="Payments" /> : null}
                <Payments payments={data.payments} />
              </>
            }
          />
        )}
      </Body>
    </Screen>
  );
}

function Take({ institution, data, done, cancel }: { institution: string; data: Data; done: () => Promise<void>; cancel: () => void }) {
  const next = data.lines.find((l) => l.left);
  const [amount, setAmount] = useState(typedOf(data.overdue || next?.left || 0));
  const [way, setWay] = useState(0);
  const [reference, setReference] = useState('');
  const [paidOn, setPaidOn] = useState(data.today);
  const [note, setNote] = useState('');
  const [picking, setPicking] = useState(false);
  const { busy, error, run } = useAction();
  const paise = paiseOf(amount);
  return (
    <Card lift={5} gap={12}>
      <Field label="Amount in rupees" value={amount} onChangeText={(v) => setAmount(v.replace(/[^\d.,]/g, ''))} keyboardType="decimal-pad" maxLength={14} />
      <Chips items={WAYS.map(([name]) => name)} initial={[0]} onPick={(p) => setWay(p[0] ?? 0)} />
      {way ? <Field label={way === 3 ? 'Cheque number' : 'Reference'} value={reference} onChangeText={setReference} maxLength={60} autoCapitalize="characters" /> : null}
      <Button title={paidOn === data.today ? 'Paid today' : `Paid ${dayName(paidOn)}`} icon="calendar" height={44} onPress={() => setPicking(true)} />
      <Field label="Note on the receipt, if any" value={note} onChangeText={setNote} maxLength={200} />
      <Note bad text={error} />
      <Row gap={10}>
        <Button title="Cancel" height={46} flex onPress={cancel} />
        <Button
          title={busy ? 'Saving…' : 'Received'}
          dark
          height={46}
          flex
          off={busy || !paise}
          onPress={async () => {
            let receipt = '';
            const ok = await run(async () => {
              const res = await api.post(`/fees/space/${institution}/payments`, { studentId: data.student._id, amount: paise, method: WAYS[way][1], reference, paidOn, note });
              receipt = res.data.data._id;
            });
            if (!ok) return;
            await done();
            go('feeReceipt', { id: receipt });
          }}
        />
      </Row>
      {picking ? (
        <DayDialog
          value={paidOn}
          max={dayKey(new Date())}
          onClose={() => setPicking(false)}
          onPick={(d) => {
            setPaidOn(d);
            setPicking(false);
          }}
        />
      ) : null}
    </Card>
  );
}

/** A discount for this student, or that they do not pay an instalment at all. */
function Adjust({ line, more, done, cancel }: { line: Line; more: boolean; done: () => Promise<void>; cancel: () => void }) {
  const [discount, setDiscount] = useState(typedOf(line.discount));
  const [waived, setWaived] = useState(line.state === 'waived');
  const [reason, setReason] = useState(line.reason);
  const [rest, setRest] = useState(false);
  const { busy, error, run } = useAction();
  const off = waived ? line.amount : discount.trim() ? paiseOf(discount) : 0;
  return (
    <Card lift={5} gap={12}>
      <T size={17} w={800}>
        {line.title}
      </T>
      <T size={15} lh={20} w={600}>{`${rupees(line.amount)}, due ${dayName(line.dueOn)}`}</T>
      <CheckLine title="Do not charge this" on={waived} onChange={setWaived} />
      {waived ? null : <Field label="Discount in rupees" value={discount} onChangeText={(v) => setDiscount(v.replace(/[^\d.,]/g, ''))} keyboardType="decimal-pad" maxLength={14} />}
      <Field label="Reason" value={reason} onChangeText={setReason} maxLength={200} placeholder="The student sees it" />
      {more ? <CheckLine title="Also for the later instalments of this fee" on={rest} onChange={setRest} /> : null}
      <Note bad text={error} />
      <Row gap={10}>
        <Button title="Cancel" height={46} flex onPress={cancel} />
        <Button
          title={busy ? 'Saving…' : 'Save'}
          dark
          iconRight="check"
          height={46}
          flex
          off={busy || off === null || (off > 0 && !reason.trim())}
          onPress={() =>
            run(async () => {
              await api.put(`/fees/dues/${line._id}`, { waived, discount: waived ? 0 : off, reason: off ? reason : '', rest });
              await done();
            })
          }
        />
      </Row>
    </Card>
  );
}
