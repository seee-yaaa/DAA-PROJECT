#ifndef CLOCKWORK_GRAPH_HPP
#define CLOCKWORK_GRAPH_HPP

#include <vector>

// Represents a directed edge in the adjacency list for a road between intersections.
struct Edge {
    int to = -1;            // Destination intersection vertex
    int travelTime = 0;     // Non-negative travel time cost
    int energyCost = 0;     // Non-negative battery energy cost
    bool open = true;       // False when the road is blocked/unavailable
};

// Represents the city road network as an adjacency list of bidirectional roads.
class Graph {
public:
    // Creates a graph with numVertices intersections (0 .. numVertices - 1).
    // Negative vertex counts are clamped to 0.
    explicit Graph(int numVertices);

    // Returns the number of intersections in the city graph.
    int vertexCount() const;

    // Returns true if vertex index v is within [0, vertexCount() - 1].
    bool isValidVertex(int v) const;

    // Adds a bidirectional road between u and v with non-negative weights.
    // Returns false if vertices are invalid, u == v, weights are negative,
    // or a road between u and v already exists.
    bool addRoad(int u, int v, int travelTime, int energyCost);

    // Marks the bidirectional road between u and v as available or unavailable.
    // Returns false if vertices are invalid or no road exists between u and v.
    bool setRoadAvailable(int u, int v, bool available);

    // Convenience wrappers for blocking and restoring a road.
    bool blockRoad(int u, int v);
    bool restoreRoad(int u, int v);

    // Returns true if a road exists between u and v (regardless of open status).
    bool hasRoad(int u, int v) const;

    // Returns the list of outgoing roads from vertex u.
    // Returns an empty list if u is invalid.
    const std::vector<Edge>& getNeighbors(int u) const;

private:
    std::vector<std::vector<Edge>> adj_;
};

#endif // CLOCKWORK_GRAPH_HPP
