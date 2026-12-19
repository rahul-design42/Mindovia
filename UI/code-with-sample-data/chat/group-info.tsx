import { Body, Button, Col, Header, IconButton, later, Link, replace, Row, Screen, T, Tag, Tile } from '@/ui/kit';
import { c } from '@/ui/theme';

/** Design 49: Group information */
export default function GroupInfoScreen() {
  return (
    <Screen>
      <Header title="Group info" right={<IconButton icon="pencil" label="Edit group" onPress={() => later('Edit group')} />} />
      <Body gap={13}>
        <Col gap={4} style={{ alignItems: 'center' }}>
          <Tile size={76} bg={c.green} radius={38}>
            <T size={27} lh={30} w={800} center>
              PB
            </T>
          </Tile>
          <T size={24} lh={30} w={800} center>
            Polity batch B
          </T>
          <T size={14} lh={18} w={600} color={c.soft} center>
            Class group · 43 members · made by Dr. Iyer
          </T>
        </Col>
        <Row gap={10}>
          <Button title="Mute" icon="mute" height={44} flex onPress={() => later('Mute')} />
          <Button title="Search" icon="search" height={44} flex onPress={() => later('Search')} />
          <Button title="Leave" icon="exit" height={44} flex onPress={() => replace('inbox')} />
        </Row>
        <Row style={{ justifyContent: 'space-between', minHeight: 28 }}>
          <T size={19} lh={24} w={800} heading>
            Members
          </T>
          <Link title="Add people" onPress={() => later('Add people')} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.purple} radius={22}>
            <T size={15} lh={17} w={800}>
              RI
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Dr. Raghavendra Subramanian Iyer
            </T>
          </Col>
          <Tag title="Admin" bg={c.yellow} style={{ alignSelf: 'center' }} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.yellow} radius={22}>
            <T size={15} lh={17} w={800}>
              SP
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              S. Parthasarathy
            </T>
          </Col>
          <Tag title="Teacher" bg={c.blue} style={{ alignSelf: 'center' }} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.blue} radius={22}>
            <T size={15} lh={17} w={800}>
              AK
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Ananya Krishnamurthy (you)
            </T>
          </Col>
          <Tag title="Member" style={{ alignSelf: 'center' }} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.coral} radius={22}>
            <T size={15} lh={17} w={800}>
              KR
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Kavya Raghunathan
            </T>
          </Col>
          <Tag title="Member" style={{ alignSelf: 'center' }} />
        </Row>
        <Row gap={12}>
          <Tile size={44} bg={c.green} radius={22}>
            <T size={15} lh={17} w={800}>
              MS
            </T>
          </Tile>
          <Col flex>
            <T size={17} w={700} lines={1}>
              Mohammed Irfanuddin Siddiqui
            </T>
          </Col>
          <Tag title="Member" style={{ alignSelf: 'center' }} />
        </Row>
        <Link title="See all 43 members" onPress={() => later('See all 43 members')} style={{ alignSelf: 'flex-start' }} />
        <Button title="Report this group" icon="flag" bg={c.coral} height={44} onPress={() => later('Report this group')} />
      </Body>
    </Screen>
  );
}
