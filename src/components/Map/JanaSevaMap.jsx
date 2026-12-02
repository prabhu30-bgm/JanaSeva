import React, { useEffect, useRef } from 'react';
import L from 'leaflet';

// Default center coordinates (Bengaluru Central)
const DEFAULT_CENTER = [12.9716, 77.5946]; // [lat, lng]

/**
 * Custom SVG Pin Generator for JanaSeva Points
 */
function createHubIcon(isSelected, isClosed) {
  const primaryColor = isSelected ? '#214B3D' : isClosed ? '#68766E' : '#2F6B48';
  const strokeColor = isSelected ? '#8DAA99' : '#FFFFFF';
  const width = isSelected ? 32 : 26;
  const height = isSelected ? 40 : 34;

  const svg = `
    <div style="position: relative; width: ${width}px; height: ${height}px; filter: drop-shadow(0 2px 4px rgba(0,0,0,0.25)); transition: transform 0.2s ease;">
      <svg width="${width}" height="${height}" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 0C6.268 0 0 6.268 0 14c0 9.8 12.3 20.8 13.3 21.7.4.3 1 .3 1.4 0C15.7 34.8 28 23.8 28 14 28 6.268 21.732 0 14 0z" fill="${primaryColor}" stroke="${strokeColor}" stroke-width="1.5"/>
        <circle cx="14" cy="14" r="6" fill="#FFFFFF"/>
        <circle cx="14" cy="14" r="3" fill="${primaryColor}"/>
      </svg>
      ${isSelected ? `<div style="position: absolute; bottom: -4px; left: 50%; transform: translateX(-50%); width: 8px; height: 3px; background: rgba(33,75,61,0.4); border-radius: 50%; filter: blur(1px);"></div>` : ''}
    </div>
  `;

  return L.divIcon({
    className: 'janaseva-map-hub-pin',
    html: svg,
    iconSize: [width, height],
    iconAnchor: [width / 2, height],
    popupAnchor: [0, -height + 4]
  });
}

/**
 * User GPS Location Pin Generator
 */
function createUserIcon() {
  const svg = `
    <div style="position: relative; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center;">
      <div style="position: absolute; width: 24px; height: 24px; border-radius: 50%; background: rgba(33, 75, 61, 0.2); animation: leaflet-pulse 2s infinite ease-out;"></div>
      <div style="width: 12px; height: 12px; border-radius: 50%; background: #214B3D; border: 2.5px solid #FFFFFF; box-shadow: 0 1px 4px rgba(0,0,0,0.35);"></div>
    </div>
  `;

  return L.divIcon({
    className: 'janaseva-user-gps-pin',
    html: svg,
    iconSize: [24, 24],
    iconAnchor: [12, 12]
  });
}

/**
 * JanaSevaMap
 * Interactive OpenStreetMap component powered by Leaflet.
 * Supports mini viewport mode, full discovery mode, 3km radius circles, and custom popups.
 */
