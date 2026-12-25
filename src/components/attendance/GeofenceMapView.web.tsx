import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';

export interface GeofenceMapViewProps {
  schoolLat: number;
  schoolLng: number;
  schoolLabel: string;
  radiusMeters: number;
  userLat: number | null;
  userLng: number | null;
  insideRadius: boolean;
}

export function GeofenceMapView({
  schoolLat,
  schoolLng,
  schoolLabel,
  radiusMeters,
  userLat,
  userLng,
  insideRadius,
}: GeofenceMapViewProps) {
  const srcDoc = useMemo(() => {
    const circleColor = insideRadius ? '#20A464' : '#E05252';
    const escapedLabel = JSON.stringify(schoolLabel);
    const userMarkerJs =
      userLat != null && userLng != null
        ? `L.circleMarker([${userLat}, ${userLng}], { radius: 8, color: '#00326d', fillColor: '#2563eb', fillOpacity: 1, weight: 3 }).addTo(map).bindPopup('Your Location');`
        : '';

    return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css" />
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script>
<style>html, body, #map { margin: 0; padding: 0; width: 100%; height: 100%; }</style>
</head>
<body>
<div id="map"></div>
<script>
  var map = L.map('map').setView([${schoolLat}, ${schoolLng}], 17);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19 }).addTo(map);
  L.marker([${schoolLat}, ${schoolLng}]).addTo(map).bindPopup(${escapedLabel});
  L.circle([${schoolLat}, ${schoolLng}], { radius: ${radiusMeters}, color: '${circleColor}', fillColor: '${circleColor}', fillOpacity: 0.22 }).addTo(map);
  ${userMarkerJs}
</script>
</body>
</html>`;
  }, [schoolLat, schoolLng, schoolLabel, radiusMeters, userLat, userLng, insideRadius]);

  return (
    <View style={styles.wrap}>
      {React.createElement('iframe', {
        srcDoc,
        style: { width: '100%', height: '100%', border: 'none' },
        title: 'Geofence Map',
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    flex: 1,
    backgroundColor: '#E8EFF8',
  },
});
