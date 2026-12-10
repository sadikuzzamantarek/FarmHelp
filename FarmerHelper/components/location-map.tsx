import {
  Camera,
  Map,
  type CameraRef,
} from "@maplibre/maplibre-react-native";
import { useRef } from "react";
import { StyleSheet } from "react-native";

import { MAP_STYLES } from "@/constants/map-styles";
import type { LatLng } from "@/utils/geoBounds";

/**
 * The native map used inside the location picker.
 *
 * Kept in its own module and lazy-loaded by `location-picker.tsx`: MapLibre is
 * a native module, so importing it eagerly would crash provider screens in
 * Expo Go / web (same rule as `app/(tabs)/map.tsx`).
 *
 * Selection model: the map centre is the pick. The parent remounts this
 * component (via `key`) when it wants to jump the camera; panning stays free.
 */

type LocationMapProps = {
  initial: LatLng;
  dark: boolean;
  zoom?: number;
  onCenterChange: (point: LatLng) => void;
};

export function LocationMap({
  initial,
  dark,
  zoom = 15,
  onCenterChange,
}: LocationMapProps) {
  const mapRef = useRef<any>(null);
  const cameraRef = useRef<CameraRef>(null);

  return (
    <Map
      ref={mapRef}
      mapStyle={dark ? MAP_STYLES.dark : MAP_STYLES.light}
      onRegionDidChange={async () => {
        const center = await mapRef.current?.getCenter();
        if (center) onCenterChange({ lat: center[1], lng: center[0] });
      }}
      style={styles.map}
    >
      <Camera
        ref={cameraRef}
        initialViewState={{ center: [initial.lng, initial.lat], zoom }}
      />
    </Map>
  );
}

const styles = StyleSheet.create({
  map: { flex: 1 },
});
