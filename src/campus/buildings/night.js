// Who is up after dark. For a building, how many of its rooms have a light on in the evening and how many keep one
// on through the small hours, read from what the map says the building is (its group, its name, its type). A
// kind's shader hands the two to roomLight (lib/glsl.js), room by room. An entry can say its own: `lit: [evening, late]`.
const LIFE = [
  // a mess hall is lit from end to end until it shuts
  [/\bmess\b|canteen/, [1, 0.02]],
  [/utility|shed|parking|sports|theatre|round|temple/, [0.04, 0.02]],
  // most of a hostel is awake all evening, and some of it all night
  [/hostel|bhawan|dormitory/, [0.8, 0.22]],
  [/housing|quarters|residential|guest house|outside campus/, [0.5, 0.04]],
  [/market|shop/, [0.75, 0.03]],
  [/library/, [0.5, 0.03]],
  [/clinic/, [0.3, 0.2]],
];
// (offices, classrooms and what nobody has named: shut, a light forgotten in one room in sixteen)
const SHUT = [0.06, 0.03];

export function lifeOf(entry) {
  if (entry.lit) return entry.lit;
  const told = `${entry.group ?? ''} ${entry.name ?? ''} ${entry.type ?? ''}`.toLowerCase();
  return LIFE.find(([word]) => word.test(told))?.[1] ?? SHUT;
}
