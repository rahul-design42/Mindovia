import { View } from 'react-native';

import { AdminShell, DataTable } from '@/ui/admin';
import { Button, Card, Chips, Col, DashedLine, Field, later, Row, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 55: Users and user detail */
export default function AdminUsersScreen() {
  return (
    <AdminShell active="Users">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <Col style={{ flexShrink: 1 }}>
          <T size={32} lh={38} w={800} heading>
            Users
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            1,284 accounts · sample data
          </T>
        </Col>
        <Button title="Add a user" dark iconRight="plus" height={46} padX={18} onPress={() => later('Add a user')} />
      </View>
      <Chips items={['All', 'Students', 'Teachers', 'Admins', 'Suspended']}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, maxWidth: 340 }}>
          <Field icon="search" placeholder="Search" />
        </View>
      </Chips>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 20, alignItems: 'flex-start' }}>
        <View style={{ flexGrow: 3, flexShrink: 1, flexBasis: 520, minWidth: 0 }}>
          <DataTable
            columns={[
              { title: 'Name', width: 25 },
              { title: 'Role', width: 24.5 },
              { title: 'Institution', width: 19.5 },
              { title: 'Status', width: 18.5 },
              { title: 'Joined', width: 12.5 },
            ]}
            rows={[
              [
                'Ananya Krishnamurthy',
                { tag: 'Student', bg: c.blue },
                'Sankalp Institute',
                { tag: 'Active', bg: c.green },
                '2 Dec',
              ],
              [
                'Dr. Raghavendra S. Iyer',
                { tag: 'Teacher', bg: c.green },
                'Sankalp Institute',
                { tag: 'Active', bg: c.green },
                '14 Nov',
              ],
              ['Kavya Raghunathan', { tag: 'Student', bg: c.blue }, 'Sankalp Institute', { tag: 'Active', bg: c.green }, '3 Dec'],
              [
                'Mohammed I. Siddiqui',
                { tag: 'Student', bg: c.blue },
                'Sankalp Institute',
                { tag: 'Active', bg: c.green },
                '5 Dec',
              ],
              ['Rohan Kulkarni', { tag: 'Student', bg: c.blue }, 'None yet', { tag: 'Unverified', bg: c.yellow }, '16 Dec'],
              [
                'Lakshmi Venkataraman',
                { tag: 'Institution admin', bg: c.purple },
                'Vidya Academy',
                { tag: 'Active', bg: c.green },
                '28 Nov',
              ],
              [
                'Devendra Chauhan',
                { tag: 'Student', bg: c.blue },
                'Narmada Coaching',
                { tag: 'Suspended', bg: c.coral },
                '9 Nov',
              ],
            ]}
          />
        </View>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 280, minWidth: 0 }}>
          <Card pad={18} lift={5} gap={12}>
            <Row gap={12}>
              <Tile size={56} bg={c.blue} radius={28}>
                <T size={20} w={800}>
                  AK
                </T>
              </Tile>
              <Col flex>
                <T size={19} lh={24} w={800}>
                  Ananya Krishnamurthy
                </T>
                <T size={14} lh={18} w={600} color={c.soft}>
                  @ananya.k
                </T>
              </Col>
            </Row>
            <Row gap={6}>
              <Tag title="Student" bg={c.blue} style={{ alignSelf: 'center' }} />
              <Tag title="Active" bg={c.green} style={{ alignSelf: 'center' }} />
            </Row>
            <DashedLine />
            <Col>
              <T size={14} lh={18} w={600} color={c.soft}>
                Email
              </T>
              <T size={15} lh={20} w={700}>
                ananya.k@example.com · verified
              </T>
            </Col>
            <Col>
              <T size={14} lh={18} w={600} color={c.soft}>
                Institutions
              </T>
              <T size={15} lh={20} w={700}>
                Sankalp Institute, Vidya Academy
              </T>
            </Col>
            <Col>
              <T size={14} lh={18} w={600} color={c.soft}>
                Activity
              </T>
              <T size={15} lh={20} w={700}>
                12 exams · 48 attempts · last seen today
              </T>
            </Col>
            <Button title="Send password reset" icon="key" height={44} onPress={() => later('Send password reset')} />
            <Button title="Suspend account" icon="block" bg={c.coral} height={44} onPress={() => later('Suspend account')} />
          </Card>
        </View>
      </View>
    </AdminShell>
  );
}
