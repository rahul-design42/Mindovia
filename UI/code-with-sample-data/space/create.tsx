import { Icon } from '@/ui/icons';
import { Body, Button, Card, Chips, Col, Field, Footer, go, Header, later, Link, Press, Row, Screen, T, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 32: Create an institution */
export default function CreateInstitutionScreen() {
  return (
    <Screen>
      <Header title="New institution" subtitle="Step 1 of 2 · The basics" />
      <Body>
        <Row gap={14}>
          <Press
            row
            label="Add a logo"
            onPress={() => later('Add a logo')}
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              borderWidth: 2.5,
              borderColor: c.ink,
              borderStyle: 'dashed',
              justifyContent: 'center',
            }}
          >
            <Icon name="image" size={26} />
          </Press>
          <Col style={{ flexShrink: 1 }}>
            <T w={700}>Logo</T>
            <T size={14} lh={18} w={600} color={c.soft}>
              Square image works best
            </T>
            <Link title="Choose image" onPress={() => later('Choose image')} />
          </Col>
        </Row>
        <Field label="Name" initial="Sankalp Institute for Civil Services" />
        <Col gap={6}>
          <T size={14} lh={18} w={700}>
            What kind of place is it?
          </T>
          <Chips items={['Coaching centre', 'School', 'College', 'Solo teacher']} />
        </Col>
        <Field label="City" initial="Prayagraj" />
        <Card lift={4} gap={10}>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Approve students before they join</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                You see every request first
              </T>
            </Col>
            <Toggle label="Approve students before they join" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Teachers can invite students</T>
            </Col>
            <Toggle label="Teachers can invite students" initial />
          </Row>
        </Card>
      </Body>
      <Footer>
        <Button title="Next: classes" dark arrow flex onPress={() => go('space')} />
      </Footer>
    </Screen>
  );
}
