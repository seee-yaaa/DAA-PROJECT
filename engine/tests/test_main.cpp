#include "DeliveryRequest.hpp"
#include "Dijkstra.hpp"
#include "GameState.hpp"
#include "Graph.hpp"

#include <cassert>
#include <iostream>
#include <vector>

namespace {

void testBasicShortestPath() {
    Graph city(5);
    assert(city.addRoad(0, 1, 4, 3));
    assert(city.addRoad(0, 2, 2, 2));
    assert(city.addRoad(2, 1, 1, 1));
    assert(city.addRoad(1, 3, 5, 4));
    assert(city.addRoad(2, 3, 8, 6));
    assert(city.addRoad(3, 4, 3, 2));

    const RouteResult res = findShortestRoute(city, 0, 4);
    assert(res.reachable);
    assert(res.totalTravelTime == 11); // 0 -> 2 (2) -> 1 (1) -> 3 (5) -> 4 (3)
    assert(res.totalEnergy == 9);      // 2 + 1 + 4 + 2
    assert((res.path == std::vector<int>{0, 2, 1, 3, 4}));
    std::cout << "[PASS] Test 1: Basic shortest path\n";
}

void testDirectVsIndirectRoute() {
    Graph city(3);
    // Direct road 0 <-> 2 is slower (15) than indirect 0 -> 1 -> 2 (4 + 5 = 9).
    assert(city.addRoad(0, 2, 15, 2));
    assert(city.addRoad(0, 1, 4, 3));
    assert(city.addRoad(1, 2, 5, 4));

    const RouteResult res = findShortestRoute(city, 0, 2);
    assert(res.reachable);
    assert(res.totalTravelTime == 9);
    assert(res.totalEnergy == 7);
    assert((res.path == std::vector<int>{0, 1, 2}));
    std::cout << "[PASS] Test 2: Direct versus indirect route\n";
}

void testUnreachableDestination() {
    Graph city(4);
    assert(city.addRoad(0, 1, 3, 2));
    assert(city.addRoad(2, 3, 4, 3)); // Separate disconnected component

    const RouteResult res = findShortestRoute(city, 0, 3);
    assert(!res.reachable);
    assert(res.totalTravelTime == 0);
    assert(res.totalEnergy == 0);
    assert(res.path.empty());
    std::cout << "[PASS] Test 3: Unreachable destination\n";
}

void testBlockedRoad() {
    Graph city(4);
    assert(city.addRoad(0, 1, 2, 1));
    assert(city.addRoad(1, 3, 2, 1));
    assert(city.addRoad(0, 2, 5, 3));
    assert(city.addRoad(2, 3, 5, 3));

    assert(city.blockRoad(1, 3));
    const RouteResult res = findShortestRoute(city, 0, 3);
    assert(res.reachable);
    assert(res.totalTravelTime == 10); // Must detour via 0 -> 2 -> 3
    assert(res.totalEnergy == 6);
    assert((res.path == std::vector<int>{0, 2, 3}));
    std::cout << "[PASS] Test 4: Blocked road\n";
}

void testRestoredRoad() {
    Graph city(4);
    assert(city.addRoad(0, 1, 2, 1));
    assert(city.addRoad(1, 3, 2, 1));
    assert(city.addRoad(0, 2, 5, 3));
    assert(city.addRoad(2, 3, 5, 3));

    assert(city.blockRoad(1, 3));
    assert(findShortestRoute(city, 0, 3).totalTravelTime == 10);

    assert(city.restoreRoad(1, 3));
    const RouteResult res = findShortestRoute(city, 0, 3);
    assert(res.reachable);
    assert(res.totalTravelTime == 4);
    assert(res.totalEnergy == 2);
    assert((res.path == std::vector<int>{0, 1, 3}));
    std::cout << "[PASS] Test 5: Restored road\n";
}

void testEnergyCalculationPolicyA() {
    Graph city(3);
    // Route A (0 -> 1 -> 2): faster (time = 6) but higher energy (energy = 12).
    // Route B (0 -> 2): slower (time = 10) but lower energy (energy = 3).
    // Under Policy A, Dijkstra selects Route A and reports energy = 12.
    assert(city.addRoad(0, 1, 3, 6));
    assert(city.addRoad(1, 2, 3, 6));
    assert(city.addRoad(0, 2, 10, 3));

    const RouteResult res = findShortestRoute(city, 0, 2);
    assert(res.reachable);
    assert(res.totalTravelTime == 6);
    assert(res.totalEnergy == 12);
    assert((res.path == std::vector<int>{0, 1, 2}));
    std::cout << "[PASS] Test 6: Energy calculation (Policy A)\n";
}

void testInvalidVerticesAndInputs() {
    Graph city(3);
    assert(!city.isValidVertex(-1));
    assert(!city.isValidVertex(3));
    assert(city.isValidVertex(0));

    // Invalid road additions should be rejected safely.
    assert(!city.addRoad(-1, 1, 5, 2));
    assert(!city.addRoad(0, 5, 5, 2));
    assert(!city.addRoad(1, 1, 5, 2));   // Self-loop
    assert(!city.addRoad(0, 1, -2, 2));  // Negative travel time
    assert(!city.addRoad(0, 1, 2, -1));  // Negative energy
    assert(city.addRoad(0, 1, 4, 2));
    assert(!city.addRoad(0, 1, 4, 2));   // Duplicate road
    assert(!city.addRoad(1, 0, 4, 2));   // Duplicate bidirectional road
    assert(!city.blockRoad(0, 2));       // Non-existent road

    const RouteResult invalidSrc = findShortestRoute(city, -1, 1);
    assert(!invalidSrc.reachable && invalidSrc.path.empty());

    const RouteResult invalidDst = findShortestRoute(city, 0, 99);
    assert(!invalidDst.reachable && invalidDst.path.empty());

    assert(city.getNeighbors(-1).empty());
    std::cout << "[PASS] Test 7: Invalid vertex and input validation\n";
}

void testSourceEqualsDestination() {
    Graph city(3);
    assert(city.addRoad(0, 1, 5, 3));

    const RouteResult res = findShortestRoute(city, 1, 1);
    assert(res.reachable);
    assert(res.totalTravelTime == 0);
    assert(res.totalEnergy == 0);
    assert((res.path == std::vector<int>{1}));
    std::cout << "[PASS] Test 8: Source equals destination\n";
}

void testEqualTravelTimeAlternatives() {
    Graph city(4);
    // Two equal-time paths from 0 to 3 (both totalTravelTime = 8):
    // 0 -> 1 -> 3 (time 4 + 4 = 8, energy 2 + 2 = 4)
    // 0 -> 2 -> 3 (time 4 + 4 = 8, energy 5 + 5 = 10)
    // Min-priority queue pops (4, 1) before (4, 2), so vertex 3 is settled via 1 first,
    // and strict '<' keeps parent[3] = 1 deterministically.
    assert(city.addRoad(0, 2, 4, 5));
    assert(city.addRoad(2, 3, 4, 5));
    assert(city.addRoad(0, 1, 4, 2));
    assert(city.addRoad(1, 3, 4, 2));

    const RouteResult res1 = findShortestRoute(city, 0, 3);
    const RouteResult res2 = findShortestRoute(city, 0, 3);
    assert(res1.reachable);
    assert(res1.totalTravelTime == 8);
    assert((res1.path == std::vector<int>{0, 1, 3}));
    assert(res1.totalEnergy == 4);
    assert(res1.path == res2.path);
    std::cout << "[PASS] Test 9: Equal travel-time alternatives (deterministic)\n";
}

void testZeroWeightRoad() {
    Graph city(3);
    // Zero travel-time express tunnel between 0 and 1.
    assert(city.addRoad(0, 1, 0, 1));
    assert(city.addRoad(1, 2, 3, 2));
    assert(city.addRoad(0, 2, 5, 4));

    const RouteResult res = findShortestRoute(city, 0, 2);
    assert(res.reachable);
    assert(res.totalTravelTime == 3);
    assert(res.totalEnergy == 3);
    assert((res.path == std::vector<int>{0, 1, 2}));
    std::cout << "[PASS] Test 10: Zero-weight road\n";
}

} // namespace

int main() {
    testBasicShortestPath();
    testDirectVsIndirectRoute();
    testUnreachableDestination();
    testBlockedRoad();
    testRestoredRoad();
    testEnergyCalculationPolicyA();
    testInvalidVerticesAndInputs();
    testSourceEqualsDestination();
    testEqualTravelTimeAlternatives();
    testZeroWeightRoad();

    std::cout << "\nAll 10 Graph & Dijkstra unit tests passed.\n";
    return 0;
}
