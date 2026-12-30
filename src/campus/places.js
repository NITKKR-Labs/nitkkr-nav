// Map coordinates are metres east and south. A stop has a map pin (x, z) and a separate open
// arrival point with a heading in degrees clockwise from north. tools/arch-audit.mjs checks clearance.
import data from './data/places.json';

/**
 * @param arrive the page's own way of putting the walker somewhere at once, still and facing a way:
 *   (x, z, face in degrees clockwise from north)
 * @returns `list`, every place; `goTo(id)`, which takes the walker to a place's arrival and returns the place (null
 *   for an id nobody has); `nearest(x, z)`, the place nearest a spot and how far off it is: { place, distance }
 */
export function createPlaces({ arrive }) {
  const list = data.places;
  const byId = new Map(list.map((place) => [place.id, place]));
  return {
    list,
    goTo(id) {
      const place = byId.get(id);
      if (!place?.arrive) return null;
      const {x, z, face, lookUp} = place.arrive;
      arrive(x, z, face, 0, false, lookUp);
      return place;
    },
    nearest(x, z) {
      let best = null;
      for (const place of list) {
        const distance = Math.hypot(place.x - x, place.z - z);
        if (!best || distance < best.distance) best = { place, distance };
      }
      return best;
    },
  };
}
