import type {
    ForwardRefExoticComponent,
    RefAttributes,
} from 'react';

import type {
    StyleProp,
    ViewStyle,
} from 'react-native';

export type RunMapPoint = {
  latitude: number;
  longitude: number;
};

export type RunMapHandle = {
  animateToRegion: (
    region: {
      latitude: number;
      longitude: number;
      latitudeDelta: number;
      longitudeDelta: number;
    },
    duration?: number
  ) => void;
};

export type RunMapProps = {
  style?: StyleProp<ViewStyle>;
  currentCoordinate: RunMapPoint;
  routePoints: RunMapPoint[];
};

declare const RunMap: ForwardRefExoticComponent<
  RunMapProps &
    RefAttributes<RunMapHandle>
>;

export default RunMap;