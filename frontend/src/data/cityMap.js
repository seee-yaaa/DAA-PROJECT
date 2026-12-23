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

export const MAP_WIDTH = 1440;
export const MAP_HEIGHT = 930;

// Large 6x5 Smart City Grid (30 intersections)
// Columns X: 120, 360, 600, 840, 1080, 1320
// Rows Y:    115, 295, 475, 650, 825
export const NODES = [
  // Row 0 (Y = 115)
  { id: 0, name: 'North Gate', short: 'N0', x: 120, y: 115, type: 'intersection' },
  { id: 1, name: 'Tech Plaza', short: 'N1', x: 360, y: 115, type: 'intersection' },
  { id: 2, name: 'University', short: 'N2', x: 600, y: 115, type: 'intersection' },
  { id: 3, name: 'Riverfront Mall', short: 'N3', x: 840, y: 115, type: 'intersection' },
  { id: 4, name: 'Skyline Tower', short: 'N4', x: 1080, y: 115, type: 'intersection' },

  // Row 1 (Y = 295)
  { id: 5, name: 'Central Depot', short: 'DEPOT', x: 120, y: 295, type: 'depot' },
  { id: 6, name: 'Greenway Charge', short: 'CHG1', x: 360, y: 295, type: 'charger' },
  { id: 7, name: 'Civic Center', short: 'N7', x: 600, y: 295, type: 'intersection' },
  { id: 8, name: 'Canal District', short: 'N8', x: 840, y: 295, type: 'intersection' },
  { id: 9, name: 'Eastgate Hub', short: 'N9', x: 1080, y: 295, type: 'intersection' },

  // Row 2 (Y = 475)
  { id: 10, name: 'Old Town', short: 'N10', x: 120, y: 475, type: 'intersection' },
  { id: 11, name: 'Market Square', short: 'N11', x: 360, y: 475, type: 'intersection' },
  { id: 12, name: 'Metro Central', short: 'N12', x: 600, y: 475, type: 'intersection' },
  { id: 13, name: 'Eastside Charge', short: 'CHG2', x: 840, y: 475, type: 'charger' },
  { id: 14, name: 'Harbor Heights', short: 'N14', x: 1080, y: 475, type: 'intersection' },

  // Row 3 (Y = 650)
  { id: 15, name: 'West Docks', short: 'N15', x: 120, y: 650, type: 'intersection' },
  { id: 16, name: 'South Commons', short: 'N16', x: 360, y: 650, type: 'intersection' },
  { id: 17, name: 'South Charge', short: 'CHG3', x: 600, y: 650, type: 'charger' },
  { id: 18, name: 'Harbor Pier', short: 'N18', x: 840, y: 650, type: 'intersection' },
  { id: 19, name: 'Port Terminal', short: 'N19', x: 1080, y: 650, type: 'intersection' },

  // Column 5 (X = 1320)
  { id: 20, name: 'Eastwood Park', short: 'N20', x: 1320, y: 115, type: 'intersection' },
  { id: 21, name: 'Summit Station', short: 'N21', x: 1320, y: 295, type: 'intersection' },
  { id: 22, name: 'Bayview Charge', short: 'CHG4', x: 1320, y: 475, type: 'charger' },
  { id: 23, name: 'Oceanfront', short: 'N23', x: 1320, y: 650, type: 'intersection' },

  // Row 4 (Y = 825)
  { id: 24, name: 'South Docks', short: 'N24', x: 120, y: 825, type: 'intersection' },
  { id: 25, name: 'Foundry Square', short: 'N25', x: 360, y: 825, type: 'intersection' },
  { id: 26, name: 'Lakeview Hub', short: 'N26', x: 600, y: 825, type: 'intersection' },
  { id: 27, name: 'Marina Bay', short: 'N27', x: 840, y: 825, type: 'intersection' },
  { id: 28, name: 'Lighthouse Pt', short: 'N28', x: 1080, y: 825, type: 'intersection' },
  { id: 29, name: 'Cape Terminal', short: 'N29', x: 1320, y: 825, type: 'intersection' },
];

