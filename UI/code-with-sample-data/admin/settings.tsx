import { View } from 'react-native';

import { AdminShell } from '@/ui/admin';
import { Button, Card, Col, Field, later, Row, T, Toggle } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 58: Platform settings */
export default function AdminSettingsScreen() {
  return (
    <AdminShell active="Settings">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <Col style={{ flexShrink: 1 }}>
          <T size={32} lh={38} w={800} heading>
            Platform settings
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Changes apply to everyone on Mindoviaa
          </T>
        </Col>
        <Button title="Save changes" dark iconRight="check" height={46} padX={18} onPress={() => later('Save changes')} />
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
        <Card pad={18} lift={5} gap={12} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 320 }}>
          <T size={19} lh={24} w={800}>
            Sign-up
          </T>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Allow new accounts</T>
            </Col>
            <Toggle label="Allow new accounts" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Email must be verified</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Before joining an institution
              </T>
            </Col>
            <Toggle label="Email must be verified" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>New institutions need a check</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                An admin approves each one
              </T>
            </Col>
            <Toggle label="New institutions need a check" initial />
          </Row>
        </Card>
        <Card pad={18} lift={5} gap={12} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 320 }}>
          <T size={19} lh={24} w={800}>
            Exams and imports
          </T>
          <Field label="Largest PDF, in MB" initial="25" />
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Public exams are reviewed first</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                They go to Moderation
              </T>
            </Col>
            <Toggle label="Public exams are reviewed first" initial />
          </Row>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Allow scanned PDFs</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Slower, needs user review
              </T>
            </Col>
            <Toggle label="Allow scanned PDFs" />
          </Row>
        </Card>
        <Card pad={18} lift={5} gap={12} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 320 }}>
          <T size={19} lh={24} w={800}>
            Chat and safety
          </T>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Message requests for strangers</T>
            </Col>
            <Toggle label="Message requests for strangers" initial />
          </Row>
          <Field label="Reports before a chat is hidden" initial="3" />
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Teachers can message any student</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Only inside their institution
              </T>
            </Col>
            <Toggle label="Teachers can message any student" initial />
          </Row>
        </Card>
        <Card pad={18} lift={5} gap={12} style={{ flexGrow: 1, flexShrink: 1, flexBasis: 320 }}>
          <T size={19} lh={24} w={800}>
            Maintenance
          </T>
          <Row gap={12} style={{ minHeight: 44 }}>
            <Col flex>
              <T w={700}>Maintenance mode</T>
              <T size={14} lh={18} w={600} color={c.soft}>
                Only admins can sign in
              </T>
            </Col>
            <Toggle label="Maintenance mode" />
          </Row>
          <Field label="Notice shown to everyone" placeholder="For example: back at 6:00 am" />
        </Card>
      </View>
    </AdminShell>
  );
}
