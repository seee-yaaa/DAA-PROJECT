import cityGraph from '../../../shared/cityGraph.json' with { type: 'json' };

export const PALETTE = cityGraph.palette;
export const MAP_WIDTH = cityGraph.mapWidth;
export const MAP_HEIGHT = cityGraph.mapHeight;

// Large 6x5 Smart City Grid (30 intersections)
export const NODES = cityGraph.nodes;

// 56 Roads: Aligned Grid Avenues, Bridges & Express Shortcuts
export const ROADS = cityGraph.roads;

// Secondary neighborhood streets inside blocks
export const LOCAL_STREETS = cityGraph.localStreets;

// Clockwork Canal at X = 720
export const CANAL_PATH = cityGraph.canalPath;

export const PARKS = cityGraph.parks;

// City building footprints neatly tucked inside blocks
export const BUILDINGS = cityGraph.buildings;

export const DISTRICT_LABELS = cityGraph.districtLabels;

export const INITIAL_DELIVERIES = cityGraph.initialDeliveries;
