import type { PropsWithChildren } from 'react';
import { Image, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useAppearance } from '../context/AppearanceContext';

const photos = {
  home: require('../../assets/images/apollo-home-hero.png'),
  workout: require('../../assets/images/apollo-workout-hero.png'),
};

type Props = PropsWithChildren<{
  kind: keyof typeof photos;
  showPhoto?: boolean;
  style?: StyleProp<ViewStyle>;
}>;

/** Decorative photo with a theme-aware contrast veil; content remains real, accessible text. */
export default function PhotoHero({ kind, showPhoto = true, style, children }: Props) {
  const { colors, resolvedAppearance } = useAppearance();
  const overlay = resolvedAppearance === 'dark'
    ? 'rgba(21,26,32,0.82)'
    : kind === 'home' ? 'rgba(243,245,246,0.40)' : 'rgba(243,245,246,0.36)';
  return (
    <View style={[styles.hero, { backgroundColor: colors.heroSurface }, style]}>
      {showPhoto && (
        <>
          <Image source={photos[kind]} resizeMode="cover" style={styles.photo} accessible={false} importantForAccessibility="no" />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: overlay }]} />
        </>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 14, overflow: 'hidden', position: 'relative' },
  photo: { ...StyleSheet.absoluteFill, width: '100%', height: '100%' },
});
