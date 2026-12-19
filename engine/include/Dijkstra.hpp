#ifndef CLOCKWORK_DIJKSTRA_HPP
#define CLOCKWORK_DIJKSTRA_HPP

#include "GameState.hpp"
#include "Graph.hpp"
#include <vector>

// Holds single-source Dijkstra outputs for reuse across multiple destinations.
struct DijkstraResult {
    bool validSource = false;   // False if source vertex is out of range
    std::vector<int> dist;      // Minimum travel time from source (-1 if unreachable)
    std::vector<int> parent;    // Predecessor vertex on shortest-time path (-1 if none)
    std::vector<int> energyTo;  // Summed energy cost along the selected minimum-time path
};

// Runs Dijkstra's algorithm from source using Policy A:
// - Minimizes total travel time over open roads (non-negative weights).
// - Sums energy along the selected minimum-time path (does NOT optimize energy separately).
// - Deterministic tie-breaking: relaxes only on strictly smaller travel time (<),
//   and the min-priority queue pops smaller vertex indices first on equal distance.
DijkstraResult runDijkstra(const Graph& graph, int source);

// Finds the minimum-travel-time route from source to destination under Policy A.
// Returns RouteResult with reachable = false if source/destination is invalid or unreachable.
RouteResult findShortestRoute(const Graph& graph, int source, int destination);

#endif // CLOCKWORK_DIJKSTRA_HPP
