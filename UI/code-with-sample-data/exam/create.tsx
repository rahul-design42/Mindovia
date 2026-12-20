import { View } from 'react-native';

import { Icon } from '@/ui/icons';
import { Body, Col, go, Header, later, Press, Screen, T, Tile } from '@/ui/kit';
import { c, shadow } from '@/ui/theme';

/** Design 18: Create exam */
export default function CreateExamScreen() {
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
          onPress={() => later('From a file')}
          style={{ padding: 16, borderRadius: 20, backgroundColor: c.blue, borderWidth: 2.5, borderColor: c.ink, ...shadow(5) }}
        >
          <Tile size={56}>
            <Icon name="upload" />
          </Tile>
          <Col gap={2} flex>
            <T size={21} lh={26} w={800}>
              From a file
            </T>
            <T size={15} lh={20} w={600}>
              Import an exam exported as JSON
            </T>
          </Col>
          <Icon name="chevron" size={20} stroke={2.5} />
        </Press>
        <Press
          row
          gap={14}
          onPress={() => go('editExam')}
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
        <View
          style={{
            flexDirection: 'row',
            gap: 10,
            alignItems: 'flex-start',
            paddingVertical: 10,
            paddingHorizontal: 12,
            borderRadius: 14,
            backgroundColor: c.white,
            borderWidth: 2.5,
            borderColor: c.ink,
          }}
        >
          <Icon name="info" size={20} stroke={2.5} />
          <T size={15} lh={20} w={600} style={{ flexShrink: 1 }}>
            Scanned or photographed pages take longer, and we will ask you to check a few questions.
          </T>
        </View>
      </Body>
    </Screen>
  );
}
