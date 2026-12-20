import { useState } from 'react';

import { Note, useAction } from '@/ui/data';
import { swap } from '@/ui/exams';
import { FileRow, pickFile, type PickedFile, sendForm } from '@/ui/files';
import { Icon } from '@/ui/icons';
import { Body, Button, Card, Footer, Header, Press, Screen, T, Tile } from '@/ui/kit';
import { Sketching } from '@/ui/logo';
import { c } from '@/ui/theme';

/** Design 19: Import a paper */
export default function ImportPaperScreen() {
  const [file, setFile] = useState<PickedFile | null>(null);
  const { busy, error, setError, run } = useAction();
  const [reading, setReading] = useState(false);
  const choose = () =>
    run(async () => {
      const picked = await pickFile(true);
      if (picked) setFile(picked);
    });
  const read = async () => {
    setReading(true);
    await run(async () => {
      const { data } = (await sendForm('post', '/exams/import', {}, [{ field: 'file', file: file! }])).data;
      swap('reviewImport', { id: data._id });
    });
    setReading(false);
  };
  return (
    <Screen>
      <Header title="Import a paper" />
      <Body top={22} gap={16}>
        {file ? (
          <FileRow
            file={file}
            onRemove={
              busy
                ? undefined
                : () => {
                    setFile(null);
                    setError('');
                  }
            }
          />
        ) : (
          <Press
            onPress={busy ? undefined : choose}
            style={{ alignItems: 'center', gap: 12, paddingVertical: 36, borderRadius: 20, borderWidth: 2.5, borderColor: c.ink, borderStyle: 'dashed' }}
          >
            <Tile size={56} bg={c.yellow}>
              <Icon name="upload" />
            </Tile>
            <T size={19} lh={24} w={800}>
              Choose a PDF
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              Printed text, up to 10 MB
            </T>
          </Press>
        )}
        {reading ? (
          <Card lift={4} gap={10} style={{ alignItems: 'center' }}>
            <Sketching size={88} />
            <T w={700}>Reading the questions…</T>
          </Card>
        ) : null}
        <Note bad text={error} />
      </Body>
      {file ? (
        <Footer>
          <Button title={reading ? 'Reading…' : 'Read questions'} dark arrow flex off={busy} onPress={read} />
        </Footer>
      ) : null}
    </Screen>
  );
}