// 35 Roads: Aligned Grid Avenues + Unusual Diagonal / Curved Express Shortcuts
export const ROADS = [
  // East-West Aligned Avenues
  { id: '0-1', from: 0, to: 1, time: 4, battery: 8 },
  { id: '1-2', from: 1, to: 2, time: 4, battery: 8 },
  { id: '2-3', from: 2, to: 3, time: 5, battery: 10, bridge: true },
  { id: '3-4', from: 3, to: 4, time: 4, battery: 8 },

  { id: '5-6', from: 5, to: 6, time: 3, battery: 6 },
  { id: '6-7', from: 6, to: 7, time: 4, battery: 8 },
  { id: '7-8', from: 7, to: 8, time: 5, battery: 10, bridge: true },
  { id: '8-9', from: 8, to: 9, time: 4, battery: 8 },

  { id: '10-11', from: 10, to: 11, time: 4, battery: 8 },
  { id: '11-12', from: 11, to: 12, time: 4, battery: 8 },
  { id: '12-13', from: 12, to: 13, time: 5, battery: 10, bridge: true },
  { id: '13-14', from: 13, to: 14, time: 4, battery: 8 },

  { id: '15-16', from: 15, to: 16, time: 4, battery: 8 },
  { id: '16-17', from: 16, to: 17, time: 4, battery: 8 },
  { id: '17-18', from: 17, to: 18, time: 5, battery: 10, bridge: true },
  { id: '18-19', from: 18, to: 19, time: 4, battery: 8 },

  // North-South Aligned Streets
  { id: '0-5', from: 0, to: 5, time: 4, battery: 8 },
  { id: '5-10', from: 5, to: 10, time: 4, battery: 8 },
  { id: '10-15', from: 10, to: 15, time: 4, battery: 8 },

  { id: '1-6', from: 1, to: 6, time: 3, battery: 6 },
  { id: '6-11', from: 6, to: 11, time: 4, battery: 8 },
  { id: '11-16', from: 11, to: 16, time: 4, battery: 8 },

  { id: '2-7', from: 2, to: 7, time: 4, battery: 8 },
  { id: '7-12', from: 7, to: 12, time: 4, battery: 8 },
  { id: '12-17', from: 12, to: 17, time: 4, battery: 8 },

  { id: '3-8', from: 3, to: 8, time: 4, battery: 8 },
  { id: '8-13', from: 8, to: 13, time: 4, battery: 8 },
  { id: '13-18', from: 13, to: 18, time: 4, battery: 8 },

  { id: '4-9', from: 4, to: 9, time: 4, battery: 8 },
  { id: '9-14', from: 9, to: 14, time: 4, battery: 8 },
  { id: '14-19', from: 14, to: 19, time: 4, battery: 8 },

  // Unusual Express Shortcuts & Diagonal Bypasses
  { id: '0-6', from: 0, to: 6, time: 4, battery: 7, shortcut: true },
  { id: '7-11', from: 7, to: 11, time: 4, battery: 7, shortcut: true },
  { id: '2-8', from: 2, to: 8, time: 5, battery: 9, bridge: true, shortcut: true },
  { id: '13-19', from: 13, to: 19, time: 4, battery: 7, shortcut: true },
  { id: '10-16', from: 10, to: 16, time: 4, battery: 7, shortcut: true },

  // Extensions to Column 5 (Eastwood / Bayview / Cape)
  { id: '4-20', from: 4, to: 20, time: 4, battery: 8 },
  { id: '9-21', from: 9, to: 21, time: 4, battery: 8 },
  { id: '14-22', from: 14, to: 22, time: 4, battery: 8 },
  { id: '19-23', from: 19, to: 23, time: 4, battery: 8 },
  { id: '20-21', from: 20, to: 21, time: 4, battery: 8 },
  { id: '21-22', from: 21, to: 22, time: 4, battery: 8 },
  { id: '22-23', from: 22, to: 23, time: 4, battery: 8 },

  // Extensions to Row 4 (South Docks / Marina / Cape)
  { id: '15-24', from: 15, to: 24, time: 4, battery: 8 },
  { id: '16-25', from: 16, to: 25, time: 4, battery: 8 },
  { id: '17-26', from: 17, to: 26, time: 4, battery: 8 },
  { id: '18-27', from: 18, to: 27, time: 4, battery: 8 },
  { id: '19-28', from: 19, to: 28, time: 4, battery: 8 },
  { id: '23-29', from: 23, to: 29, time: 4, battery: 8 },
  { id: '24-25', from: 24, to: 25, time: 4, battery: 8 },
  { id: '25-26', from: 25, to: 26, time: 4, battery: 8 },
  { id: '26-27', from: 26, to: 27, time: 5, battery: 10, bridge: true },
  { id: '27-28', from: 27, to: 28, time: 4, battery: 8 },
  { id: '28-29', from: 28, to: 29, time: 4, battery: 8 },

  // New Express Shortcuts
  { id: '9-20', from: 9, to: 20, time: 4, battery: 7, shortcut: true },
  { id: '17-27', from: 17, to: 27, time: 5, battery: 9, bridge: true, shortcut: true },
];

