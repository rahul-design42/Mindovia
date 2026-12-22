import { useState } from 'react';
import { View } from 'react-native';
import Svg, { Path } from 'react-native-svg';

import api from '@/services/api';
import { Empty, Note, TINTS, useAction, useLoad, Waiting } from '@/ui/data';
import { Confirm, ReasonDialog } from '@/ui/dialog';
import { plural } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Button, Card, Col, Field, go, Link, Press, Row, T, Tag, Tile } from '@/ui/kit';
import { rupees } from '@/ui/money';
import { Avatar } from '@/ui/pictures';
import { qr } from '@/ui/qr';
import { c } from '@/ui/theme';
import { FORM, Grid, Split } from '@/ui/wide';
import { dayName } from '@/ui/when';

import { can, Heading, Quiet, type Space } from './shared';

/* All amounts are in paise. */

export type Line = {
  _id: string;
  planId: string;
  title: string;
  dueOn: string;
  amount: number;
  discount: number;
  reason: string;
  net: number;
  paid: number;
  left: number;
  state: 'paid' | 'due' | 'overdue' | 'waived';
};
export type Payment = {
  _id: string;
  amount: number;
  method: string;
  methodName: string;
  reference: string;
  paidOn: string;
  note: string;
  state: 'claimed' | 'confirmed' | 'refused' | 'cancelled';
  receiptNo: string | null;
  reason: string;
};
export type Account = { today: string; charged: number; paid: number; outstanding: number; overdue: number; credit: number; lines: Line[]; payments: Payment[] };
type Upi = { upiId: string; payee: string };

/** The Fees part of an institution: what a student owes and has paid; for staff who look after fees, every class. */
export function Fees({ space }: { space: Space }) {
  return can(space).student ? <Mine space={space} /> : <Staff space={space} />;
}

/* ---------- shown to both ---------- */

export function Owed({ data }: { data: Account }) {
  return (
    <Card bg={data.overdue ? c.coral : c.yellow} pad={18} lift={5} gap={4}>
      <T size={15} lh={20} w={700}>
        {data.outstanding ? 'To pay' : 'Nothing to pay'}
      </T>
      <T size={38} lh={46} w={800} heading>
        {rupees(data.outstanding)}
      </T>
      <T size={15} lh={20} w={600}>
        {[data.overdue ? `${rupees(data.overdue)} overdue` : '', `${rupees(data.paid)} paid`, data.credit ? `${rupees(data.credit)} paid ahead` : ''].filter(Boolean).join(' · ')}
      </T>
    </Card>
  );
}

/** The instalments of a student. */
export function Lines({ lines, onPress }: { lines: Line[]; onPress?: (l: Line) => void }) {
  return (
    <>
      {lines.map((l) => (
        <Press key={l._id} disabled={!onPress} label={onPress ? `Change ${l.title}` : undefined} onPress={() => onPress?.(l)}>
          <Card lift={3} pad={[12, 14]} gap={10} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Col flex gap={1}>
              <T size={16} lh={21} w={700} lines={2}>
                {l.title}
              </T>
              <T size={14} lh={18} w={600} color={c.soft}>
                {`Due ${dayName(l.dueOn)}`}
              </T>
              {l.discount || l.state === 'waived' ? (
                <T size={14} lh={18} w={600} color={c.soft} lines={2}>
                  {[l.state === 'waived' ? 'Not charged' : `${rupees(l.discount)} off ${rupees(l.amount)}`, l.reason].filter(Boolean).join(' · ')}
                </T>
              ) : null}
            </Col>
            <Col style={{ alignItems: 'flex-end' }} gap={4}>
              <T size={17} w={800}>
                {rupees(l.left || l.net)}
              </T>
              <Tag
                title={l.state === 'paid' ? 'Paid' : l.state === 'waived' ? 'Not charged' : l.paid ? `${rupees(l.paid)} paid` : l.state === 'overdue' ? 'Overdue' : 'To pay'}
                bg={l.state === 'paid' ? c.green : l.state === 'overdue' ? c.coral : l.state === 'due' ? c.yellow : c.white}
              />
            </Col>
          </Card>
        </Press>
      ))}
    </>
  );
}

