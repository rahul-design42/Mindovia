import { View } from 'react-native';

import { AdminShell, DataTable } from '@/ui/admin';
import { Icon } from '@/ui/icons';
import { Button, Card, Col, go, later, Link, Row, Run, T, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 10: Platform admin overview */
export default function AdminOverviewScreen() {
  return (
    <AdminShell active="Overview">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <Col style={{ flexShrink: 1 }}>
          <T size={32} lh={38} w={800} heading>
            Overview
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            Thursday, 17 December 2026 · sample figures
          </T>
        </Col>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 18 }}>
        <Card bg={c.blue} pad={[12, 14]} radius={18} lift={4} style={{ minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: 180 }}>
          <T size={14} lh={18} w={700}>
            Users
          </T>
          <T size={30} lh={36} w={800}>
            1,284
          </T>
          <T size={14} lh={18} w={600}>
            18 new this week
          </T>
        </Card>
        <Card
          bg={c.green}
          pad={[12, 14]}
          radius={18}
          lift={4}
          style={{ minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: 180 }}
        >
          <T size={14} lh={18} w={700}>
            Institutions
          </T>
          <T size={30} lh={36} w={800}>
            37
          </T>
          <T size={14} lh={18} w={600}>
            2 waiting to be checked
          </T>
        </Card>
        <Card
          bg={c.purple}
          pad={[12, 14]}
          radius={18}
          lift={4}
          style={{ minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: 180 }}
        >
          <T size={14} lh={18} w={700}>
            Exams
          </T>
          <T size={30} lh={36} w={800}>
            412
          </T>
          <T size={14} lh={18} w={600}>
            96 public
          </T>
        </Card>
        <Card
          bg={c.coral}
          pad={[12, 14]}
          radius={18}
          lift={4}
          style={{ minWidth: 0, flexGrow: 1, flexShrink: 1, flexBasis: 180 }}
        >
          <T size={14} lh={18} w={700}>
            To moderate
          </T>
          <T size={30} lh={36} w={800}>
            {'23'}
            <Run size={18} w={700}>
              {' questions'}
            </Run>
          </T>
          <T size={14} lh={18} w={600}>
            Oldest: 3 days
          </T>
        </Card>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 340, minWidth: 0 }}>
          <Card pad={[16, 18]} lift={5} gap={12}>
            <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
              <T size={19} lh={24} w={800} heading>
                Needs you
              </T>
            </Row>
            <Row gap={12}>
              <Tile size={46} bg={c.coral}>
                <Icon name="shield" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  23 questions waiting for review
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  Reported or newly made public
                </T>
              </Col>
              <Button title="Review" height={38} onPress={() => go('adminModeration')} />
            </Row>
            <Row gap={12}>
              <Tile size={46} bg={c.yellow}>
                <Icon name="flag" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  4 reported chats
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  2 in groups, 2 direct
                </T>
              </Col>
              <Button title="Open" height={38} onPress={() => later('Open')} />
            </Row>
            <Row gap={12}>
              <Tile size={46} bg={c.purple}>
                <Icon name="building" />
              </Tile>
              <Col flex>
                <T size={17} w={700} lines={1}>
                  2 institutions to check
                </T>
                <T size={14} lh={18} w={600} color={c.soft} lines={1}>
                  Vidya Academy, Narmada Coaching Centre
                </T>
              </Col>
              <Button title="Open" height={38} onPress={() => later('Open')} />
            </Row>
          </Card>
        </View>
        <Col gap={10} style={{ flexGrow: 2, flexShrink: 1, flexBasis: 460, minWidth: 0 }}>
          <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
            <T size={19} lh={24} w={800} heading>
              Newest accounts
            </T>
            <Link title="All users" onPress={() => go('adminUsers')} />
          </Row>
          <DataTable
            columns={[
              { title: 'Name', width: 29.5 },
              { title: 'Role', width: 27.5 },
              { title: 'Institution', width: 25.5 },
              { title: 'Joined', width: 17.5 },
            ]}
            rows={[
              ['Arjun Mehta', { tag: 'Student', bg: c.blue }, 'Sankalp Institute', 'Today'],
              ['Zoya Fatima Rizvi', { tag: 'Student', bg: c.blue }, 'Sankalp Institute', 'Today'],
              ['Meenakshi Sundaram', { tag: 'Teacher', bg: c.green }, 'Sankalp Institute', 'Yesterday'],
              ['Rohan Kulkarni', { tag: 'Student', bg: c.blue }, 'None yet', 'Yesterday'],
              ['Lakshmi Venkataraman', { tag: 'Institution admin', bg: c.purple }, 'Vidya Academy', 'Tue'],
            ]}
          />
        </Col>
      </View>
    </AdminShell>
  );
}
