export const PALETTE = {
  mainBg: '#FFFFFF',
  mapBg: '#F3F5F2',
  roads: '#D5D9DC',
  roadBorders: '#B8C0C5',
  buildings: '#E5E7EB',
  parks: '#B9D9B5',
  water: '#B9DDEB',
  primary: '#3977E8',
  delivery: '#F59E0B',
  text: '#263238',
};

export const MAP_WIDTH = 1000;
export const MAP_HEIGHT = 660;

// Organized 4x3 Smart City Avenue Grid (12 aligned intersections)
export const NODES = [
  // North Ave (Y = 120)
  { id: 0, name: 'North Gate', short: 'N0', x: 140, y: 120, type: 'intersection' },
  { id: 1, name: 'Tech Plaza', short: 'N1', x: 380, y: 120, type: 'intersection' },
  { id: 2, name: 'University', short: 'N2', x: 620, y: 120, type: 'intersection' },
  { id: 3, name: 'Riverfront Mall', short: 'N3', x: 860, y: 120, type: 'intersection' },

  // Central Blvd (Y = 330)
  { id: 4, name: 'Central Depot', short: 'DEPOT', x: 140, y: 330, type: 'depot' },
  { id: 5, name: 'Greenway Charge', short: 'CHG1', x: 380, y: 330, type: 'charger' },
  { id: 6, name: 'Civic Center', short: 'N6', x: 620, y: 330, type: 'intersection' },
  { id: 7, name: 'Eastside Charge', short: 'CHG2', x: 860, y: 330, type: 'charger' },

  // South Pkwy (Y = 540)
  { id: 8, name: 'Old Town', short: 'N8', x: 140, y: 540, type: 'intersection' },
  { id: 9, name: 'Market Square', short: 'N9', x: 380, y: 540, type: 'intersection' },
  { id: 10, name: 'South Station', short: 'N10', x: 620, y: 540, type: 'intersection' },
  { id: 11, name: 'Harbor Pier', short: 'N11', x: 860, y: 540, type: 'intersection' },
];

// 17 Orthogonal Grid Roads (Zero diagonal spaghetti)
export const ROADS = [
  // East-West Avenues
  { id: '0-1', from: 0, to: 1, time: 4, battery: 8 },
  { id: '1-2', from: 1, to: 2, time: 4, battery: 8 },
  { id: '2-3', from: 2, to: 3, time: 5, battery: 10, bridge: true },
  { id: '4-5', from: 4, to: 5, time: 3, battery: 6 },
  { id: '5-6', from: 5, to: 6, time: 4, battery: 8 },
  { id: '6-7', from: 6, to: 7, time: 5, battery: 10, bridge: true },
  { id: '8-9', from: 8, to: 9, time: 4, battery: 8 },
  { id: '9-10', from: 9, to: 10, time: 4, battery: 8 },
  { id: '10-11', from: 10, to: 11, time: 5, battery: 10, bridge: true },

  // North-South Streets
  { id: '0-4', from: 0, to: 4, time: 4, battery: 8 },
  { id: '4-8', from: 4, to: 8, time: 4, battery: 8 },
  { id: '1-5', from: 1, to: 5, time: 3, battery: 6 },
  { id: '5-9', from: 5, to: 9, time: 4, battery: 8 },
  { id: '2-6', from: 2, to: 6, time: 4, battery: 8 },
  { id: '6-10', from: 6, to: 10, time: 4, battery: 8 },
  { id: '3-7', from: 3, to: 7, time: 4, battery: 8 },
  { id: '7-11', from: 7, to: 11, time: 4, battery: 8 },
];

// Clean aligned secondary neighborhood streets inside blocks
export const LOCAL_STREETS = [
  'M 260 120 L 260 540',
  'M 500 120 L 500 540',
  'M 140 225 L 620 225',
  'M 140 435 L 620 435',
  'M 860 225 L 980 225',
  'M 860 435 L 980 435',
  'M 20 225 L 140 225',
  'M 20 435 L 140 435',
];

// Straight North-South Clockwork Canal at X = 740
export const CANAL_PATH = 'M 740 -20 L 740 680';

