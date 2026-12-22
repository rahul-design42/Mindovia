import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import api from '@/services/api';
import { Note, useAction, useLoad, Waiting } from '@/ui/data';
import { ReasonDialog } from '@/ui/dialog';
import { download } from '@/ui/files';
import { Body, Button, Card, Footer, Header, Link, Row, Screen, T, Tag } from '@/ui/kit';
import { rupees } from '@/ui/money';
import type { Payment } from '@/ui/space/fees';
import { c } from '@/ui/theme';
import { dayKey, dayName } from '@/ui/when';

type Receipt = Payment & {
  decidedAt: string | null;
  student: string;
  payer: string;
  institution: string;
  address: string;
  lines: { title: string; amount: number }[];
  words: string;
  staff: boolean;
};

/** A receipt. Params: id (payment). */
export default function FeeReceiptScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const { data, error, viewing, reload } = useLoad<Receipt>(id ? `/fees/payments/${id}` : null);
  const [cancelling, setCancelling] = useState(false);
  const { busy, error: problem, run } = useAction();
  const print = () =>
    run(async () => {
      const res = await api.post(`/fees/payments/${id}/download`);
      await download(res.data.data.path, true);
    });
  return (
    <Screen>
      <Header title="Receipt" subtitle={data?.receiptNo ?? undefined} />
      <Body>
        {!data ? (
          <Waiting error={id ? error : 'Open a payment first.'} retry={reload} />
        ) : (
          <>
            <Card lift={5} pad={18} gap={12}>
              <View>
                <T size={21} lh={27} w={800} heading>
                  {data.institution}
                </T>
                {data.address ? (
                  <T size={14} lh={19} w={600} color={c.soft}>
                    {data.address}
                  </T>
                ) : null}
              </View>
              {data.state === 'cancelled' ? <Tag title={`Cancelled · ${data.reason}`} bg={c.coral} style={{ alignSelf: 'flex-start' }} /> : null}
              {(
                [
                  ['Receipt', data.receiptNo],
                  ['Date', data.decidedAt ? dayName(dayKey(new Date(data.decidedAt))) : ''],
                  ['Student', [data.student, data.payer && `@${data.payer}`].filter(Boolean).join(' ')],
                  ['Paid on', dayName(data.paidOn)],
                  ['Paid by', [data.methodName, data.reference].filter(Boolean).join(' · ')],
                ] as [string, string | null][]
              )
                .filter(([, v]) => v)
                .map(([name, v]) => (
                  <Row key={name} gap={12} style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                    <T size={15} lh={20} w={600} color={c.soft}>
                      {name}
                    </T>
                    <T size={15} lh={20} w={700} style={{ flexShrink: 1, textAlign: 'right' }}>
                      {v}
                    </T>
                  </Row>
                ))}
              <View style={{ borderTopWidth: 2, borderColor: c.line, paddingTop: 12, gap: 8 }}>
                {data.lines.map((l, i) => (
                  <Row key={i} gap={12} style={{ justifyContent: 'space-between' }}>
                    <T size={16} lh={21} w={600} style={{ flexShrink: 1 }}>
                      {l.title}
                    </T>
                    <T size={16} w={700}>
                      {rupees(l.amount)}
                    </T>
                  </Row>
                ))}
                <Row gap={12} style={{ justifyContent: 'space-between' }}>
                  <T size={19} w={800}>
                    Total
                  </T>
                  <T size={22} lh={28} w={800}>
                    {rupees(data.amount)}
                  </T>
                </Row>
                <T size={14} lh={19} w={600} color={c.soft}>
                  {data.words}
                </T>
                {data.note ? (
                  <T size={15} lh={20} w={600}>
                    {data.note}
                  </T>
                ) : null}
              </View>
            </Card>
            <Note bad text={problem} />
            {data.staff && data.state === 'confirmed' ? <Link title="Cancel this receipt" onPress={() => setCancelling(true)} style={{ alignSelf: 'center' }} /> : null}
          </>
        )}
      </Body>
      {data && !viewing ? (
        <Footer>
          <Button title={busy ? 'Opening…' : 'Print or save'} dark iconRight="download" flex off={busy} onPress={print} />
        </Footer>
      ) : null}
      <ReasonDialog
        open={cancelling}
        title="Cancel this receipt?"
        text="The student owes the amount again."
        yes={busy ? 'Cancelling…' : 'Cancel the receipt'}
        busy={busy}
        error={problem}
        onYes={async (reason) => {
          const ok = await run(() => api.post(`/fees/payments/${id}/decision`, { action: 'cancel', reason }));
          if (!ok) return;
          setCancelling(false);
          await reload();
        }}
        onNo={() => setCancelling(false)}
      />
    </Screen>
  );
}
