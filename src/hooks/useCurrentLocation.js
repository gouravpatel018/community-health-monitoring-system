import { useState } from 'react';

export function useCurrentLocation() {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const getLocation = () =>
    new Promise((resolve, reject) => {
      setError('');
      if (!navigator.geolocation) {
        const message = 'Current location is not supported in this browser.';
        setError(message);
        reject(new Error(message));
        return;
      }

      setLoading(true);
      navigator.geolocation.getCurrentPosition(
        (position) => {
          setLoading(false);
          resolve({
            latitude: position.coords.latitude.toFixed(6),
            longitude: position.coords.longitude.toFixed(6),
          });
        },
        (err) => {
          setLoading(false);
          const message = err.message || 'Unable to fetch current location.';
          setError(message);
          reject(new Error(message));
        },
        {
          enableHighAccuracy: true,
          timeout: 12000,
          maximumAge: 60000,
        },
      );
    });

  return { getLocation, loading, error };
}