const STATE: Record<Payment['state'], [string, string]> = {
  claimed: ['To be confirmed', c.yellow],
  confirmed: ['Received', c.green],
  refused: ['Not found', c.coral],
  cancelled: ['Cancelled', c.coral],
};
export function Payments({ payments, right }: { payments: Payment[]; right?: (p: Payment) => React.ReactNode }) {
  return (
    <>
      {payments.map((p) => (
        <View key={p._id} style={{ gap: 6 }}>
          <Press row gap={12} disabled={!p.receiptNo} onPress={() => go('feeReceipt', { id: p._id })}>
            <Tile size={44} bg={p.state === 'confirmed' ? c.green : c.white}>
              <Icon name="rupee" size={20} />
            </Tile>
            <Col flex>
              <T size={17} w={700}>
                {rupees(p.amount)}
              </T>
              <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                {[dayName(p.paidOn), p.methodName, p.receiptNo ?? p.reference].filter(Boolean).join(' · ')}
              </T>
              {p.reason ? (
                <T size={14} lh={18} w={600} color={c.bad}>
                  {p.reason}
                </T>
              ) : null}
            </Col>
            <Tag title={STATE[p.state][0]} bg={STATE[p.state][1]} style={{ alignSelf: 'center' }} />
          </Press>
          {right?.(p)}
        </View>
      ))}
    </>
  );
}

export function QrCode({ text, size = 220 }: { text: string; size?: number }) {
  const rows = qr(text);
  const n = rows.length;
  const d = rows.map((row, y) => row.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : '')).join('')).join('');
  return (
    // White all around it, or cameras do not see where it ends.
    <View accessible accessibilityRole="image" accessibilityLabel="QR code to pay" style={{ padding: (size / n) * 4, backgroundColor: '#fff', alignSelf: 'center' }}>
      <Svg width={size} height={size} viewBox={`0 0 ${n} ${n}`}>
        <Path d={d} fill="#000" />
      </Svg>
    </View>
  );
}

/* ---------- a student ---------- */

function Mine({ space }: { space: Space }) {
  const { data, error, reload } = useLoad<Account & { account: Upi; open: boolean }>(`/fees/space/${space._id}/mine`);
  const { busy, error: problem, run } = useAction();
  if (!data) return <Waiting error={error} retry={reload} />;
  if (!data.lines.length && !data.payments.length) return <Empty icon="rupee" title="No fees" text="Nothing has been set for you here." />;
  const waiting = data.payments.filter((p) => p.state === 'claimed').reduce((n, p) => n + p.amount, 0);
  const open = data.lines.filter((l) => l.left);
  return (
    <Split
      first
      side={
        <>
          <Owed data={data} />
          {waiting ? <Note icon="clock" text={`${rupees(waiting)} you paid is waiting to be confirmed.`} /> : null}
          {open.length && waiting < data.outstanding && data.account.upiId && data.open ? (
            <Button title="Pay" dark arrow onPress={() => go('payFee', { id: space._id })} />
          ) : null}
        </>
      }
      main={
        <>
          <Lines lines={data.lines} />
          {data.payments.length ? <Heading title="Payments" /> : null}
          <Note bad text={problem} />
          <Payments
            payments={data.payments}
            right={(p) =>
              p.state === 'claimed' ? (
                <Link
                  title={busy ? 'Taking it back…' : 'Take this back'}
                  style={{ alignSelf: 'flex-end' }}
                  onPress={() =>
                    busy
                      ? undefined
                      : run(async () => {
                        await api.delete(`/fees/payments/${p._id}`);
                        await reload();
                      })
                  }
                />
              ) : null
            }
          />
        </>
      }
    />
  );
}

/* ---------- staff ---------- */

