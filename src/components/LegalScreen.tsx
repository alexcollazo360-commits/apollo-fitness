import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter } from 'expo-router';
import { Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAppearance } from '../context/AppearanceContext';
import { LEGAL_UPDATED, PRIVACY_CONTACT, type LegalSection } from '../lib/legalContent';

export default function LegalScreen({ title, sections }: { title: string; sections: LegalSection[] }) {
  const { colors } = useAppearance();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  return (
    <View style={{ flex: 1, backgroundColor: colors.background, paddingTop: insets.top }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 }}>
        <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 22, fontWeight: '800', flex: 1 }}>{title}</Text>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, gap: 16, paddingBottom: insets.bottom + 24 }}>
        <Text style={{ color: colors.textSecondary }}>Last updated: {LEGAL_UPDATED} · ARELLIS LLC</Text>
        {sections.map(section => <View key={section.heading} style={{ gap: 6 }}>
          <Text accessibilityRole="header" style={{ color: colors.text, fontSize: 17, fontWeight: '800' }}>{section.heading}</Text>
          <Text selectable style={{ color: colors.textSecondary, fontSize: 15, lineHeight: 23 }}>{section.body}</Text>
        </View>)}
        <Pressable accessibilityRole="link" onPress={() => void Linking.openURL('mailto:' + PRIVACY_CONTACT).catch(() => {})}>
          <Text selectable style={{ color: colors.primary, fontWeight: '700' }}>{PRIVACY_CONTACT}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}
