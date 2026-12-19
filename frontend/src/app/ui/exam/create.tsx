import api from '@/services/api';
import { Note, useAction } from '@/ui/data';
import { swap } from '@/ui/exams';
import { Icon } from '@/ui/icons';
import { Body, Col, go, Header, Press, Screen, T, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 18: Create exam */
export default function CreateExamScreen() {
  const { error, run } = useAction();
  const start = () =>
    run(async () => {
      const { data } = (await api.post('/exams', {})).data;
      swap('editExam', { id: data._id });
    });
  return (
    <Screen>
      <Header title="Create exam" />
      <Body top={22} gap={18} right={26}>
        <T size={28} lh={34} w={800}>
          How do you want to start?
        </T>
        <Press
          row
          gap={14}
          onPress={() => go('importPaper')}
          style={{ padding: 16, borderRadius: 20, backgroundColor: c.yellow, borderWidth: 2.5, borderColor: c.ink, ...shadow(5) }}
        >
          <Tile size={56}>
            <Icon name="file" />
          </Tile>
          <Col gap={2} flex>
            <T size={21} lh={26} w={800}>
              From a PDF
            </T>
            <T size={15} lh={20} w={600}>
              Upload a question paper and we pull out the questions
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press
          row
          gap={14}
          onPress={start}
          style={{ padding: 16, borderRadius: 20, backgroundColor: c.green, borderWidth: 2.5, borderColor: c.ink, ...shadow(5) }}
        >
          <Tile size={56}>
            <Icon name="pencil" />
          </Tile>
          <Col gap={2} flex>
            <T size={21} lh={26} w={800}>
              Type it yourself
            </T>
            <T size={15} lh={20} w={600}>
              Start blank and add questions one by one
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Note bad text={error} />
      </Body>
    </Screen>
  );
}
