#ifndef CLOCKWORK_DIJKSTRA_LINEAR_SCAN_HPP
#define CLOCKWORK_DIJKSTRA_LINEAR_SCAN_HPP

#include "Dijkstra.hpp"
#include "GameState.hpp"
#include "Graph.hpp"

// Independent O(V^2 + E) linear-scan Dijkstra baseline for benchmarking against
// priority-queue Dijkstra (O((V + E) log V)).
// Auxiliary space: O(V + E) (same adjacency list + O(V) result/visited arrays).
//
// Preserves Policy A:
// - Minimizes total travel time over open roads (non-negative weights).
// - Accumulates energy along the selected minimum-time path.
// - Deterministic tie-breaking: linear scan over [0, V-1] with strict '<'
//   selects the smallest vertex index on equal distances.
DijkstraResult runDijkstraLinearScan(const Graph& graph, int source);

// Finds the minimum-travel-time route from source to destination using
// runDijkstraLinearScan() without calling production runDijkstra() or findShortestRoute().
RouteResult findShortestRouteLinearScan(const Graph& graph, int source, int destination);

#endif // CLOCKWORK_DIJKSTRA_LINEAR_SCAN_HPP
