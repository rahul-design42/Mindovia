import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Field, Footer, go, Header, later, Row, Screen, SpaceBar, T, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 40: Create homework */
export default function CreateHomeworkScreen() {
  return (
    <Screen>
      <Header title="New homework" />
      <SpaceBar name="Sankalp Institute for Civil Services and Competitive Examinations, Prayagraj" />
      <Body gap={12}>
        <Field label="Title" initial="Essay: Is cooperative federalism working?" />
        <Field
          label="What should students do?"
          multiline
          initial="Write 250 words with at least two examples from the last ten years."
          boxStyle={{ height: undefined, minHeight: 70, alignItems: 'flex-start', paddingVertical: 10 }}
        />
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field
            label="Due date"
            initial="Fri 18 Dec"
            right={<Icon name="calendar" size={20} />}
            style={{ flex: 1, minWidth: 0 }}
          />
          <Field label="Time" initial="9:00 am" right={<Icon name="clock" size={20} />} style={{ flex: 1, minWidth: 0 }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 12 }}>
          <Field label="Marks" initial="10" style={{ flex: 1, minWidth: 0 }} />
          <Field
            label="Class"
            initial="Polity batch B"
            right={<Icon name="down" size={20} stroke={2.5} />}
            style={{ flex: 1, minWidth: 0 }}
          />
        </View>
        <Button title="Attach a file" icon="clip" height={48} onPress={() => later('Attach a file')} />
        <Card lift={4} gap={8}>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Accept late work</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                It is marked as late
              </T>
            </Col>
            <Toggle label="Accept late work" initial />
          </Row>
        </Card>
      </Body>
      <Footer>
        <Button title="Assign to 42 students" dark arrow flex onPress={() => go('classDetail')} />
      </Footer>
    </Screen>
  );
}
