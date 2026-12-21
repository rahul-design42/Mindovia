import { Icon, type IconName } from '@/ui/icons';
import { Body, Button, Card, Col, go, Header, Press, Screen, T, Tile } from '@/ui/kit';
import type { ScreenKey } from '@/ui/routes';
import { c } from '@/ui/theme';
import { Grid } from '@/ui/wide';

const LINKS: { key: ScreenKey; icon: IconName; title: string; note: string; bg: string }[] = [
  { key: 'myExams', icon: 'file', title: 'My exams', note: 'Everything you made', bg: c.blue },
  { key: 'practice', icon: 'target', title: 'Practice', note: 'Pick a topic and go', bg: c.green },
  { key: 'revision', icon: 'bookmark', title: 'Revision', note: 'Questions you got wrong', bg: c.coral },
  { key: 'progress', icon: 'chart', title: 'Progress', note: 'Accuracy and weak topics', bg: c.purple },
  { key: 'library', icon: 'book', title: 'Past papers', note: 'GATE and UPSC, year by year', bg: c.yellow },
  { key: 'saved', icon: 'download', title: 'Saved', note: 'Homework, notes and lectures from chats', bg: c.blue },
];

/** Design 13: Personal learning */
export default function PersonalScreen() {
  return (
    <Screen size="page">
      <Header title="Personal learning" />
      <Body gap={16}>
        <Card bg={c.yellow} pad={18} lift={5} gap={8}>
          <T size={24} lh={28} w={800}>
            Make a new exam
          </T>
          <T size={15} lh={20} w={600}>
            From a question paper, or type it yourself
          </T>
          <Button title="Create exam" dark iconRight="plus" onPress={() => go('createExam')} style={{ marginTop: 6 }} />
        </Card>
        <Grid min={340} gap={16}>
          {LINKS.map((l) => (
            <Press key={l.key} onPress={() => go(l.key)}>
              <Card lift={4} gap={12} style={{ flexDirection: 'row', alignItems: 'center' }}>
                <Tile size={46} bg={l.bg}>
                  <Icon name={l.icon} />
                </Tile>
                <Col flex>
                  <T size={17} w={700}>
                    {l.title}
                  </T>
                  <T size={14} lh={18} w={600} color={c.soft}>
                    {l.note}
                  </T>
                </Col>
                <Icon name="chevron" size={20} stroke={2.5} />
              </Card>
            </Press>
          ))}
        </Grid>
      </Body>
    </Screen>
  );
}