// Secondary neighborhood streets inside blocks
export const LOCAL_STREETS = [
  'M 240 115 L 240 825',
  'M 480 115 L 480 825',
  'M 960 115 L 960 825',
  'M 1200 115 L 1200 825',
  'M 120 205 L 600 205',
  'M 120 385 L 600 385',
  'M 120 562 L 600 562',
  'M 120 738 L 600 738',
  'M 840 205 L 1320 205',
  'M 840 385 L 1320 385',
  'M 840 562 L 1320 562',
  'M 840 738 L 1320 738',
];

// Clockwork Canal at X = 720
export const CANAL_PATH = 'M 720 -20 L 720 950';

export const PARKS = [
  {
    id: 'p1',
    path: 'M 495 315 L 580 315 L 580 365 L 495 365 Z',
    pond: { cx: 538, cy: 340, rx: 16, ry: 10 },
    label: 'CIVIC PLAZA',
    lx: 538,
    ly: 340,
    trees: [],
  },
];

// City building footprints neatly tucked inside blocks
export const BUILDINGS = [
  { x: 150, y: 140, w: 62, h: 46, rx: 5 },
  { x: 268, y: 140, w: 64, h: 46, rx: 5 },
  { x: 388, y: 140, w: 64, h: 46, rx: 5 },
  { x: 508, y: 140, w: 64, h: 46, rx: 5 },

  { x: 150, y: 226, w: 62, h: 46, rx: 5 },
  { x: 268, y: 226, w: 64, h: 46, rx: 5 },
  { x: 388, y: 226, w: 64, h: 46, rx: 5 },
  { x: 508, y: 226, w: 64, h: 46, rx: 5 },

  { x: 150, y: 318, w: 62, h: 46, rx: 5 },
  { x: 268, y: 318, w: 64, h: 46, rx: 5 },
  { x: 388, y: 318, w: 64, h: 46, rx: 5 },

  { x: 150, y: 405, w: 62, h: 46, rx: 5 },
  { x: 268, y: 405, w: 64, h: 46, rx: 5 },
  { x: 388, y: 405, w: 64, h: 46, rx: 5 },
  { x: 508, y: 405, w: 64, h: 46, rx: 5 },

  { x: 150, y: 495, w: 62, h: 46, rx: 5 },
  { x: 268, y: 495, w: 64, h: 46, rx: 5 },
  { x: 388, y: 495, w: 64, h: 46, rx: 5 },
  { x: 508, y: 495, w: 64, h: 46, rx: 5 },

  { x: 150, y: 582, w: 62, h: 46, rx: 5 },
  { x: 268, y: 582, w: 64, h: 46, rx: 5 },
  { x: 388, y: 582, w: 64, h: 46, rx: 5 },
  { x: 508, y: 582, w: 64, h: 46, rx: 5 },

  // East of Canal
  { x: 872, y: 140, w: 64, h: 46, rx: 5 },
  { x: 988, y: 140, w: 64, h: 46, rx: 5 },
  { x: 872, y: 226, w: 64, h: 46, rx: 5 },
  { x: 988, y: 226, w: 64, h: 46, rx: 5 },
  { x: 872, y: 318, w: 64, h: 46, rx: 5 },
  { x: 988, y: 318, w: 64, h: 46, rx: 5 },
  { x: 872, y: 405, w: 64, h: 46, rx: 5 },
  { x: 988, y: 405, w: 64, h: 46, rx: 5 },
  { x: 872, y: 495, w: 64, h: 46, rx: 5 },
  { x: 988, y: 495, w: 64, h: 46, rx: 5 },
  { x: 872, y: 582, w: 64, h: 46, rx: 5 },
  { x: 988, y: 582, w: 64, h: 46, rx: 5 },

  // Column 5 (X = 1080..1320)
  { x: 1110, y: 140, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 140, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 226, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 226, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 318, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 318, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 405, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 405, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 495, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 495, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 582, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 582, w: 64, h: 46, rx: 5 },

  // Row 4 (Y = 650..825)
  { x: 150, y: 675, w: 62, h: 46, rx: 5 },
  { x: 268, y: 675, w: 64, h: 46, rx: 5 },
  { x: 388, y: 675, w: 64, h: 46, rx: 5 },
  { x: 508, y: 675, w: 64, h: 46, rx: 5 },
  { x: 150, y: 760, w: 62, h: 46, rx: 5 },
  { x: 268, y: 760, w: 64, h: 46, rx: 5 },
  { x: 388, y: 760, w: 64, h: 46, rx: 5 },
  { x: 508, y: 760, w: 64, h: 46, rx: 5 },
  { x: 872, y: 675, w: 64, h: 46, rx: 5 },
  { x: 988, y: 675, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 675, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 675, w: 64, h: 46, rx: 5 },
  { x: 872, y: 760, w: 64, h: 46, rx: 5 },
  { x: 988, y: 760, w: 64, h: 46, rx: 5 },
  { x: 1110, y: 760, w: 64, h: 46, rx: 5 },
  { x: 1228, y: 760, w: 64, h: 46, rx: 5 },
];

