import * as Clipboard from 'expo-clipboard';
import * as Linking from 'expo-linking';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Platform } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { back, Body, Button, Card, Chips, Col, Field, Footer, Header, Row, Screen, T } from '@/ui/kit';
import { paiseOf, rupees, typedOf } from '@/ui/money';
import { type Account, QrCode } from '@/ui/space/fees';
import { c } from '@/ui/theme';

type Data = Account & { account: { upiId: string; payee: string } };

/** A student pays the institution's own UPI ID and then says so. Params: id (institution). */
export default function PayFeeScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, reload } = useLoad<Data>(id ? `/fees/space/${id}/mine` : null);
  return (
    <Screen>
      <Header title="Pay" subtitle={data?.account.payee} />
      {data?.account.upiId ? (
        <Pay institution={id!} data={data} />
      ) : (
        <Body>
          <Waiting error={data ? 'This institution does not take UPI here. Pay at its office.' : id ? error : 'Open Fees from your institution.'} retry={reload} />
        </Body>
      )}
    </Screen>
  );
}

function Pay({ institution, data }: { institution: string; data: Data }) {
  // What was paid already and only waits to be confirmed is not asked for again.
  const waiting = data.payments.filter((p) => p.state === 'claimed').reduce((n, p) => n + p.amount, 0);
  const next = data.lines
    .map((l, i) => {
      const before = data.lines.slice(0, i).reduce((n, x) => n + x.left, 0);
      return l.left - Math.min(l.left, Math.max(0, waiting - before));
    })
    .find((n) => n > 0);
  // What can be paid with one tap: what is late, the next instalment, everything.
  const ready = [
    ['Overdue', data.overdue - waiting],
    ['Next', next ?? 0],
    ['Everything', data.outstanding - waiting],
  ].filter(([, n], i, all) => Number(n) > 0 && all.findIndex((x) => x[1] === n) === i) as [string, number][];
  const [amount, setAmount] = useState(typedOf(ready[0]?.[1] ?? 0));
  const [picked, setPicked] = useState(0);
  const [reference, setReference] = useState('');
  const [copied, setCopied] = useState(false);
  const { busy, error, run } = useAction();
  const paise = paiseOf(amount);
  const { upiId, payee } = data.account;
  const link = `upi://pay?pa=${encodeURIComponent(upiId).replace('%40', '@')}&pn=${encodeURIComponent(payee)}&am=${((paise ?? 0) / 100).toFixed(2)}&cu=INR&tn=Fees`;
  const open = () =>
    run(async () => {
      try {
        await Linking.openURL(link);
      } catch {
        throw Object.assign(new Error(), { response: { data: { message: 'No UPI app was found on this phone. Use the QR code or the UPI ID.' } } });
      }
    });
  const digits = reference.replace(/\D/g, '');
  return (
    <>
      <Body>
        {ready.length > 1 ? (
          <Chips
            key={picked}
            items={ready.map(([name, n]) => `${name} ${rupees(n)}`)}
            initial={picked < 0 ? [] : [picked]}
            onPick={(p) => {
              const i = p[0] ?? 0;
              setPicked(i);
              setAmount(typedOf(ready[i][1]));
            }}
          />
        ) : null}
        <Field
          label="Amount in rupees"
          value={amount}
          onChangeText={(v) => {
            setAmount(v.replace(/[^\d.,]/g, ''));
            setPicked(-1);
          }}
          keyboardType="decimal-pad"
          maxLength={14}
        />
        {paise ? (
          <Card lift={5} gap={12}>
            <QrCode text={link} />
            <Row gap={10}>
              <Col flex>
                <T size={17} w={800} lines={1}>
                  {payee}
                </T>
                <T size={15} lh={20} w={600} color={c.soft}>
                  {upiId}
                </T>
              </Col>
              <Button
                title={copied ? 'Copied' : 'Copy'}
                icon={copied ? 'check' : 'copy'}
                height={40}
                onPress={async () => {
                  await Clipboard.setStringAsync(upiId);
                  setCopied(true);
                }}
              />
            </Row>
            {Platform.OS === 'web' ? null : <Button title={`Pay ${rupees(paise)} in a UPI app`} dark arrow onPress={open} />}
          </Card>
        ) : null}
        <Field
          label="Paid? The 12 digit UPI reference from your UPI app"
          value={reference}
          onChangeText={(v) => setReference(v.replace(/[^\d ]/g, ''))}
          keyboardType="number-pad"
          maxLength={16}
        />
        <Note bad text={error} />
      </Body>
      <Footer>
        <Button
          title={busy ? 'Sending…' : paise ? `I have paid ${rupees(paise)}` : 'I have paid'}
          dark
          iconRight="check"
          flex
          off={busy || !paise || digits.length !== 12}
          onPress={() =>
            run(async () => {
              await api.post(`/fees/space/${institution}/claims`, { amount: paise, reference: digits });
              back();
            })
          }
        />
      </Footer>
    </>
  );
}