export const PARKS = [
  {
    id: 'p1',
    path: 'M 405 245 L 595 245 L 595 305 L 405 305 Z',
    pond: { cx: 500, cy: 275, rx: 22, ry: 12 },
    label: 'CIVIC PLAZA',
    lx: 500,
    ly: 275,
    trees: [],
  },
];

// Neatly aligned city blocks inside the grid cells (zero road overlap)
export const BUILDINGS = [
  // Block (140..380, 120..330) - split by local street at X=260, Y=225
  { x: 175, y: 148, w: 62, h: 52, rx: 5 },
  { x: 285, y: 148, w: 68, h: 54, rx: 5 },
  { x: 175, y: 248, w: 64, h: 56, rx: 5 },
  { x: 285, y: 248, w: 66, h: 54, rx: 5 },

  // Block (380..620, 120..330) - Tech & Civic Towers
  { x: 412, y: 146, w: 64, h: 56, rx: 6 },
  { x: 524, y: 146, w: 68, h: 56, rx: 6 },
  { x: 412, y: 248, w: 60, h: 54, rx: 6 },
  { x: 524, y: 248, w: 66, h: 56, rx: 6 },

  // Block (140..380, 330..540) - Old Town & Depot
  { x: 175, y: 356, w: 62, h: 54, rx: 5 },
  { x: 285, y: 356, w: 66, h: 56, rx: 5 },
  { x: 175, y: 458, w: 64, h: 56, rx: 5 },
  { x: 285, y: 458, w: 66, h: 54, rx: 5 },

  // Block (380..620, 330..540) - Market District
  { x: 412, y: 356, w: 64, h: 54, rx: 6 },
  { x: 524, y: 356, w: 66, h: 56, rx: 6 },
  { x: 412, y: 458, w: 62, h: 54, rx: 6 },
  { x: 524, y: 458, w: 68, h: 56, rx: 6 },

  // Waterfront West Strip (620..710)
  { x: 646, y: 150, w: 56, h: 58, rx: 6 },
  { x: 646, y: 245, w: 56, h: 56, rx: 6 },
  { x: 646, y: 358, w: 56, h: 56, rx: 6 },
  { x: 646, y: 456, w: 56, h: 56, rx: 6 },

  // Waterfront East Strip (770..860)
  { x: 778, y: 150, w: 56, h: 58, rx: 6 },
  { x: 778, y: 245, w: 56, h: 56, rx: 6 },
  { x: 778, y: 358, w: 56, h: 56, rx: 6 },
  { x: 778, y: 456, w: 56, h: 56, rx: 6 },

  // Outer Perimeter Blocks
  { x: 52, y: 148, w: 56, h: 56, rx: 5 },
  { x: 52, y: 248, w: 56, h: 54, rx: 5 },
  { x: 52, y: 356, w: 56, h: 56, rx: 5 },
  { x: 52, y: 456, w: 56, h: 56, rx: 5 },
  { x: 892, y: 148, w: 60, h: 56, rx: 5 },
  { x: 892, y: 248, w: 60, h: 54, rx: 5 },
  { x: 892, y: 356, w: 60, h: 56, rx: 5 },
  { x: 892, y: 456, w: 60, h: 56, rx: 5 },
];

export const DISTRICT_LABELS = [
  { text: 'WEST HUB', x: 260, y: 318 },
  { text: 'TECH DISTRICT', x: 500, y: 105 },
  { text: 'OLD TOWN', x: 260, y: 526 },
  { text: 'CIVIC QUARTER', x: 500, y: 318 },
  { text: 'RIVERFRONT', x: 810, y: 105 },
  { text: 'HARBOR SIDE', x: 810, y: 526 },
];

export const INITIAL_DELIVERIES = [
  { id: 'A', nodeId: 1, label: 'Order A', reward: 15, deadline: 8 },
  { id: 'B', nodeId: 3, label: 'Order B', reward: 50, deadline: 25 },
  { id: 'C', nodeId: 9, label: 'Order C', reward: 30, deadline: 16 },
];
