import { Icon } from '@/ui/icons';
import { Body, Button, Card, Col, Field, Footer, go, Header, later, Link, Press, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 21: Exam editor */
export default function EditExamScreen() {
  return (
    <Screen>
      <Header title="Edit exam" right={<Link title="Preview" onPress={() => go('instructions')} />} />
      <Body>
        <Field label="Exam title" initial="Prelims mixed practice · Mock 7" />
        <Row gap={8}>
          <Tag title="100 questions" bg={c.blue} />
          <Tag title="200 marks" bg={c.green} />
          <Tag title="2 hours" bg={c.purple} />
        </Row>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Sections
          </T>
          <Link title="Reorder" onPress={() => later('Reorder')} />
        </Row>
        <Press onPress={() => go('editQuestion')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Icon name="grip" stroke={3} />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Polity and governance
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  25 questions · 50 marks
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('editQuestion')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Icon name="grip" stroke={3} />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Reading comprehension
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  25 questions · 50 marks
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('editQuestion')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Icon name="grip" stroke={3} />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  Basic numeracy
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  25 questions · 50 marks
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press onPress={() => go('editQuestion')}>
          <Card pad={[12, 14]} lift={4} gap={8}>
            <Row gap={12}>
              <Icon name="grip" stroke={3} />
              <Col flex>
                <T size={17} w={700} lines={1}>
                  सामान्य अध्ययन (हिंदी)
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  25 questions · 50 marks
                </T>
              </Col>
              <Icon name="chevron" size={20} stroke={2.5} />
            </Row>
          </Card>
        </Press>
        <Press
          row
          gap={12}
          onPress={() => later('Add a section')}
          style={{
            paddingVertical: 12,
            paddingHorizontal: 16,
            borderRadius: 20,
            borderWidth: 2.5,
            borderColor: c.ink,
            borderStyle: 'dashed',
          }}
        >
          <Tile size={46}>
            <Icon name="plus" />
          </Tile>
          <Col flex>
            <T size={17} w={700}>
              Add a section
            </T>
            <T size={14} lh={18} w={600} color={c.soft}>
              Or open a section to add questions
            </T>
          </Col>
        </Press>
        <Row gap={6}>
          <Icon name="check" size={16} stroke={3} />
          <T size={14} lh={18} w={600} color={c.soft} style={{ flexShrink: 1 }}>
            Draft saved just now
          </T>
        </Row>
      </Body>
      <Footer>
        <Button title="Save draft" flex onPress={() => later('Save draft')} />
        <Button title="Publish" dark arrow flex onPress={() => go('publish')} />
      </Footer>
    </Screen>
  );
}
