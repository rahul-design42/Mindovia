import { Body, Button, Card, Footer, go, Header, Row, Screen, T, Tabs, Tag } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 16: Revision */
export default function RevisionScreen() {
  return (
    <Screen>
      <Header title="Revision" />
      <Body gap={16}>
        <Tabs items={['Due today 14', 'Mistakes 22', 'Bookmarks 9']} />
        <Card lift={4} gap={8}>
          <Row gap={8}>
            <Tag title="Polity" bg={c.purple} />
            <Tag title="Wrong twice" bg={c.coral} />
          </Row>
          <T size={17} lh={24} w={600}>
            Which Article empowers the President to promulgate ordinances when Parliament is not in session?
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Last tried 2 days ago · you chose (c)
          </T>
        </Card>
        <Card lift={4} gap={8}>
          <Row gap={8}>
            <Tag title="हिंदी" bg={c.blue} />
            <Tag title="Bookmarked" bg={c.yellow} />
          </Row>
          <T size={17} lh={24} w={600}>
            भारत के महान्यायवादी की नियुक्ति कौन करता है?
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Last tried 5 days ago · you chose (a)
          </T>
        </Card>
        <Card lift={4} gap={8}>
          <Row gap={8}>
            <Tag title="CSAT" bg={c.green} />
            <Tag title="Wrong once" bg={c.coral} />
          </Row>
          <T size={17} lh={24} w={600}>
            What is the value of (3/4 + 5/6) ÷ √(49/36)?
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Last tried yesterday · you skipped it
          </T>
        </Card>
      </Body>
      <Footer>
        <Button title="Revise 14 due today" dark arrow flex onPress={() => go('attempt')} />
      </Footer>
    </Screen>
  );
}
