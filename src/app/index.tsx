import { ActivityIndicator, View } from 'react-native';
import { useAppearance } from '../context/AppearanceContext';

export default function Index() {
  const { colors } = useAppearance();
  return <View style={{ flex: 1, backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }}><ActivityIndicator color={colors.primary} size="large" /></View>;
}
