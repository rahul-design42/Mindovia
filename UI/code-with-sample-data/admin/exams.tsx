import { View } from 'react-native';

import { AdminShell, DataTable } from '@/ui/admin';
import { Chips, Col, Field, T } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 56: Exams and papers */
export default function AdminExamsScreen() {
  return (
    <AdminShell active="Exams and papers">
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', justifyContent: 'space-between', gap: 12 }}>
        <Col style={{ flexShrink: 1 }}>
          <T size={32} lh={38} w={800} heading>
            Exams and papers
          </T>
          <T size={14} lh={18} w={600} color={c.soft}>
            412 exams · sample data
          </T>
        </Col>
      </View>
      <Chips items={['All', 'Public', 'Institution', 'Private', 'Reported 3']}>
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: 240, maxWidth: 340 }}>
          <Field icon="search" placeholder="Search" />
        </View>
      </Chips>
      <DataTable
        columns={[
          { title: 'Title', width: 30 },
          { title: 'Owner', width: 22 },
          { title: 'Questions', width: 10 },
          { title: 'Visibility', width: 14 },
          { title: 'Attempts', width: 10 },
          { title: 'Status', width: 14 },
        ]}
        rows={[
          [
            'GS Paper I full mock',
            'Dr. Raghavendra S. Iyer',
            '100',
            { tag: 'Institution', bg: c.purple },
            '0',
            { tag: 'Scheduled', bg: c.yellow },
          ],
          [
            'Polity practice set 4',
            'Dr. Raghavendra S. Iyer',
            '25',
            { tag: 'Public', bg: c.green },
            '312',
            { tag: 'Live', bg: c.green },
          ],
          [
            'Prelims mixed practice · Mock 7',
            'Ananya Krishnamurthy',
            '100',
            { tag: 'Private' },
            '3',
            { tag: 'Live', bg: c.green },
          ],
          [
            'UPSC Prelims 2024 GS1 (imported)',
            'Ananya Krishnamurthy',
            '100',
            { tag: 'Private' },
            '3',
            { tag: 'Live', bg: c.green },
          ],
          [
            'Modern history speed test',
            'S. Parthasarathy',
            '50',
            { tag: 'Public', bg: c.green },
            '87',
            { tag: 'Reported', bg: c.coral },
          ],
          [
            'सामान्य अध्ययन अभ्यास 2',
            'Meenakshi Sundaram',
            '40',
            { tag: 'Public', bg: c.green },
            '41',
            { tag: 'In review', bg: c.yellow },
          ],
          ['CSAT comprehension drill', 'Kavya Raghunathan', '20', { tag: 'Private' }, '1', { tag: 'Draft' }],
        ]}
      />
    </AdminShell>
  );
}
