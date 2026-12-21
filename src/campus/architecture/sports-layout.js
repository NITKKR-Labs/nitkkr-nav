// metres in the campus map. yaw = degrees clockwise from north. The playable
// targets are generated and tested against these same constants.
export const COURTS = {
  basketball: { surfaceY: 0.051, x: -99, z: -180, yaw: 4, width: 15, length: 28, rimZ: 12.425, rimY: 3.05, rimR: 0.225 },
  cricket: { surfaceY: 0.035, x: -17.5, z: -241, yaw: 11.3, width: 3.05, length: 20.12, wicketZ: 10.06, wicketY: 0.711 },
  // The large striped north frame resolves near (86,-322) in both
  // local flights. The other end and the lines are inferred for play.
  football: { surfaceY: 0.032, x: 79, z: -271, yaw: 7.5, width: 60, length: 102, goalZ: 51, goalWidth: 7.32, goalY: 2.44 },
  swimming: { surfaceY: 0.09, x: 214, z: -297.5, yaw: 8, width: 25, length: 50 },
  tennis: { surfaceY: 0.041, x: 32.5, z: -133.5, yaw: 0, width: 10.97, length: 23.77 },
  volleyball: { surfaceY: 0.032, x: -110.55, z: -126.27, yaw: 1, width: 9, length: 18 },
  volleyballEast: { surfaceY: 0.032, x: -85.58, z: -123.86, yaw: 1, width: 9, length: 18 },
  track: { surfaceY: 0.025, x: -14.5, z: -256, yaw: 0, width: 87, length: 164, lanes: 6, laneWidth: 1.14 },
};

export function fieldPoint(layout, x, z) {
  const a = layout.yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: layout.x + c * x - s * z, z: layout.z + s * x + c * z };
}
export function courtPoint(layout, x, z) {
  const a = layout.yaw * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return { x: c * (x - layout.x) + s * (z - layout.z), z: -s * (x - layout.x) + c * (z - layout.z) };
}

// The worn patch in 0019 at 01:42 is separate from the two green
// badminton surfaces on the other side of the cycle shelter.
export const HARIHAR_SAND=Object.freeze({x:225.13,z:586.14,yaw:23.5,width:11.74,length:20.12,surfaceY:.018});

// Outdoor exercise patch immediately north of the two fenced badminton
// courts (drone 0009 at 01:42 and 02:18). Station spacing follows the
// two visible rows. The three exercise assignments are game choices.
// Yaw uses the camera convention (0 faces -z), height is absolute bar
// centre for pullups, otherwise the top of the level exercise surface.
export const GYM_STATIONS = [
  { kind:'pullup', x:-110.38, z:-301.79, yaw:-Math.PI/2, height:2.20 },
  { kind:'jacks',  x:-110.38, z:-297.66, yaw:-Math.PI/2, height:.046 },
  { kind:'squat',  x:-110.38, z:-305.92, yaw:-Math.PI/2, height:.046 },
];

// Open-air courts are represented separately from playable targets to
// keep the existing activity controllers on one well-defined field each.
export const BADMINTON_PAIR=[
  {x:-114.638,z:-275.834,yaw:0},
  {x:-105.816,z:-275.834,yaw:0},
];
export const LAWN_COURTS=[-34.0,-20.7,-7.4,5.9,19.2].map(x=>({x,z:-133.5,yaw:0}));
// Small striped frames at the ends of a worn run in front of B11.
// See the survey and uncertainties in research/architecture.md.
export const HANDBALL={x:51.9,z:-191.75,yaw:7.2};
// West row from 0004 02:04 and 0009 00:54, 01:16 and 01:18. The eastern
// bank supplements it in the game. Last number is the aim along the
// pitch in local metres, spreading the seven beams between both goals.
export const PITCH_LIGHTS=[
  [48,-332,-47],[42.5,-292,-16],[37.8,-253,19],[32.3,-214,43],
  [124.9,-310.6,-39],[120.55,-267,0],[116.3,-222.4,39],
];
export const PRACTICE_NETS={x:128.91,z:-350.413,yaw:5.4};
export const KABADDI=[{x:-81.168,z:-292.537,yaw:0},{x:-81.168,z:-311.476,yaw:0}];
// Both allocations remain virtual. A pair of taller striped net posts
// is visible at the western end of the enclosure in 0009 at 02:58.
export const KHO_KHO={x:76.3,z:-184.386,yaw:4};
export const BALL_BADMINTON={x:-51.921,z:-139.735,yaw:0};
// Two faded arcs on the concrete apron south of Kalpana Bhawan's
// circular forecourt. The sports directory confirms the second location.
export const HOSTEL_BASKETBALL={...COURTS.basketball,x:-247.73,z:292.73,yaw:96.6,surfaceY:.056};

// The H1 lawn in the October 2026 walk has an outdoor equipment row.
// Floor exercises use the clear strip in front, with appearance and exact
// placement reconstructed from the broad view at 00:26.
export const H1_GYM_STATIONS = [
  {kind:'jacks', x:354.2,z:301.2,yaw:-Math.PI/2,height:0},
  {kind:'squat', x:354.2,z:305.4,yaw:-Math.PI/2,height:0},
  {kind:'lunge', x:354.2,z:309.6,yaw:-Math.PI/2,height:0},
];