type Claim = Payment & { student: { _id: string; displayName: string; avatar?: string } };
type Overview = {
  account: Upi;
  canChangeAccount: boolean;
  outstanding: number;
  overdue: number;
  thisMonth: number;
  claims: Claim[];
  classes: { _id: string; name: string; students: number; plans: number; outstanding: number; overdue: number }[];
};
function Staff({ space }: { space: Space }) {
  const { data, error, viewing, reload } = useLoad<Overview>(`/fees/space/${space._id}`);
  const [editing, setEditing] = useState(false);
  const [asking, setAsking] = useState<Claim | null>(null);
  const [refusing, setRefusing] = useState<Claim | null>(null);
  const { busy, error: problem, run } = useAction();
  if (!data) return <Waiting error={error} retry={reload} />;
  const decide = async (p: Claim, body: object) => {
    await run(async () => {
      try {
        await api.post(`/fees/payments/${p._id}/decision`, body);
      } finally {
        await reload();
      }
    });
    setAsking(null);
    setRefusing(null);
  };
  return (
    <>
      <Row gap={10}>
        {(
          [
            ['To come in', data.outstanding, c.yellow],
            ['Overdue', data.overdue, c.coral],
            ['This month', data.thisMonth, c.green],
          ] as const
        ).map(([title, n, bg]) => (
          <Card key={title} bg={bg} flex pad={[10, 10]} radius={18} lift={4}>
            <T size={13} lh={17} w={700} lines={1}>
              {title}
            </T>
            <T size={n >= 1_000_000_00 ? 14 : 17} lh={24} w={800} lines={1}>
              {rupees(n)}
            </T>
          </Card>
        ))}
      </Row>
      <Note bad text={problem} />
      {data.claims.length ? <Heading title={`To confirm ${data.claims.length}`} /> : null}
      <Grid min={400}>
        {data.claims.map((p, i) => (
          <Card key={p._id} lift={4} gap={10}>
            <Row gap={12}>
              <Avatar uri={p.student.avatar} name={p.student.displayName} size={42} bg={TINTS[i % TINTS.length]} />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  {p.student.displayName}
                </T>
                <T size={14} lh={18} w={600} color={c.soft}>
                  {`${dayName(p.paidOn)} · UPI ${p.reference}`}
                </T>
              </Col>
              <T size={18} w={800}>
                {rupees(p.amount)}
              </T>
            </Row>
            {viewing ? null : <Row gap={10}>
              <Button title="Not found" height={42} flex off={busy} onPress={() => setRefusing(p)} />
              <Button title="Received" icon="check" bg={c.green} height={42} flex off={busy} onPress={() => setAsking(p)} />
            </Row>}
          </Card>
        ))}
      </Grid>
      <Heading title="Classes" />
      {data.classes.length === 0 ? <Quiet text="No classes yet." /> : null}
      <Grid min={400}>
        {data.classes.map((k) => (
          <Press key={k._id} onPress={() => go('classFees', { id: k._id })}>
            <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
              <Tile size={44} bg={c.purple}>
                <Icon name="grad" size={20} />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  {k.name}
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  {k.plans ? [plural(k.students, 'student'), k.outstanding ? `${rupees(k.outstanding)} to come in` : 'all paid'].join(' · ') : 'No fees set'}
                </T>
              </Col>
              {k.overdue ? <Tag title="Overdue" bg={c.coral} /> : null}
              <Icon name="chevron" size={20} stroke={2.5} />
            </Card>
          </Press>
        ))}
      </Grid>
      {editing ? (
        <UpiCard
          space={space._id}
          now={data.account}
          done={async () => {
            await reload();
            setEditing(false);
          }}
          cancel={() => setEditing(false)}
        />
      ) : (
        <Card lift={4} gap={8} style={FORM}>
          <Row gap={10}>
            <Col flex>
              <T size={17} w={800}>
                {data.account.upiId ? 'Paid to' : 'UPI is not set'}
              </T>
              {data.account.upiId ? (
                <T size={15} lh={20} w={600}>{`${data.account.payee} · ${data.account.upiId}`}</T>
              ) : null}
            </Col>
            {data.canChangeAccount ? <Link title={data.account.upiId ? 'Change' : 'Set it'} onPress={() => setEditing(true)} /> : null}
          </Row>
        </Card>
      )}
      <Confirm
        open={!!asking}
        title={asking ? `${rupees(asking.amount)} from ${asking.student.displayName} is in the bank?` : ''}
        text={asking ? `UPI reference ${asking.reference}` : undefined}
        yes={busy ? 'Saving…' : 'Yes, received'}
        busy={busy}
        onYes={() => void decide(asking!, { action: 'confirm' })}
        onNo={() => setAsking(null)}
      />
      <ReasonDialog
        open={!!refusing}
        title="Payment not found?"
        yes={busy ? 'Saving…' : 'Not found'}
        busy={busy}
        onYes={(reason) => void decide(refusing!, { action: 'refuse', reason })}
        onNo={() => setRefusing(null)}
      />
    </>
  );
}

function UpiCard({ space, now, done, cancel }: { space: string; now: Upi; done: () => Promise<void>; cancel: () => void }) {
  const [upiId, setUpiId] = useState(now.upiId);
  const [payee, setPayee] = useState(now.payee);
  const { busy, error, run } = useAction();
  return (
    <Card lift={4} gap={12}>
      <Field label="UPI ID of the institution" value={upiId} onChangeText={setUpiId} maxLength={100} autoCapitalize="none" autoCorrect={false} placeholder="name@bank" />
      <Field label="Name on that account" value={payee} onChangeText={setPayee} maxLength={60} />
      <Note bad text={error} />
      <Row gap={10}>
        <Button title="Cancel" height={44} flex onPress={cancel} />
        <Button
          title={busy ? 'Saving…' : 'Save'}
          icon="check"
          bg={c.green}
          height={44}
          flex
          off={busy}
          onPress={() =>
            run(async () => {
              await api.put(`/fees/space/${space}/account`, { upiId, payee });
              await done();
            })
          }
        />
      </Row>
    </Card>
  );
}
