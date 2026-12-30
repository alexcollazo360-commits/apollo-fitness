import { useState, type PropsWithChildren } from 'react';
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
  const [size, setSize] = useState({ width: 0, height: 0 });
  const overlay = resolvedAppearance === 'dark'
    ? 'rgba(21,26,32,0.66)'
    : kind === 'home' ? 'rgba(243,245,246,0.72)' : 'rgba(243,245,246,0.36)';
  return (
    <View
      style={[styles.hero, { backgroundColor: colors.heroSurface }, style]}
      onLayout={({ nativeEvent: { layout } }) => setSize(previous =>
        previous.width === layout.width && previous.height === layout.height
          ? previous : { width: layout.width, height: layout.height })}
    >
      {showPhoto && size.width > 0 && size.height > 0 && (
        <>
          <Image source={photos[kind]} resizeMode="cover" style={[styles.photo, size]} accessible={false} importantForAccessibility="no" />
          <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: overlay }]} />
        </>
      )}
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: 16, overflow: 'hidden', position: 'relative' },
  photo: { position: 'absolute', top: 0, left: 0 },
});
