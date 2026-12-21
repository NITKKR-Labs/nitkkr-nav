// The campus's places: everything a student would name, and travel to each. What they are, where they stand and how
// sure anyone is of that is data (data/places.json, which says of every place where it was seen or pinned); where a
// walker arrives at each is curated in the same file. tools/arch-audit.mjs verifies standing space in the built scene.
//
// A place: { id, name, short?, group, x, z, arrive: { x, z, face }, sure, source, ... }. `x`, `z` are the place itself
// in the campus's metres (x east, z south); `arrive` is open ground beside it to stand on, and `face` the way to look
// from there, in degrees clockwise from north. `group` is one of hostel, academic, admin, food, sports, landmark,
// gate, green, housing, service; `sure` one of seen, pinned, deduced, guess.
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
