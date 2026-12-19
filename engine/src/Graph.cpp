#include "Graph.hpp"

Graph::Graph(int numVertices) {
    if (numVertices < 0) {
        numVertices = 0;
    }
    adj_.resize(static_cast<std::size_t>(numVertices));
}

int Graph::vertexCount() const {
    return static_cast<int>(adj_.size());
}

bool Graph::isValidVertex(int v) const {
    return v >= 0 && v < static_cast<int>(adj_.size());
}

bool Graph::hasRoad(int u, int v) const {
    if (!isValidVertex(u) || !isValidVertex(v)) {
        return false;
    }
    for (const Edge& edge : adj_[u]) {
        if (edge.to == v) {
            return true;
        }
    }
    return false;
}

bool Graph::addRoad(int u, int v, int travelTime, int energyCost) {
    if (!isValidVertex(u) || !isValidVertex(v)) {
        return false;
    }
    // Reject self-loops, negative weights, and duplicate roads between the same pair.
    if (u == v || travelTime < 0 || energyCost < 0 || hasRoad(u, v)) {
        return false;
    }

    adj_[u].push_back(Edge{v, travelTime, energyCost, true});
    adj_[v].push_back(Edge{u, travelTime, energyCost, true});
    return true;
}

bool Graph::setRoadAvailable(int u, int v, bool available) {
    if (!isValidVertex(u) || !isValidVertex(v)) {
        return false;
    }

    bool updatedForward = false;
    for (Edge& edge : adj_[u]) {
        if (edge.to == v) {
            edge.open = available;
            updatedForward = true;
            break;
        }
    }

    bool updatedReverse = false;
    for (Edge& edge : adj_[v]) {
        if (edge.to == u) {
            edge.open = available;
            updatedReverse = true;
            break;
        }
    }

    return updatedForward && updatedReverse;
}

bool Graph::blockRoad(int u, int v) {
    return setRoadAvailable(u, v, false);
}

bool Graph::restoreRoad(int u, int v) {
    return setRoadAvailable(u, v, true);
}

const std::vector<Edge>& Graph::getNeighbors(int u) const {
    static const std::vector<Edge> emptyNeighbors;
    if (!isValidVertex(u)) {
        return emptyNeighbors;
    }
    return adj_[u];
}
