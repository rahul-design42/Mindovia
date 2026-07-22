import React, { useRef, useState, useEffect } from 'react';
import { View, Text, StyleSheet, Dimensions, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { typography, borderRadii } from '../theme';
import { Button } from '../components/common/Button';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');

export default function OnboardingScreen() {
  const router = useRouter();
  const { user, token, loading } = useAuth();
  const [currentIndex, setCurrentIndex] = useState(0);

  useEffect(() => {
    if (!loading && user && token) {
      router.replace('/(tabs)');
    }
  }, [user, token, loading]);

  const slides = [
    {
      id: 1,
      title: 'Your Exam Success Partner',
      description: 'AI-powered preparation for India\'s toughest exam',
      illustration: (
        <View style={styles.illustrationCard}>
          <View style={styles.badgeTopLeft}>
            <MaterialCommunityIcons name="fire" size={16} color="#fca311" />
            <Text style={styles.badgeText}>12 Day Streak</Text>
          </View>
          <View style={styles.badgeRight}>
            <MaterialCommunityIcons name="flash" size={16} color="#48cae4" />
            <Text style={styles.badgeText}>4,820 XP</Text>
          </View>
          <View style={styles.dome} />
          <View style={styles.pillarsContainer}>
            {[...Array(6)].map((_, i) => (
              <View key={i} style={styles.pillar} />
            ))}
          </View>
          <View style={styles.base} />
        </View>
      ),
    },
    {
      id: 2,
      title: 'Personalized Study Plans',
      description: 'Adaptive learning paths tailored to your strengths and weaknesses',
      illustration: (
        <View style={[styles.illustrationCard, { justifyContent: 'center' }]}>
          <View style={styles.badgeTopLeft}>
            <MaterialCommunityIcons name="target" size={16} color="#fca311" />
            <Text style={styles.badgeText}>Daily Goals</Text>
          </View>
          <View style={styles.badgeRight}>
            <MaterialCommunityIcons name="calendar-check" size={16} color="#48cae4" />
            <Text style={styles.badgeText}>Adaptive</Text>
          </View>
          <View style={styles.calendarBody}>
            <View style={styles.calendarHeader} />
            <View style={styles.calendarGrid}>
               {[...Array(9)].map((_, i) => <View key={i} style={[styles.calendarDay, i < 4 ? {backgroundColor: '#48cae4'} : null]} />)}
            </View>
          </View>
        </View>
      ),
    },
    {
      id: 3,
      title: 'Comprehensive Mock Tests',
      description: 'Practice with full-length tests simulating the real exam environment',
      illustration: (
        <View style={[styles.illustrationCard, { justifyContent: 'center' }]}>
          <View style={styles.badgeTopLeft}>
            <MaterialCommunityIcons name="file-document-edit-outline" size={16} color="#fca311" />
            <Text style={styles.badgeText}>100+ Tests</Text>
          </View>
          <View style={styles.badgeRight}>
            <MaterialCommunityIcons name="check-decagram" size={16} color="#48cae4" />
            <Text style={styles.badgeText}>All India Rank</Text>
          </View>
          <View style={styles.documentBody}>
             <View style={styles.docLine} />
             <View style={styles.docLine} />
             <View style={[styles.docLine, { width: '60%' }]} />
             <View style={styles.docTick}>
                <MaterialCommunityIcons name="check-circle" size={36} color="#48cae4" />
             </View>
          </View>
        </View>
      ),
    },
    {
      id: 4,
      title: 'In-Depth Analytics',
      description: 'Track your progress with detailed insights and actionable feedback',
      illustration: (
        <View style={[styles.illustrationCard, { justifyContent: 'flex-end', alignItems: 'flex-end', flexDirection: 'row', paddingBottom: 25 }]}>
          <View style={styles.badgeTopLeft}>
            <MaterialCommunityIcons name="chart-line" size={16} color="#fca311" />
            <Text style={styles.badgeText}>Detailed Analysis</Text>
          </View>
          <View style={styles.badgeRight}>
            <MaterialCommunityIcons name="trending-up" size={16} color="#48cae4" />
            <Text style={styles.badgeText}>Top 5%</Text>
          </View>
          <View style={[styles.bar, { height: 40 }]} />
          <View style={[styles.bar, { height: 70 }]} />
          <View style={[styles.bar, { height: 50 }]} />
          <View style={[styles.bar, { height: 90, backgroundColor: '#fca311' }]} />
        </View>
      ),
    }
  ];

  const onViewableItemsChanged = useRef(({ viewableItems }: any) => {
    if (viewableItems && viewableItems.length > 0) {
      setCurrentIndex(viewableItems[0].index);
    }
  }).current;

  const viewConfig = useRef({ viewAreaCoveragePercentThreshold: 50 }).current;
  const flatListRef = useRef<FlatList>(null);

  const renderItem = ({ item }: { item: any }) => (
    <View style={{ width, alignItems: 'center' }}>
      <View style={styles.illustrationWrapper}>
        {item.illustration}
      </View>
      <View style={styles.textWrapper}>
        <Text style={styles.heading}>{item.title}</Text>
        <Text style={styles.description}>{item.description}</Text>
      </View>
    </View>
  );

  return (
    <LinearGradient
      colors={['#03045e', '#023e8a', '#0077b6']}
      style={styles.container}
    >
      <View style={styles.staticHeader}>
        <Animated.View entering={FadeInDown.delay(200).duration(800)} style={styles.iconContainer}>
          <MaterialCommunityIcons name="star-outline" size={24} color="#fca311" />
          <MaterialCommunityIcons name="book-open-outline" size={32} color="#ffffff" style={styles.bookIcon} />
        </Animated.View>
        <Animated.Text entering={FadeInDown.delay(400).duration(800)} style={styles.title}>
          Mindovia
        </Animated.Text>
        <Animated.Text entering={FadeInDown.delay(600).duration(800)} style={styles.subtitle}>
          Exam · COMPETITIVE EXAMS
        </Animated.Text>
      </View>

      <Animated.View entering={FadeInDown.delay(800).duration(1000)} style={styles.sliderSection}>
        <FlatList
          ref={flatListRef}
          data={slides}
          renderItem={renderItem}
          horizontal
          showsHorizontalScrollIndicator={false}
          pagingEnabled
          bounces={false}
          keyExtractor={(item) => item.id.toString()}
          onViewableItemsChanged={onViewableItemsChanged}
          viewabilityConfig={viewConfig}
        />
      </Animated.View>

      <Animated.View entering={FadeInUp.delay(1000).duration(800)} style={styles.bottomSectionFixed}>
        <View style={styles.pagination}>
          {slides.map((_, index) => (
            <View key={index} style={[styles.dot, currentIndex === index && styles.activeDot]} />
          ))}
        </View>

        <Button
          title={currentIndex === slides.length - 1 ? "Get Started Free" : "Next"}
          onPress={() => {
            if (currentIndex === slides.length - 1) {
              router.push('/login');
            } else {
              flatListRef.current?.scrollToIndex({ index: currentIndex + 1 });
            }
          }}
          style={styles.button}
          textStyle={styles.buttonText}
        />
        
        <Text style={styles.loginText} onPress={() => router.push('/signup')}>
          Don't have an account? <Text style={styles.loginTextBold}>Sign up</Text>
        </Text>
      </Animated.View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  staticHeader: {
    alignItems: 'center',
    paddingTop: 60,
  },
  sliderSection: {
    flex: 1,
    marginTop: 20,
  },
  illustrationWrapper: {
    alignItems: 'center',
    height: 160,
  },
  textWrapper: {
    paddingHorizontal: 24,
    alignItems: 'center',
    marginTop: 20,
    minHeight: 80,
  },
  bottomSectionFixed: {
    paddingHorizontal: 24,
    paddingBottom: 40,
    alignItems: 'center',
  },
  iconContainer: {
    width: 80,
    height: 80,
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: borderRadii.l,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
  },
  bookIcon: {
    marginTop: -4,
  },
  title: {
    ...typography.h1,
    color: '#ffffff',
    marginTop: 24,
  },
  subtitle: {
    ...typography.caption,
    color: 'rgba(255,255,255,0.8)',
    marginTop: 8,
    letterSpacing: 1.5,
  },
  illustrationCard: {
    width: width * 0.8,
    height: 160,
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: borderRadii.l,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingBottom: 20,
    overflow: 'hidden',
  },
  badgeTopLeft: {
    position: 'absolute',
    top: 20,
    left: -10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadii.round,
  },
  badgeRight: {
    position: 'absolute',
    top: 60,
    right: -10,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255,255,255,0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: borderRadii.round,
  },
  badgeText: {
    color: '#ffffff',
    marginLeft: 6,
    ...typography.caption,
    fontWeight: '600',
  },
  dome: {
    width: 80,
    height: 40,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderTopLeftRadius: 40,
    borderTopRightRadius: 40,
    marginBottom: -10,
  },
  pillarsContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 120,
  },
  pillar: {
    width: 12,
    height: 30,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderTopLeftRadius: 6,
    borderTopRightRadius: 6,
  },
  base: {
    width: 160,
    height: 12,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 6,
    marginTop: -2,
  },
  calendarBody: {
    width: 80,
    height: 90,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    overflow: 'hidden',
    marginTop: 10,
  },
  calendarHeader: {
    height: 20,
    backgroundColor: '#fca311',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    padding: 8,
    gap: 6,
    justifyContent: 'center',
  },
  calendarDay: {
    width: 14,
    height: 14,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3,
  },
  documentBody: {
    width: 70,
    height: 100,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 8,
    padding: 12,
    marginTop: 10,
  },
  docLine: {
    height: 6,
    backgroundColor: 'rgba(255,255,255,0.2)',
    borderRadius: 3,
    marginBottom: 8,
    width: '100%',
  },
  docTick: {
    position: 'absolute',
    bottom: -10,
    right: -10,
    backgroundColor: '#023e8a',
    borderRadius: 20,
    padding: 2,
  },
  bar: {
    width: 24,
    backgroundColor: 'rgba(255,255,255,0.2)',
    marginHorizontal: 4,
    borderTopLeftRadius: 4,
    borderTopRightRadius: 4,
  },
  heading: {
    ...typography.h3,
    color: '#ffffff',
    textAlign: 'center',
    marginBottom: 12,
  },
  description: {
    ...typography.body,
    color: 'rgba(255,255,255,0.8)',
    textAlign: 'center',
    marginBottom: 20,
  },
  pagination: {
    flexDirection: 'row',
    marginBottom: 40,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: 'rgba(255,255,255,0.3)',
    marginHorizontal: 4,
  },
  activeDot: {
    width: 24,
    backgroundColor: '#48cae4',
  },
  button: {
    backgroundColor: '#ffffff',
    width: '100%',
    marginBottom: 24,
  },
  buttonText: {
    color: '#03045e',
  },
  loginText: {
    ...typography.body,
    color: 'rgba(255,255,255,0.8)',
  },
  loginTextBold: {
    color: '#ffffff',
    fontWeight: '600',
  },
});
