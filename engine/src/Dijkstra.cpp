#include "Dijkstra.hpp"

#include <algorithm>
#include <functional>
#include <limits>
#include <queue>
#include <utility>

DijkstraResult runDijkstra(const Graph& graph, int source) {
    DijkstraResult result;
    const int n = graph.vertexCount();

    if (!graph.isValidVertex(source)) {
        result.validSource = false;
        return result;
    }

    const int INF = std::numeric_limits<int>::max();
    result.validSource = true;
    result.dist.assign(n, INF);
    result.parent.assign(n, -1);
    result.energyTo.assign(n, 0);

    // Min-priority queue storing (currentTravelTime, vertex).
    // std::greater orders by travelTime first, then smaller vertex index on ties.
    using QueueNode = std::pair<int, int>;
    std::priority_queue<QueueNode, std::vector<QueueNode>, std::greater<QueueNode>> pq;

    result.dist[source] = 0;
    result.energyTo[source] = 0;
    pq.push({0, source});

    while (!pq.empty()) {
        const auto [currentDist, u] = pq.top();
        pq.pop();

        // Skip stale entries that were superseded by a shorter path.
        if (currentDist != result.dist[u]) {
            continue;
        }

        for (const Edge& edge : graph.getNeighbors(u)) {
            if (!edge.open) {
                continue;
            }
            // Guard against integer overflow when adding edge weight.
            if (currentDist > INF - edge.travelTime) {
                continue;
            }

            const int newDist = currentDist + edge.travelTime;
            // Strict '<' preserves deterministic tie-breaking based on pop order.
            if (newDist < result.dist[edge.to]) {
                result.dist[edge.to] = newDist;
                result.parent[edge.to] = u;
                result.energyTo[edge.to] = result.energyTo[u] + edge.energyCost;
                pq.push({newDist, edge.to});
            }
        }
    }

    // Replace INF sentinel with -1 for unreachable vertices.
    for (int i = 0; i < n; ++i) {
        if (result.dist[i] == INF) {
            result.dist[i] = -1;
            result.energyTo[i] = 0;
        }
    }

    return result;
}

RouteResult findShortestRoute(const Graph& graph, int source, int destination) {
    RouteResult route;
    if (!graph.isValidVertex(source) || !graph.isValidVertex(destination)) {
        return route;
    }

    const DijkstraResult dijkstra = runDijkstra(graph, source);
    if (!dijkstra.validSource || dijkstra.dist[destination] == -1) {
        return route;
    }

    // Reconstruct path from destination back to source using parent pointers.
    std::vector<int> path;
    for (int v = destination; v != -1; v = dijkstra.parent[v]) {
        path.push_back(v);
    }
    std::reverse(path.begin(), path.end());

    // Sanity check: reconstructed path must start at source.
    if (path.empty() || path.front() != source) {
        return route;
    }

    route.reachable = true;
    route.totalTravelTime = dijkstra.dist[destination];
    route.totalEnergy = dijkstra.energyTo[destination];
    route.path = std::move(path);
    return route;
}
