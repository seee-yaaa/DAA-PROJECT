#include "DijkstraLinearScan.hpp"

#include <algorithm>
#include <limits>
#include <utility>
#include <vector>

DijkstraResult runDijkstraLinearScan(const Graph& graph, int source) {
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

    std::vector<bool> visited(n, false);
    result.dist[source] = 0;
    result.energyTo[source] = 0;

    for (int iter = 0; iter < n; ++iter) {
        int u = -1;
        int bestDist = INF;

        // Linear scan over all vertices; strict '<' picks the smallest index on ties.
        for (int i = 0; i < n; ++i) {
            if (!visited[i] && result.dist[i] < bestDist) {
                bestDist = result.dist[i];
                u = i;
            }
        }

        if (u == -1) {
            break;
        }

        visited[u] = true;
        const int currentDist = result.dist[u];

        for (const Edge& edge : graph.getNeighbors(u)) {
            if (!edge.open) {
                continue;
            }
            if (currentDist > INF - edge.travelTime) {
                continue;
            }

            const int newDist = currentDist + edge.travelTime;
            if (newDist < result.dist[edge.to]) {
                result.dist[edge.to] = newDist;
                result.parent[edge.to] = u;
                result.energyTo[edge.to] = result.energyTo[u] + edge.energyCost;
            }
        }
    }

    for (int i = 0; i < n; ++i) {
        if (result.dist[i] == INF) {
            result.dist[i] = -1;
            result.energyTo[i] = 0;
        }
    }

    return result;
}

RouteResult findShortestRouteLinearScan(const Graph& graph, int source, int destination) {
    RouteResult route;
    if (!graph.isValidVertex(source) || !graph.isValidVertex(destination)) {
        return route;
    }

    const DijkstraResult dijkstra = runDijkstraLinearScan(graph, source);
    if (!dijkstra.validSource || dijkstra.dist[destination] == -1) {
        return route;
    }

    std::vector<int> path;
    for (int v = destination; v != -1; v = dijkstra.parent[v]) {
        path.push_back(v);
    }
    std::reverse(path.begin(), path.end());

    if (path.empty() || path.front() != source) {
        return route;
    }

    route.reachable = true;
    route.totalTravelTime = dijkstra.dist[destination];
    route.totalEnergy = dijkstra.energyTo[destination];
    route.path = std::move(path);
    return route;
}