export function JanaSevaMap({
  hubs = [],
  selectedHubId = null,
  onSelectHub = null,
  userCoords = null,
  showRadius = true,
  radiusKm = 3,
  height = '360px',
  mini = false,
  zoom = 13,
  center = null,
  interactive = true,
  className = '',
  style = {}
}) {
  const mapContainerRef = useRef(null);
  const mapInstanceRef = useRef(null);
  const markersRef = useRef({});
  const circleRef = useRef(null);
  const userMarkerRef = useRef(null);

  // Determine initial center
  const initialLat = center ? center[0] : userCoords ? userCoords.lat : DEFAULT_CENTER[0];
  const initialLng = center ? center[1] : userCoords ? userCoords.lng : DEFAULT_CENTER[1];

  // Initialize Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;
    if (mapInstanceRef.current) return; // Prevent duplicate instantiation

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLng],
      zoom: mini ? 12 : zoom,
      zoomControl: !mini && interactive,
      dragging: interactive,
      scrollWheelZoom: !mini && interactive,
      doubleClickZoom: interactive,
      touchZoom: interactive,
      attributionControl: !mini
    });

    // Official OpenStreetMap tiles (100% free, no API key or token required)
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> contributors',
      maxZoom: 19
    }).addTo(map);

    mapInstanceRef.current = map;

    // Handle container resize
    const resizeTimer = setTimeout(() => {
      if (mapInstanceRef.current && mapContainerRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 250);

    return () => {
      clearTimeout(resizeTimer);
      map.remove();
      mapInstanceRef.current = null;
      markersRef.current = {};
      circleRef.current = null;
      userMarkerRef.current = null;
    };
  }, []);

  // Update center or view when center coordinates or mini mode changes
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (center) {
      map.setView([center[0], center[1]], mini ? 13 : zoom, { animate: true });
    } else if (userCoords) {
      map.setView([userCoords.lat, userCoords.lng], mini ? 12 : zoom, { animate: true });
    }
  }, [center, userCoords, mini, zoom]);

  // Update 3 km Radius Circle
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const circleCenter = userCoords
      ? [userCoords.lat, userCoords.lng]
      : center
      ? [center[0], center[1]]
      : DEFAULT_CENTER;

    if (showRadius && radiusKm) {
      if (circleRef.current) {
        circleRef.current.setLatLng(circleCenter);
        circleRef.current.setRadius(radiusKm * 1000);
      } else {
        circleRef.current = L.circle(circleCenter, {
          radius: radiusKm * 1000,
          color: '#214B3D',
          weight: 1.5,
          dashArray: '4, 6',
          fillColor: '#8DAA99',
          fillOpacity: 0.08
        }).addTo(map);
      }
    } else if (circleRef.current) {
      map.removeLayer(circleRef.current);
      circleRef.current = null;
    }
  }, [showRadius, radiusKm, userCoords, center]);

  // Update User GPS Marker
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (userCoords) {
      const userLatLng = [userCoords.lat, userCoords.lng];
      if (userMarkerRef.current) {
        userMarkerRef.current.setLatLng(userLatLng);
      } else {
        userMarkerRef.current = L.marker(userLatLng, {
          icon: createUserIcon(),
          zIndexOffset: 1000
        })
          .addTo(map)
          .bindTooltip('Your Location', { direction: 'top', offset: [0, -12] });
      }
    } else if (userMarkerRef.current) {
      map.removeLayer(userMarkerRef.current);
      userMarkerRef.current = null;
    }
  }, [userCoords]);

  // Synchronize Hub Markers
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    const existingIds = new Set(Object.keys(markersRef.current));
    const currentHubs = hubs || [];

    // Remove obsolete markers
    currentHubs.forEach((h) => existingIds.delete(h.hubId));
    existingIds.forEach((id) => {
      if (markersRef.current[id]) {
        map.removeLayer(markersRef.current[id]);
        delete markersRef.current[id];
      }
    });

    // Add or update markers
    currentHubs.forEach((hub) => {
      const coords = hub.location?.coordinates || [DEFAULT_CENTER[1], DEFAULT_CENTER[0]];
      const lat = coords[1];
      const lng = coords[0];
      const isSelected = selectedHubId === hub.hubId;
      const isClosed = hub.status !== 'active';

      const icon = createHubIcon(isSelected, isClosed);

      if (markersRef.current[hub.hubId]) {
        // Update icon and position
        const marker = markersRef.current[hub.hubId];
        marker.setIcon(icon);
        marker.setLatLng([lat, lng]);
        marker.setZIndexOffset(isSelected ? 900 : 100);
      } else {
        // Create new marker
        const marker = L.marker([lat, lng], {
          icon,
          zIndexOffset: isSelected ? 900 : 100
        }).addTo(map);

        // Click handler
        marker.on('click', () => {
          if (onSelectHub) {
            onSelectHub(hub.hubId);
          }
        });

        // Popup content (for non-mini mode or clickable mini mode)
        const openHours =
          typeof hub.operatingHours === 'string'
            ? hub.operatingHours
            : hub.operatingHours?.open
            ? `${hub.operatingHours.open} – ${hub.operatingHours.close}`
            : '08:00 AM – 08:00 PM';

        const popupContent = `
          <div style="font-family: 'Inter', -apple-system, sans-serif; padding: 2px; min-width: 170px;">
            <div style="font-weight: 700; font-size: 13px; color: #214B3D; margin-bottom: 2px;">
              ${hub.name}
            </div>
            <div style="font-size: 11px; color: #68766E; margin-bottom: 6px;">
              ${hub.locality || hub.address || 'Verified Community Hub'}
            </div>
            <div style="display: flex; align-items: center; justify-content: space-between; font-size: 10px; margin-bottom: 8px;">
              <span style="color: ${isClosed ? '#B42332' : '#2F6B48'}; font-weight: 600;">
                ${isClosed ? '● Temporary Closure' : '● Open for Collection'}
              </span>
              <span style="color: #68766E;">${openHours}</span>
            </div>
            <a href="/hubs/${hub.hubId}" style="display: block; text-align: center; background-color: #214B3D; color: #FFFFFF; text-decoration: none; font-size: 11px; font-weight: 600; padding: 5px 10px; border-radius: 6px;">
              View Hub Details →
            </a>
          </div>
        `;

        marker.bindPopup(popupContent, {
          maxWidth: 240,
          className: 'janaseva-custom-popup'
        });

        markersRef.current[hub.hubId] = marker;
      }
    });

    // Invalidate map size to ensure all tiles render properly
    const fitTimer = setTimeout(() => {
      if (mapInstanceRef.current && mapContainerRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 100);

    return () => {
      clearTimeout(fitTimer);
    };
  }, [hubs, selectedHubId, onSelectHub]);

  // When selectedHubId changes, center and open popup
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !selectedHubId) return;

    const marker = markersRef.current[selectedHubId];
    if (marker) {
      const latLng = marker.getLatLng();
      map.panTo(latLng, { animate: true });
      if (!mini) {
        marker.openPopup();
      }
    }
  }, [selectedHubId, mini]);

  return (
    <div
      style={{
        width: '100%',
        height,
        borderRadius: 'var(--radius-control, 8px)',
        overflow: 'hidden',
        position: 'relative',
        border: '1px solid var(--color-border, #E1E7E2)',
        backgroundColor: '#E8EFEA',
        ...style
      }}
      className={`janaseva-map-wrapper ${className}`}
    >
      <div
        ref={mapContainerRef}
        style={{
          width: '100%',
          height: '100%',
          zIndex: 1
        }}
      />
      {mini && (
        <div
          style={{
            position: 'absolute',
            bottom: '6px',
            right: '8px',
            backgroundColor: 'rgba(255, 255, 255, 0.88)',
            backdropFilter: 'blur(4px)',
            padding: '2px 6px',
            borderRadius: '4px',
            fontSize: '9px',
            fontWeight: 500,
            color: '#68766E',
            zIndex: 1000,
            pointerEvents: 'none'
          }}
        >
          © OpenStreetMap
        </div>
      )}
    </div>
  );
}

export default JanaSevaMap;