export const DISTRICT_LABELS = [
  { text: 'WEST HUB', x: 240, y: 95 },
  { text: 'TECH DISTRICT', x: 480, y: 95 },
  { text: 'RIVERFRONT', x: 960, y: 95 },
  { text: 'EASTWOOD', x: 1200, y: 95 },
  { text: 'OLD TOWN', x: 240, y: 860 },
  { text: 'METRO SOUTH', x: 480, y: 860 },
  { text: 'HARBOR PORT', x: 960, y: 860 },
  { text: 'CAPE BAY', x: 1200, y: 860 },
];

export const INITIAL_DELIVERIES = [
  { id: 'A', nodeId: 1, label: 'Order A', reward: 15, deadline: 10 },
  { id: 'B', nodeId: 4, label: 'Order B', reward: 55, deadline: 40 },
  { id: 'C', nodeId: 11, label: 'Order C', reward: 30, deadline: 16 },
  { id: 'D', nodeId: 18, label: 'Order D', reward: 45, deadline: 28 },
  { id: 'E', nodeId: 0, label: 'Order E', reward: 25, deadline: 14 },
  { id: 'F', nodeId: 9, label: 'Order F', reward: 40, deadline: 32 },
  { id: 'G', nodeId: 15, label: 'Order G', reward: 35, deadline: 20 },
  { id: 'H', nodeId: 3, label: 'Order H', reward: 40, deadline: 24 },
  { id: 'I', nodeId: 14, label: 'Order I', reward: 50, deadline: 36 },
  { id: 'J', nodeId: 19, label: 'Order J', reward: 60, deadline: 44 },
];
