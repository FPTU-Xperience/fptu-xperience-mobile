import type { Coordinates, PlaceInfo } from '@/types/scan';

// The API does not currently offer a reverse-geocoding endpoint.
export async function fetchPlaceInfo(coords: Coordinates): Promise<PlaceInfo> {
  void coords;
  return { placeName: '', nearestActivity: '' };
}
