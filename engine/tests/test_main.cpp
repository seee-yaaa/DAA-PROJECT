#include "Backtracking.hpp"
#include "DeliveryRequest.hpp"
#include "Dijkstra.hpp"
#include "DijkstraLinearScan.hpp"
#include "DynamicProgramming.hpp"
#include "ExhaustiveSubset.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include "Greedy.hpp"
#include "InsertionSort.hpp"
#include "JsonAdapter.hpp"
#include "MergeSort.hpp"
#include "UnprunedBacktracking.hpp"

#include <algorithm>
#include <cassert>
#include <iostream>
#include <limits>
#include <nlohmann/json.hpp>
#include <random>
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

DeliveryRequest makeReq(int id, int dest, int reward, int deadline, int service = 2, int energy = 5) {
    DeliveryRequest req;
    req.id = id;
    req.pickupNode = 0;
    req.destinationNode = dest;
    req.reward = reward;
    req.deadline = deadline;
    req.serviceTime = service;
    req.estimatedEnergy = energy;
    req.status = DeliveryStatus::Pending;
    return req;
}

void assertSortedInvariant(const std::vector<DeliveryRequest>& list) {
    for (std::size_t i = 1; i < list.size(); ++i) {
        assert(!shouldComeBefore(list[i], list[i - 1]));
    }
}

void testMergeSortEmptyList() {
    const std::vector<DeliveryRequest> input;
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted.empty());
    assert(res.comparisons == 0);
    assert(res.mergeOperations == 0);
    std::cout << "[PASS] MergeSort Test 1: Empty delivery list\n";
}

void testMergeSortSingleElement() {
    const std::vector<DeliveryRequest> input = {makeReq(7, 3, 40, 15)};
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted.size() == 1);
    assert(res.sorted[0].id == 7);
    assert(res.sorted[0].destinationNode == 3);
    assert(res.sorted[0].reward == 40);
    assert(res.sorted[0].deadline == 15);
    assert(res.comparisons == 0);
    assert(res.mergeOperations == 0);
    std::cout << "[PASS] MergeSort Test 2: Single delivery\n";
}

void testMergeSortTwoSorted() {
    const std::vector<DeliveryRequest> input = {
        makeReq(1, 2, 30, 10),
        makeReq(2, 4, 50, 20),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted.size() == 2);
    assert(res.sorted[0].id == 1 && res.sorted[1].id == 2);
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 3: Two deliveries in sorted order\n";
}

void testMergeSortTwoReverse() {
    const std::vector<DeliveryRequest> input = {
        makeReq(2, 4, 50, 20),
        makeReq(1, 2, 30, 10),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted.size() == 2);
    assert(res.sorted[0].id == 1 && res.sorted[1].id == 2);
    // Original input must remain unmodified.
    assert(input[0].id == 2 && input[1].id == 1);
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 4: Two deliveries in reverse order (non-mutating)\n";
}

void testMergeSortRandomOrder() {
    const std::vector<DeliveryRequest> input = {
        makeReq(5, 6, 45, 28),
        makeReq(1, 3, 35, 15),
        makeReq(4, 7, 80, 36),
        makeReq(2, 5, 55, 24),
        makeReq(3, 4, 30, 18),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted.size() == 5);
    assert(res.sorted[0].id == 1); // deadline 15
    assert(res.sorted[1].id == 3); // deadline 18
    assert(res.sorted[2].id == 2); // deadline 24
    assert(res.sorted[3].id == 5); // deadline 28
    assert(res.sorted[4].id == 4); // deadline 36
    assertSortedInvariant(res.sorted);
    assert(res.mergeOperations == 4);
    std::cout << "[PASS] MergeSort Test 5: Multiple deliveries in random order\n";
}

void testMergeSortAlreadySorted() {
    const std::vector<DeliveryRequest> input = {
        makeReq(1, 1, 50, 10),
        makeReq(2, 2, 40, 15),
        makeReq(3, 3, 30, 20),
        makeReq(4, 4, 20, 25),
    };
    const MergeSortResult res = sortDeliveries(input);
    for (std::size_t i = 0; i < input.size(); ++i) {
        assert(res.sorted[i].id == input[i].id);
    }
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 6: Already sorted deliveries\n";
}

void testMergeSortReverseSorted() {
    const std::vector<DeliveryRequest> input = {
        makeReq(4, 4, 20, 25),
        makeReq(3, 3, 30, 20),
        makeReq(2, 2, 40, 15),
        makeReq(1, 1, 50, 10),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted[0].id == 1);
    assert(res.sorted[1].id == 2);
    assert(res.sorted[2].id == 3);
    assert(res.sorted[3].id == 4);
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 7: Reverse sorted deliveries\n";
}

void testMergeSortDuplicateDeadlines() {
    // Equal deadline (20): higher reward must appear first; equal reward breaks by lower ID.
    const std::vector<DeliveryRequest> input = {
        makeReq(10, 1, 30, 20),
        makeReq(8, 2, 70, 20),
        makeReq(5, 3, 70, 20),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted[0].id == 5);  // deadline 20, reward 70, id 5
    assert(res.sorted[1].id == 8);  // deadline 20, reward 70, id 8
    assert(res.sorted[2].id == 10); // deadline 20, reward 30, id 10
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 8: Duplicate deadlines (reward & ID tie-breakers)\n";
}

void testMergeSortDuplicateRewards() {
    // Equal reward (50): earlier deadline still takes precedence.
    const std::vector<DeliveryRequest> input = {
        makeReq(1, 2, 50, 30),
        makeReq(2, 3, 50, 12),
        makeReq(3, 4, 50, 20),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted[0].id == 2); // deadline 12
    assert(res.sorted[1].id == 3); // deadline 20
    assert(res.sorted[2].id == 1); // deadline 30
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 9: Duplicate rewards\n";
}

void testMergeSortStabilityEqualKeys() {
    // Identical comparison keys (deadline=15, reward=40, id=99), distinguished by destinationNode.
    // Merge Sort must preserve original relative order: dest 1 -> dest 4 -> dest 7.
    const std::vector<DeliveryRequest> input = {
        makeReq(99, 1, 40, 15, 2, 3),
        makeReq(1, 2, 10, 30, 2, 4),
        makeReq(99, 4, 40, 15, 5, 6),
        makeReq(2, 3, 90, 10, 1, 2),
        makeReq(99, 7, 40, 15, 8, 9),
    };
    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted[0].id == 2);
    assert(res.sorted[1].id == 99 && res.sorted[1].destinationNode == 1);
    assert(res.sorted[2].id == 99 && res.sorted[2].destinationNode == 4);
    assert(res.sorted[3].id == 99 && res.sorted[3].destinationNode == 7);
    assert(res.sorted[4].id == 1);
    assertSortedInvariant(res.sorted);
    std::cout << "[PASS] MergeSort Test 10: Stability on equal comparison keys\n";
}

void testMergeSortLargerBatchAndIntegrity() {
    const int n = 120;
    std::vector<DeliveryRequest> input;
    input.reserve(n);

    for (int i = 0; i < n; ++i) {
        const int id = n - i;
        const int deadline = 10 + ((i * 37) % 50);
        const int reward = 20 + ((i * 19) % 80);
        const int dest = i % 8;
        const int service = 1 + (i % 5);
        const int energy = 2 + (i % 12);
        input.push_back(makeReq(id, dest, reward, deadline, service, energy));
    }

    const MergeSortResult res = sortDeliveries(input);
    assert(res.sorted.size() == input.size());
    assertSortedInvariant(res.sorted);
    assert(res.comparisons > 0);
    assert(res.mergeOperations == static_cast<std::size_t>(n - 1));

    // Verify every single request ID (1..n) and its fields are preserved without loss or corruption.
    std::vector<bool> seen(n + 1, false);
    for (const DeliveryRequest& r : res.sorted) {
        assert(r.id >= 1 && r.id <= n);
        assert(!seen[r.id]);
        seen[r.id] = true;

        const int origIdx = n - r.id;
        assert(r.destinationNode == origIdx % 8);
        assert(r.serviceTime == 1 + (origIdx % 5));
        assert(r.estimatedEnergy == 2 + (origIdx % 12));
        assert(r.status == DeliveryStatus::Pending);
    }
    for (int id = 1; id <= n; ++id) {
        assert(seen[id]);
    }
    std::cout << "[PASS] MergeSort Test 11: Larger batch (120 items) & data integrity\n";
}

Graph buildStarterCityGraph() {
    Graph city(6);
    assert(city.addRoad(0, 1, 4, 3));
    assert(city.addRoad(0, 2, 5, 4));
    assert(city.addRoad(1, 2, 3, 2));
    assert(city.addRoad(1, 3, 4, 3));
    assert(city.addRoad(2, 4, 4, 3));
    assert(city.addRoad(3, 4, 2, 2));
    assert(city.addRoad(3, 5, 5, 4));
    return city;
}

void testGreedyEmptyList() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 60, 90, 0};
    const std::vector<DeliveryRequest> requests;

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(!rec.hasRecommendation);
    assert(rec.recommendedRequestId == -1);
    assert(rec.inspectedCount == 0);
    assert(rec.feasibleCount == 0);
    assert(!rec.reason.empty());
    std::cout << "[PASS] Greedy Test 1: Empty delivery list\n";
}

void testGreedySingleFeasibleDelivery() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 60, 90, 0};
    // Path 0 -> 1 -> 3: travelTime = 8, energy = 6, serviceTime = 2 => totalTime = 10.
    const std::vector<DeliveryRequest> requests = {makeReq(1, 3, 40, 15, 2, 6)};

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 1);
    assert(rec.feasibleCount == 1);
    assert(rec.estimatedTravelTime == 8);
    assert(rec.estimatedTotalTime == 10);
    assert(rec.estimatedEnergy == 6);
    assert(rec.route.reachable);
    assert((rec.route.path == std::vector<int>{0, 1, 3}));
    assert(rec.priorityScore > 0.0);
    std::cout << "[PASS] Greedy Test 2: Single feasible delivery\n";
}

void testGreedyMultipleFeasibleHighestPriority() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 60, 90, 0};
    // Req 1 -> node 1 (travel=4, service=1, total=5, energy=3, reward=45, deadline=10)
    // Req 2 -> node 5 (travel=13, service=3, total=16, energy=10, reward=50, deadline=30)
    // Req 1 has much higher reward-per-cost and urgency, so Greedy selects Req 1.
    const std::vector<DeliveryRequest> requests = {
        makeReq(2, 5, 50, 30, 3, 10),
        makeReq(1, 1, 45, 10, 1, 3),
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 1);
    assert(rec.feasibleCount == 2);
    assert((rec.route.path == std::vector<int>{0, 1}));
    std::cout << "[PASS] Greedy Test 3: Multiple feasible deliveries (highest priority)\n";
}

void testGreedyUnreachableDestinationIgnored() {
    Graph city(4);
    assert(city.addRoad(0, 1, 4, 2));
    assert(city.addRoad(2, 3, 2, 1)); // Disconnected component

    const CourierState courier{0, 0, 60, 90, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(10, 3, 200, 50, 1, 1), // Unreachable, huge reward
        makeReq(20, 1, 25, 20, 2, 2),  // Reachable
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 20);
    assert(rec.feasibleCount == 1);
    std::cout << "[PASS] Greedy Test 4: Unreachable destination ignored\n";
}

void testGreedyDeadlineMissedRejected() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 5, 55, 90, 0}; // currentTime = 5
    // Req 1 -> node 3: travel=8, service=3 => completionTime = 5 + 11 = 16 > deadline 15 (infeasible)
    // Req 2 -> node 1: travel=4, service=2 => completionTime = 5 + 6 = 11 <= deadline 12 (feasible)
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 3, 120, 15, 3, 6),
        makeReq(2, 1, 30, 12, 2, 3),
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 2);
    assert(rec.feasibleCount == 1);
    std::cout << "[PASS] Greedy Test 5: Delivery missing deadline rejected\n";
}

void testGreedyNoFeasibleDeliveries() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 20, 5, 2, 0}; // Too little time and battery
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 40, 30, 2, 3),
        makeReq(2, 3, 60, 40, 2, 6),
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(!rec.hasRecommendation);
    assert(rec.recommendedRequestId == -1);
    assert(rec.feasibleCount == 0);
    assert(!rec.route.reachable);
    std::cout << "[PASS] Greedy Test 6: No feasible deliveries\n";
}

void testGreedyEqualScoresDeterministicTieBreak() {
    Graph city(3);
    assert(city.addRoad(0, 1, 4, 2));
    assert(city.addRoad(0, 2, 4, 2));

    const CourierState courier{0, 0, 50, 50, 0};
    // Both destinations have identical travelTime=4, energy=2, service=2, reward=40, deadline=20.
    // Deterministic tie-breaker must pick lower ID (5 over 12), regardless of input order.
    const std::vector<DeliveryRequest> requests = {
        makeReq(12, 2, 40, 20, 2, 2),
        makeReq(5, 1, 40, 20, 2, 2),
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 5);
    assert(rec.feasibleCount == 2);
    std::cout << "[PASS] Greedy Test 7: Equal scores deterministic tie-breaking\n";
}

void testGreedyIgnoresNonPendingDeliveries() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 60, 90, 0};

    DeliveryRequest completed = makeReq(1, 1, 500, 30, 1, 1);
    completed.status = DeliveryStatus::Completed;

    DeliveryRequest accepted = makeReq(2, 1, 400, 30, 1, 1);
    accepted.status = DeliveryStatus::Accepted;

    DeliveryRequest expired = makeReq(3, 1, 300, 30, 1, 1);
    expired.status = DeliveryStatus::Expired;

    DeliveryRequest pending = makeReq(4, 2, 25, 25, 2, 4);

    const std::vector<DeliveryRequest> requests = {completed, accepted, expired, pending};
    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 4);
    assert(rec.feasibleCount == 1);
    std::cout << "[PASS] Greedy Test 8: Non-pending deliveries ignored\n";
}

void testGreedyBatteryAndCourierStateConstraints() {
    const Graph city = buildStarterCityGraph();
    // Battery = 4: node 3 requires 6 energy (rejected), node 1 requires 3 energy (feasible).
    const CourierState lowBatteryCourier{0, 0, 60, 4, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 3, 150, 30, 2, 6),
        makeReq(2, 1, 35, 30, 2, 3),
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, lowBatteryCourier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 2);
    assert(rec.feasibleCount == 1);

    // Invalid courier vertex must fail safely.
    const CourierState invalidCourier{99, 0, 60, 90, 0};
    const GreedyRecommendation invalidRec = recommendNextDelivery(city, invalidCourier, requests);
    assert(!invalidRec.hasRecommendation);
    assert(invalidRec.feasibleCount == 0);
    std::cout << "[PASS] Greedy Test 9: Battery and courier state constraints\n";
}

void testGreedyRespectsBlockedRoads() {
    Graph city = buildStarterCityGraph();
    assert(city.blockRoad(0, 1)); // Forces detour 0 -> 2 -> 1 (time 8, energy 6)
    const CourierState courier{0, 0, 60, 5, 0}; // Battery 5: detour to node 1 (energy 6) now infeasible!
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 80, 20, 1, 3), // Would need 6 energy via detour
        makeReq(2, 2, 30, 20, 1, 4), // Direct 0 -> 2 needs 4 energy (feasible)
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 2);
    assert((rec.route.path == std::vector<int>{0, 2}));
    std::cout << "[PASS] Greedy Test 10: Blocked road detour & energy check\n";
}

void testGreedyExactBoundaryFeasibility() {
    const Graph city = buildStarterCityGraph();
    // 0 -> 1 -> 3: travelTime = 8, energy = 6. With serviceTime = 2 => totalTime = 10.
    // Exact boundary: currentTime (5) + totalTime (10) == deadline (15),
    //                 totalTime (10) == remainingTime (10),
    //                 totalEnergy (6) == remainingBattery (6).
    const CourierState courier{0, 5, 10, 6, 0};
    const std::vector<DeliveryRequest> requests = {makeReq(1, 3, 50, 15, 2, 6)};

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 1);
    assert(rec.feasibleCount == 1);
    assert(rec.estimatedTotalTime == 10);
    assert(rec.estimatedEnergy == 6);
    std::cout << "[PASS] Greedy Test 11: Exact deadline, time, and battery boundaries\n";
}

void testGreedyInvalidDestinationRequestsIgnored() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 60, 90, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, -1, 200, 30, 1, 1), // Negative destination index
        makeReq(2, 99, 200, 30, 1, 1), // Out-of-range destination index
        makeReq(3, 1, 30, 20, 2, 3),   // Valid feasible request
    };

    const GreedyRecommendation rec = recommendNextDelivery(city, courier, requests);
    assert(rec.hasRecommendation);
    assert(rec.recommendedRequestId == 3);
    assert(rec.inspectedCount == 3);
    assert(rec.feasibleCount == 1);
    std::cout << "[PASS] Greedy Test 12: Invalid destination indices ignored\n";
}

void testDpEmptyDeliveryList() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 30, 30, 0};
    const std::vector<DeliveryRequest> requests;

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 0);
    assert(res.selectedRequestIds.empty());
    assert(res.eligibleCount == 0);
    std::cout << "[PASS] DP Test 1: Empty delivery list\n";
}

void testDpSingleDelivery() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 10, 10, 0};
    // Node 1: travelTime=4, service=2 => timeCost=6, energy=3. Fits in (10, 10).
    const std::vector<DeliveryRequest> requests = {makeReq(1, 1, 40, 20, 2, 3)};

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 40);
    assert((res.selectedRequestIds == std::vector<int>{1}));
    assert(res.totalEstimatedTime == 6);
    assert(res.totalEstimatedEnergy == 3);
    assert(res.statesEvaluated > 0);
    std::cout << "[PASS] DP Test 2: Single delivery\n";
}

void testDpCompetingRewardsAndCosts() {
    const Graph city = buildStarterCityGraph();
    // Node 1: travelTime=4; with service=2 => timeCost=6
    // Node 2: travelTime=5; with service=1 => timeCost=6
    // Node 3: travelTime=8; with service=2 => timeCost=10
    const CourierState courier{0, 0, 12, 20, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 35, 30, 2, 4),  // timeCost=6, energy=4, reward=35
        makeReq(2, 2, 40, 30, 1, 4),  // timeCost=6, energy=4, reward=40
        makeReq(3, 3, 65, 30, 2, 8),  // timeCost=10, energy=8, reward=65
    };

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    // {1, 2} gives 35 + 40 = 75 (time 12, energy 8) > {3} (65).
    assert(res.maximumReward == 75);
    assert((res.selectedRequestIds == std::vector<int>{1, 2}));
    assert(res.totalEstimatedTime == 12);
    assert(res.totalEstimatedEnergy == 8);
    std::cout << "[PASS] DP Test 3: Multiple competing deliveries\n";
}

void testDpTimeConstraintBinding() {
    const Graph city = buildStarterCityGraph();
    // Battery is ample (100), but time is tight (10).
    const CourierState courier{0, 0, 10, 100, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 30, 30, 1, 2), // timeCost=4+1=5, reward=30
        makeReq(2, 2, 35, 30, 0, 2), // timeCost=5+0=5, reward=35
        makeReq(3, 3, 50, 30, 2, 2), // timeCost=8+2=10, reward=50
    };

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 65); // {1, 2} fits in time=10
    assert((res.selectedRequestIds == std::vector<int>{1, 2}));
    assert(res.totalEstimatedTime == 10);
    std::cout << "[PASS] DP Test 4: Time constraint binding\n";
}

void testDpBatteryConstraintBinding() {
    const Graph city = buildStarterCityGraph();
    // Time is ample (100), but battery is tight (10).
    const CourierState courier{0, 0, 100, 10, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 45, 30, 1, 6), // energy=6, reward=45
        makeReq(2, 2, 40, 30, 1, 5), // energy=5, reward=40
        makeReq(3, 3, 35, 30, 1, 5), // energy=5, reward=35
    };

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 75); // {2, 3} fits in energy=10
    assert((res.selectedRequestIds == std::vector<int>{2, 3}));
    assert(res.totalEstimatedEnergy == 10);
    std::cout << "[PASS] DP Test 5: Battery constraint binding\n";
}

void testDpBothConstraintsSimultaneously() {
    const Graph city = buildStarterCityGraph();
    // Req 1: time=6, energy=2, reward=50 (high reward, low energy, high time)
    // Req 2: time=2, energy=6, reward=50 (high reward, high energy, low time)
    // Req 3: time=4, energy=4, reward=45 (balanced)
    // Req 4: time=4, energy=4, reward=45 (balanced)
    // With T=8, B=8: {1, 2} uses (8, 8) -> reward 100; {3, 4} uses (8, 8) -> reward 90.
    // Now make Req 1 use energy=7 and Req 2 use time=7 so they can't pair:
    Graph simple(2);
    assert(simple.addRoad(0, 1, 0, 0));
    const CourierState courier{0, 0, 8, 8, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 55, 30, 2, 7), // time=2, energy=7
        makeReq(2, 1, 55, 30, 7, 2), // time=7, energy=2
        makeReq(3, 1, 35, 30, 4, 4), // time=4, energy=4
        makeReq(4, 1, 35, 30, 4, 4), // time=4, energy=4
    };

    const DpSubsetResult res = selectCandidateSubset(simple, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 70); // {3, 4} is the only pair fitting both T=8 and B=8
    assert((res.selectedRequestIds == std::vector<int>{3, 4}));
    assert(res.totalEstimatedTime <= 8 && res.totalEstimatedEnergy <= 8);
    std::cout << "[PASS] DP Test 6: Both time and battery constraints simultaneously\n";
}

void testDpZeroCostDelivery() {
    Graph simple(2);
    assert(simple.addRoad(0, 1, 0, 0));
    const CourierState courier{0, 0, 0, 0, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 25, 10, 0, 0), // Zero-cost, positive reward -> selected
        makeReq(2, 1, 0, 10, 0, 0),  // Zero-cost, zero reward -> excluded by tie policy
        makeReq(3, 1, 50, 10, 1, 0), // Non-zero time -> exceeds T=0
    };

    const DpSubsetResult res = selectCandidateSubset(simple, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 25);
    assert((res.selectedRequestIds == std::vector<int>{1}));
    std::cout << "[PASS] DP Test 7: Zero-cost delivery & zero-reward tie policy\n";
}

void testDpExceedsResourcesIgnored() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 5, 5, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 3, 200, 50, 2, 3), // timeCost=8+2=10 > T=5
        makeReq(2, 1, 200, 50, 1, 9), // energy=9 > B=5
    };

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    assert(res.maximumReward == 0);
    assert(res.selectedRequestIds.empty());
    assert(res.eligibleCount == 0);
    std::cout << "[PASS] DP Test 8: Individually infeasible deliveries skipped\n";
}

void testDpNonPendingIgnored() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};

    DeliveryRequest done = makeReq(1, 1, 500, 30, 1, 1);
    done.status = DeliveryStatus::Completed;
    DeliveryRequest active = makeReq(2, 1, 400, 30, 1, 1);
    active.status = DeliveryStatus::Accepted;
    DeliveryRequest pend = makeReq(3, 1, 30, 30, 1, 2);

    const DpSubsetResult res = selectCandidateSubset(city, courier, {done, active, pend});
    assert(res.validInput);
    assert(res.maximumReward == 30);
    assert((res.selectedRequestIds == std::vector<int>{3}));
    std::cout << "[PASS] DP Test 9: Non-pending deliveries ignored\n";
}

void testDpDuplicateIdsAndInvalidInputs() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};

    // Duplicate IDs must be rejected safely.
    const std::vector<DeliveryRequest> dupes = {
        makeReq(5, 1, 20, 20, 1, 2),
        makeReq(5, 2, 30, 20, 1, 2),
    };
    const DpSubsetResult dupeRes = selectCandidateSubset(city, courier, dupes);
    assert(!dupeRes.validInput);
    assert(dupeRes.selectedRequestIds.empty());

    // Negative estimatedEnergy must be rejected safely.
    const std::vector<DeliveryRequest> negEnergy = {makeReq(1, 1, 20, 20, 1, -3)};
    const DpSubsetResult negRes = selectCandidateSubset(city, courier, negEnergy);
    assert(!negRes.validInput);
    std::cout << "[PASS] DP Test 10: Duplicate IDs and negative costs rejected\n";
}

void testDpDeterministicTieBreaking() {
    Graph simple(2);
    assert(simple.addRoad(0, 1, 2, 0));
    const CourierState courier{0, 0, 6, 6, 0};
    // Both {1} and {2} achieve reward 40. Sorting by ID ascending makes selection deterministic.
    const std::vector<DeliveryRequest> orderA = {
        makeReq(1, 1, 40, 20, 2, 3), // timeCost=4, energy=3
        makeReq(2, 1, 40, 20, 2, 3), // timeCost=4, energy=3
    };
    const std::vector<DeliveryRequest> orderB = {orderA[1], orderA[0]};

    const DpSubsetResult resA = selectCandidateSubset(simple, courier, orderA);
    const DpSubsetResult resB = selectCandidateSubset(simple, courier, orderB);
    assert(resA.validInput && resB.validInput);
    assert(resA.maximumReward == 40 && resB.maximumReward == 40);
    assert(resA.selectedRequestIds == resB.selectedRequestIds);
    std::cout << "[PASS] DP Test 11: Deterministic tie-breaking\n";
}

void testDpBeatsGreedySuboptimalChoice() {
    Graph simple(2);
    assert(simple.addRoad(0, 1, 0, 0));
    const CourierState courier{0, 0, 10, 10, 0};

    // Req 1: time=6, energy=6, reward=60 -> highest Greedy ratio (60 / (6 + 3) = 6.67 * urgency)
    // Req 2: time=5, energy=5, reward=45 -> ratio (45 / (5 + 2.5) = 6.00 * urgency)
    // Req 3: time=5, energy=5, reward=45 -> ratio (45 / (5 + 2.5) = 6.00 * urgency)
    // Greedy picks Req 1 (reward 60), leaving only (4, 4) which cannot fit Req 2 or Req 3.
    // DP picks {2, 3} for total reward 90 > 60.
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 60, 20, 6, 6),
        makeReq(2, 1, 45, 25, 5, 5),
        makeReq(3, 1, 45, 25, 5, 5),
    };

    const GreedyRecommendation greedyRec = recommendNextDelivery(simple, courier, requests);
    assert(greedyRec.hasRecommendation);
    assert(greedyRec.recommendedRequestId == 1);

    const DpSubsetResult dpRes = selectCandidateSubset(simple, courier, requests);
    assert(dpRes.validInput);
    assert(dpRes.maximumReward == 90);
    assert((dpRes.selectedRequestIds == std::vector<int>{2, 3}));
    std::cout << "[PASS] DP Test 12: DP (90) beats Greedy single-choice trap (60)\n";
}

void testDpStateLimitRejection() {
    const Graph city = buildStarterCityGraph();
    const std::vector<DeliveryRequest> requests = {makeReq(1, 1, 50, 30, 1, 2)};

    // (5001 * 5001) = 25,010,001 > 5,000,000 state limit -> must reject before allocation.
    const CourierState largeBudget{0, 0, 5000, 5000, 0};
    const DpSubsetResult res1 = selectCandidateSubset(city, largeBudget, requests);
    assert(!res1.validInput);
    assert(res1.selectedRequestIds.empty());

    // Extreme INT_MAX capacities must also be rejected without dimension multiplication overflow.
    const int intMax = std::numeric_limits<int>::max();
    const CourierState hugeBudget{0, 0, intMax, intMax, 0};
    const DpSubsetResult res2 = selectCandidateSubset(city, hugeBudget, requests);
    assert(!res2.validInput);
    assert(res2.selectedRequestIds.empty());
    std::cout << "[PASS] DP Test 13: State-limit and huge-capacity rejection\n";
}

void testDpUnreachableDestinationIgnored() {
    Graph city(4);
    assert(city.addRoad(0, 1, 3, 2));
    assert(city.addRoad(2, 3, 2, 1)); // Disconnected component

    const CourierState courier{0, 0, 20, 20, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 3, 500, 50, 1, 1), // Unreachable, huge reward
        makeReq(2, 1, 35, 20, 2, 4),  // Reachable: timeCost = 3 + 2 = 5, energy = 4
    };

    const DpSubsetResult res = selectCandidateSubset(city, courier, requests);
    assert(res.validInput);
    assert(res.eligibleCount == 1);
    assert(res.maximumReward == 35);
    assert((res.selectedRequestIds == std::vector<int>{2}));
    std::cout << "[PASS] DP Test 14: Unreachable destination ignored\n";
}

void testDpBruteForceCrossCheck() {
    const Graph city = buildStarterCityGraph();
    // Travel times from node 0: node 1 -> 4, node 2 -> 5, node 3 -> 8, node 4 -> 9, node 5 -> 13.
    const int T = 18;
    const int B = 15;
    const CourierState courier{0, 0, T, B, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 35, 40, 2, 5), // timeCost = 4 + 2 = 6
        makeReq(2, 2, 42, 40, 1, 4), // timeCost = 5 + 1 = 6
        makeReq(3, 3, 55, 40, 1, 6), // timeCost = 8 + 1 = 9
        makeReq(4, 4, 48, 40, 0, 5), // timeCost = 9 + 0 = 9
        makeReq(5, 5, 70, 40, 1, 8), // timeCost = 13 + 1 = 14
    };

    const DijkstraResult dijkstra = runDijkstra(city, 0);
    const std::size_t n = requests.size();
    long long bruteBestReward = 0;

    // Independent 2^n bitmask enumeration (no DP recurrence reused).
    for (std::size_t mask = 0; mask < (static_cast<std::size_t>(1) << n); ++mask) {
        long long totalReward = 0;
        int totalTime = 0;
        int totalEnergy = 0;
        for (std::size_t i = 0; i < n; ++i) {
            if (mask & (static_cast<std::size_t>(1) << i)) {
                totalReward += requests[i].reward;
                totalTime += dijkstra.dist[requests[i].destinationNode] + requests[i].serviceTime;
                totalEnergy += requests[i].estimatedEnergy;
            }
        }
        if (totalTime <= T && totalEnergy <= B && totalReward > bruteBestReward) {
            bruteBestReward = totalReward;
        }
    }

    const DpSubsetResult dpRes = selectCandidateSubset(city, courier, requests);
    assert(dpRes.validInput);
    assert(dpRes.maximumReward == bruteBestReward);
    assert(dpRes.totalEstimatedTime <= T);
    assert(dpRes.totalEstimatedEnergy <= B);

    long long reconstructedReward = 0;
    for (int id : dpRes.selectedRequestIds) {
        for (const DeliveryRequest& r : requests) {
            if (r.id == id) {
                reconstructedReward += r.reward;
            }
        }
    }
    assert(reconstructedReward == dpRes.maximumReward);
    std::cout << "[PASS] DP Test 15: Independent brute-force cross-check\n";
}

void testDpOverflowRegression() {
    Graph simple(2);
    assert(simple.addRoad(0, 1, 3, 1));
    const int intMax = std::numeric_limits<int>::max();
    const CourierState courier{0, 0, 10, 10, 0};

    // Huge serviceTime near INT_MAX must be skipped without signed overflow UB,
    // while two INT_MAX rewards must sum cleanly in long long (> INT_MAX).
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 50, 30, intMax, 1),     // travelTime (3) + INT_MAX would overflow int
        makeReq(2, 1, intMax, 30, 1, 2),      // timeCost = 4, energy = 2
        makeReq(3, 1, intMax, 30, 1, 2),      // timeCost = 4, energy = 2
    };

    const DpSubsetResult res = selectCandidateSubset(simple, courier, requests);
    assert(res.validInput);
    assert(res.eligibleCount == 2);
    assert(res.maximumReward == 2LL * static_cast<long long>(intMax));
    assert((res.selectedRequestIds == std::vector<int>{2, 3}));
    std::cout << "[PASS] DP Test 16: Overflow regression (serviceTime & long long rewards)\n";
}

void testBtOneValidRequest() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 30, 30, 0};
    // 0 -> 1: travelTime=4, routeEnergy=3. With serviceTime=2, estimatedEnergy=5:
    // totalTimeUsed = 6, totalEnergyUsed = 3 + 5 = 8.
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 40, 15, 2, 5)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(res.feasible);
    assert(res.fullSetFeasible);
    assert((res.bestSequence == std::vector<int>{1}));
    assert(res.bestReward == 40);
    assert(res.totalTimeUsed == 6);
    assert(res.totalEnergyUsed == 8);
    assert(res.recursiveCalls >= 2);
    std::cout << "[PASS] Backtracking Test 1: One valid request\n";
}

void testBtTwoRequestsBothOrdersExplored() {
    Graph city(3);
    assert(city.addRoad(0, 1, 2, 1));
    assert(city.addRoad(0, 2, 10, 2));
    assert(city.addRoad(1, 2, 3, 1));

    const CourierState courier{0, 0, 30, 30, 0};
    // Order 1 -> 2: 0->1 (2) + service(1) + 1->2 (3) + service(1) = 7
    // Order 2 -> 1: 0->2 (10) + service(1) + 2->1 (3) + service(1) = 15
    // Both orders fit in deadlines (20, 20), so both are explored and 1 -> 2 completes full set.
    const std::vector<DeliveryRequest> candidates = {
        makeReq(1, 1, 30, 20, 1, 1),
        makeReq(2, 2, 50, 20, 1, 1),
    };

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput && res.feasible && res.fullSetFeasible);
    assert(res.bestReward == 80);
    assert(res.bestSequence.size() == 2);
    assert(res.recursiveCalls >= 5); // root + 2 first choices + 2 second choices
    std::cout << "[PASS] Backtracking Test 2: Two requests with both orders explored\n";
}

void testBtOnlyOneOrderingFeasible() {
    Graph city(3);
    assert(city.addRoad(0, 1, 4, 1));
    assert(city.addRoad(0, 2, 5, 1));
    assert(city.addRoad(1, 2, 2, 1));

    const CourierState courier{0, 0, 30, 30, 0};
    // Req 1 (node 1) has tight deadline 6; Req 2 (node 2) has deadline 20.
    // 2 -> 1 takes 5+1 + 2+1 = 9 > 6 (fails).
    // 1 -> 2 takes 4+1 = 5 <= 6, then + 2+1 = 8 <= 20 (succeeds).
    const std::vector<DeliveryRequest> candidates = {
        makeReq(1, 1, 40, 6, 1, 1),
        makeReq(2, 2, 50, 20, 1, 1),
    };

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput && res.feasible && res.fullSetFeasible);
    assert((res.bestSequence == std::vector<int>{1, 2}));
    assert(res.bestReward == 90);
    std::cout << "[PASS] Backtracking Test 3: Only one ordering feasible\n";
}

void testBtDeadlineViolation() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 5, 30, 30, 0};
    // 0 -> 1 takes 4, service 2 => completion = 5 + 6 = 11 > deadline 10.
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 50, 10, 2, 2)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(!res.feasible);
    assert(!res.fullSetFeasible);
    assert(res.bestSequence.empty());
    assert(res.bestReward == 0);
    std::cout << "[PASS] Backtracking Test 4: Deadline violation\n";
}

void testBtBatteryViolation() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 30, 4, 0};
    // 0 -> 1 routeEnergy=3, estimatedEnergy=2 => combined=5 > remainingBattery=4.
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 50, 20, 1, 2)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(!res.feasible);
    assert(res.bestSequence.empty());
    std::cout << "[PASS] Backtracking Test 5: Battery violation\n";
}

void testBtDisconnectedDestination() {
    Graph city(4);
    assert(city.addRoad(0, 1, 3, 1));
    assert(city.addRoad(2, 3, 2, 1)); // Disconnected component

    const CourierState courier{0, 0, 30, 30, 0};
    const std::vector<DeliveryRequest> candidates = {
        makeReq(1, 3, 200, 30, 1, 1), // Disconnected
        makeReq(2, 1, 45, 30, 1, 1),  // Reachable
    };

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(res.feasible);
    assert(!res.fullSetFeasible);
    assert((res.bestSequence == std::vector<int>{2}));
    assert(res.bestReward == 45);
    std::cout << "[PASS] Backtracking Test 6: Disconnected destination\n";
}

void testBtEmptyCandidateSet() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 30, 30, 0};
    const std::vector<DeliveryRequest> empty;

    const BacktrackingResult res = searchFeasibleSequence(city, courier, empty);
    assert(res.validInput);
    assert(res.feasible);
    assert(res.fullSetFeasible);
    assert(res.bestSequence.empty());
    assert(res.bestReward == 0);
    std::cout << "[PASS] Backtracking Test 7: Empty candidate set\n";
}

void testBtBestFeasiblePartialSequence() {
    Graph city(4);
    assert(city.addRoad(0, 1, 4, 1));
    assert(city.addRoad(1, 2, 4, 1));
    assert(city.addRoad(2, 3, 4, 1));
    assert(city.addRoad(0, 2, 6, 1));
    assert(city.addRoad(0, 3, 6, 1));

    const CourierState courier{0, 0, 12, 30, 0};
    // Total remaining time is 12: cannot visit all 3 (4+1 + 4+1 + 4+1 = 15),
    // so best feasible partial sequence picks 2 requests (e.g. 1 -> 2, reward 95).
    const std::vector<DeliveryRequest> candidates = {
        makeReq(1, 1, 45, 20, 1, 1),
        makeReq(2, 2, 50, 20, 1, 1),
        makeReq(3, 3, 20, 20, 1, 1),
    };

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(res.feasible);
    assert(!res.fullSetFeasible);
    assert((res.bestSequence == std::vector<int>{1, 2}));
    assert(res.bestReward == 95);
    assert(res.totalTimeUsed <= 12);
    std::cout << "[PASS] Backtracking Test 8: Best feasible partial sequence\n";
}

void testBtExactDeadlineEquality() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 4, 20, 20, 0};
    // 0 -> 1 travelTime=4, serviceTime=2 => completionTime = 4 + 6 = 10 == deadline 10.
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 60, 10, 2, 2)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput && res.feasible && res.fullSetFeasible);
    assert((res.bestSequence == std::vector<int>{1}));
    assert(res.bestReward == 60);
    std::cout << "[PASS] Backtracking Test 9: Exact deadline equality\n";
}

void testBtServiceTimeDeadlineViolation() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};
    // 0 -> 1 travelTime=4 (<= deadline 5), but serviceTime=2 => completion=6 > deadline 5.
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 60, 5, 2, 2)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(!res.feasible);
    assert(res.bestSequence.empty());
    std::cout << "[PASS] Backtracking Test 10: Service-time deadline violation\n";
}

void testBtDuplicateIdsAndInvalidInput() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};

    const std::vector<DeliveryRequest> dupes = {
        makeReq(1, 1, 20, 20, 1, 1),
        makeReq(1, 2, 30, 20, 1, 1),
    };
    assert(!searchFeasibleSequence(city, courier, dupes).validInput);

    DeliveryRequest nonPending = makeReq(2, 1, 20, 20, 1, 1);
    nonPending.status = DeliveryStatus::Completed;
    assert(!searchFeasibleSequence(city, courier, {nonPending}).validInput);

    assert(!searchFeasibleSequence(city, courier, {makeReq(3, -1, 20, 20, 1, 1)}).validInput);
    assert(!searchFeasibleSequence(city, CourierState{99, 0, 20, 20, 0}, {}).validInput);
    std::cout << "[PASS] Backtracking Test 11: Duplicate IDs and invalid input rejected\n";
}

void testBtCandidateCountLimit() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 100, 100, 0};
    std::vector<DeliveryRequest> eleven;
    for (int i = 1; i <= 11; ++i) {
        eleven.push_back(makeReq(i, 1, 10, 100, 1, 1));
    }

    const BacktrackingResult res = searchFeasibleSequence(city, courier, eleven);
    assert(!res.validInput);
    assert(res.bestSequence.empty());
    std::cout << "[PASS] Backtracking Test 12: Candidate-count limit (default 10)\n";
}

void testBtSafeBranchAndBoundPruning() {
    Graph city(4);
    assert(city.addRoad(0, 1, 1, 1));
    assert(city.addRoad(1, 2, 1, 1));
    assert(city.addRoad(0, 3, 5, 1));
    assert(city.addRoad(2, 3, 5, 1));

    const CourierState courier{0, 0, 10, 30, 0};
    // 1 -> 2 is fast (2 + 2 = 4) with reward 190.
    // Req 3 (node 3) takes 5 + 1 = 6 from node 0 (misses deadline 5) and 6 from node 2 (4+6=10, misses deadline 5),
    // causing feasibility pruning; starting at 2 still triggers pruning on 3.
    const std::vector<DeliveryRequest> candidates = {
        makeReq(1, 1, 150, 10, 1, 1),
        makeReq(2, 2, 40, 10, 1, 1),
        makeReq(3, 3, 20, 5, 1, 1),
    };

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput && res.feasible);
    assert(res.bestReward == 190);
    assert((res.bestSequence == std::vector<int>{1, 2}));
    assert(res.prunedBranches > 0);
    std::cout << "[PASS] Backtracking Test 13: Safe branch-and-bound pruning\n";
}

void testBtBruteForceCrossCheck() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 2, 20, 20, 0};
    const std::vector<DeliveryRequest> candidates = {
        makeReq(1, 1, 35, 12, 2, 2),
        makeReq(2, 2, 40, 18, 1, 2),
        makeReq(3, 3, 55, 22, 2, 3),
        makeReq(4, 4, 45, 24, 1, 2),
    };

    // Independent oracle: enumerate all non-empty subsets (1..15) and all permutations.
    long long oracleBestReward = 0;
    const std::size_t n = candidates.size();
    for (std::size_t mask = 1; mask < (static_cast<std::size_t>(1) << n); ++mask) {
        std::vector<std::size_t> indices;
        for (std::size_t i = 0; i < n; ++i) {
            if (mask & (static_cast<std::size_t>(1) << i)) {
                indices.push_back(i);
            }
        }
        std::sort(indices.begin(), indices.end());
        do {
            int curNode = courier.currentNode;
            long long curTime = courier.currentTime;
            int remTime = courier.remainingTime;
            int remBat = courier.remainingBattery;
            long long rew = 0;
            bool ok = true;

            for (std::size_t idx : indices) {
                const DeliveryRequest& r = candidates[idx];
                const RouteResult leg = findShortestRoute(city, curNode, r.destinationNode);
                if (!leg.reachable) {
                    ok = false;
                    break;
                }
                const int stepTime = leg.totalTravelTime + r.serviceTime;
                const long long combEnergy =
                    static_cast<long long>(leg.totalEnergy) + static_cast<long long>(r.estimatedEnergy);
                if (stepTime > remTime || combEnergy > remBat || curTime + stepTime > r.deadline) {
                    ok = false;
                    break;
                }
                curNode = r.destinationNode;
                curTime += stepTime;
                remTime -= stepTime;
                remBat -= static_cast<int>(combEnergy);
                rew += r.reward;
            }
            if (ok && rew > oracleBestReward) {
                oracleBestReward = rew;
            }
        } while (std::next_permutation(indices.begin(), indices.end()));
    }

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(res.bestReward == oracleBestReward);
    std::cout << "[PASS] Backtracking Test 14: Independent brute-force cross-check\n";
}

void testBtCombinedRouteAndEstimatedEnergyExceedsBattery() {
    const Graph city = buildStarterCityGraph();
    // 0 -> 1 has routeEnergy = 3. With estimatedEnergy = 4, combined = 7.
    // Courier has remainingBattery = 6: routeEnergy alone (3 <= 6) would pass,
    // but combined (7 > 6) must be rejected!
    const CourierState courier{0, 0, 30, 6, 0};
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 50, 20, 1, 4)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(!res.feasible);
    assert(res.bestSequence.empty());
    std::cout << "[PASS] Backtracking Test 15: Combined route + estimated energy rule\n";
}

void testBtValidateDpSubsetHelper() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 30, 0};
    const std::vector<DeliveryRequest> allRequests = {
        makeReq(1, 1, 35, 15, 2, 2),
        makeReq(2, 2, 40, 20, 1, 2),
        makeReq(3, 5, 90, 25, 3, 5), // Longer travel
    };

    const DpSubsetResult dpRes = selectCandidateSubset(city, courier, allRequests);
    assert(dpRes.validInput && !dpRes.selectedRequestIds.empty());

    const BacktrackingResult btRes =
        validateDpSubsetSequence(city, courier, allRequests, dpRes);
    assert(btRes.validInput && btRes.feasible);
    for (int id : btRes.bestSequence) {
        assert(std::find(dpRes.selectedRequestIds.begin(), dpRes.selectedRequestIds.end(), id) !=
               dpRes.selectedRequestIds.end());
    }
    std::cout << "[PASS] Backtracking Test 16: DP helper validates DP-selected IDs\n";
}

void testBtValidateDpRejectsMissingId() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 30, 0};
    const std::vector<DeliveryRequest> allRequests = {makeReq(1, 1, 35, 15, 2, 2)};

    DpSubsetResult tamperedDp;
    tamperedDp.validInput = true;
    tamperedDp.selectedRequestIds = {1, 999}; // 999 does not exist in allRequests

    const BacktrackingResult res =
        validateDpSubsetSequence(city, courier, allRequests, tamperedDp);
    assert(!res.validInput);
    assert(res.bestSequence.empty());
    std::cout << "[PASS] Backtracking Test 17: DP helper rejects missing selected ID\n";
}

void testBtEqualRewardDeterministicTieBreak() {
    Graph city(3);
    assert(city.addRoad(0, 1, 2, 1));
    assert(city.addRoad(0, 2, 2, 1));
    assert(city.addRoad(1, 2, 2, 1));

    const CourierState courier{0, 0, 6, 30, 0};
    // Req 5 (node 1, service 4 => time 6, reward 60) vs Req 10 -> Req 20 (time 3 + 3 = 6, reward 60).
    // Req 5 cannot pair with 10 or 20 within remainingTime = 6.
    // Shorter sequence ({5}, length 1) must win over length-2 ({10, 20}) for equal reward 60.
    const std::vector<DeliveryRequest> candidates = {
        makeReq(20, 2, 30, 30, 1, 1),
        makeReq(10, 1, 30, 30, 1, 1),
        makeReq(5, 1, 60, 30, 4, 1),
    };

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput && res.feasible);
    assert(res.bestReward == 60);
    assert((res.bestSequence == std::vector<int>{5}));
    std::cout << "[PASS] Backtracking Test 18: Equal-reward shorter-sequence tie-break\n";
}

void testBtZeroRewardCandidatePolicy() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 30, 30, 0};
    // Zero-reward candidate does not improve over empty sequence (shorter sequence preferred).
    const std::vector<DeliveryRequest> candidates = {makeReq(1, 1, 0, 20, 1, 1)};

    const BacktrackingResult res = searchFeasibleSequence(city, courier, candidates);
    assert(res.validInput);
    assert(!res.feasible);
    assert(res.bestSequence.empty());
    assert(res.bestReward == 0);
    std::cout << "[PASS] Backtracking Test 19: Zero-reward candidate policy\n";
}

void testBtHardCandidateLimitCannotBeBypassed() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 100, 100, 0};
    std::vector<DeliveryRequest> eleven;
    for (int i = 1; i <= 11; ++i) {
        eleven.push_back(makeReq(i, 1, 10, 100, 1, 1));
    }

    // Passing maxCandidates = 25 must still be capped at hard max 10 and rejected.
    const BacktrackingResult res = searchFeasibleSequence(city, courier, eleven, 25);
    assert(!res.validInput);
    assert(res.bestSequence.empty());
    std::cout << "[PASS] Backtracking Test 20: Hard candidate limit (10) cannot be bypassed\n";
}

void testJsonValidAnalyzeAndFullStructure() {
    const std::string req = R"({
        "command": "analyze",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 60, "remainingBattery": 90, "score": 0 },
        "roads": [
            { "from": 0, "to": 1, "travelTime": 4, "energyCost": 3, "open": true },
            { "from": 1, "to": 3, "travelTime": 4, "energyCost": 3, "open": true },
            { "from": 0, "to": 2, "travelTime": 5, "energyCost": 4, "open": true }
        ],
        "deliveries": [
            { "id": 2, "pickupNode": -1, "destinationNode": 2, "reward": 30, "deadline": 25, "serviceTime": 2, "estimatedEnergy": 4, "status": "pending" },
            { "id": 1, "pickupNode": -1, "destinationNode": 3, "reward": 50, "deadline": 15, "serviceTime": 2, "estimatedEnergy": 6, "status": "pending" }
        ]
    })";

    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);

    assert(out.at("command") == "analyze");
    assert(out.at("sortedDeliveries").size() == 2);
    assert(out.at("sortedDeliveries")[0].at("id") == 1);
    assert(out.at("mergeSort").at("batchSize") == 2);
    assert(out.at("greedyRecommendation").at("hasRecommendation") == true);
    assert(out.at("greedyRecommendation").at("requestId") == 1);
    assert(out.at("dynamicProgramming").at("validInput") == true);
    assert(out.at("dynamicProgramming").at("maximumReward") == 80);
    assert(out.at("backtracking").at("validInput") == true);
    assert(out.at("backtracking").at("feasible") == true);
    assert(out.at("backtracking").at("bestReward") == 80);
    assert(out.at("route").at("reachable") == true);
    assert((out.at("route").at("nodes").get<std::vector<int>>() == std::vector<int>{0, 1, 3}));
    std::cout << "[PASS] JsonAdapter Test 1: Valid analyze request & full serialization\n";
}

void testJsonMissingRequiredFields() {
    assert(!processJsonCommand(R"({"command":"analyze"})").ok);
    assert(!processJsonCommand(R"({"gameState":{"currentNode":0,"currentTime":0,"remainingTime":10,"remainingBattery":10},"roads":[],"deliveries":[]})").ok);
    assert(!processJsonCommand(R"({"command":"analyze","gameState":{"currentNode":0,"currentTime":0,"remainingTime":10},"roads":[],"deliveries":[]})").ok);
    assert(!processJsonCommand(R"({"command":"analyze","gameState":{"currentNode":0,"currentTime":0,"remainingTime":10,"remainingBattery":10},"roads":[]})").ok);
    std::cout << "[PASS] JsonAdapter Test 2: Missing required fields rejected\n";
}

void testJsonMalformedAndEmpty() {
    assert(!processJsonCommand("").ok);
    assert(!processJsonCommand("   \n\t ").ok);
    assert(!processJsonCommand("{not valid json").ok);
    assert(!processJsonCommand("[1, 2, 3]").ok);
    std::cout << "[PASS] JsonAdapter Test 3: Malformed and empty JSON rejected\n";
}

void testJsonUnknownCommand() {
    const std::string req = R"({
        "command": "solve_everything",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 10, "remainingBattery": 10 },
        "roads": [],
        "deliveries": []
    })";
    assert(!processJsonCommand(req).ok);
    std::cout << "[PASS] JsonAdapter Test 4: Unknown command rejected\n";
}

void testJsonInvalidNodeReferences() {
    const std::string outOfRange = R"({
        "command": "analyze",
        "nodeCount": 3,
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 10, "remainingBattery": 10 },
        "roads": [{ "from": 0, "to": 1, "travelTime": 2, "energyCost": 1, "open": true }],
        "deliveries": [{ "id": 1, "destinationNode": 5, "reward": 20, "deadline": 15, "serviceTime": 1, "estimatedEnergy": 1, "status": "pending" }]
    })";
    assert(!processJsonCommand(outOfRange).ok);

    const std::string negNode = R"({
        "command": "analyze",
        "gameState": { "currentNode": -1, "currentTime": 0, "remainingTime": 10, "remainingBattery": 10 },
        "roads": [],
        "deliveries": []
    })";
    assert(!processJsonCommand(negNode).ok);
    std::cout << "[PASS] JsonAdapter Test 5: Invalid node references rejected\n";
}

void testJsonDuplicateDeliveryIds() {
    const std::string req = R"({
        "command": "analyze",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 20, "remainingBattery": 20 },
        "roads": [{ "from": 0, "to": 1, "travelTime": 2, "energyCost": 1, "open": true }],
        "deliveries": [
            { "id": 7, "destinationNode": 1, "reward": 20, "deadline": 15, "serviceTime": 1, "estimatedEnergy": 1, "status": "pending" },
            { "id": 7, "destinationNode": 1, "reward": 30, "deadline": 20, "serviceTime": 1, "estimatedEnergy": 1, "status": "pending" }
        ]
    })";
    assert(!processJsonCommand(req).ok);
    std::cout << "[PASS] JsonAdapter Test 6: Duplicate delivery IDs rejected\n";
}

void testJsonUnknownDeliveryStatus() {
    const std::string req = R"({
        "command": "analyze",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 20, "remainingBattery": 20 },
        "roads": [{ "from": 0, "to": 1, "travelTime": 2, "energyCost": 1, "open": true }],
        "deliveries": [
            { "id": 1, "destinationNode": 1, "reward": 20, "deadline": 15, "serviceTime": 1, "estimatedEnergy": 1, "status": "teleported" }
        ]
    })";
    assert(!processJsonCommand(req).ok);
    std::cout << "[PASS] JsonAdapter Test 7: Unknown delivery status rejected\n";
}

void testJsonBlockedRoadsAndDetour() {
    const std::string req = R"({
        "command": "analyze",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 30, "remainingBattery": 30 },
        "roads": [
            { "from": 0, "to": 2, "travelTime": 2, "energyCost": 1, "open": false },
            { "from": 0, "to": 1, "travelTime": 3, "energyCost": 2, "open": true },
            { "from": 1, "to": 2, "travelTime": 3, "energyCost": 2, "open": true }
        ],
        "deliveries": [
            { "id": 1, "destinationNode": 2, "reward": 40, "deadline": 20, "serviceTime": 1, "estimatedEnergy": 2, "status": "pending" }
        ]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("route").at("reachable") == true);
    assert(out.at("route").at("travelTime") == 6);
    assert((out.at("route").at("nodes").get<std::vector<int>>() == std::vector<int>{0, 1, 2}));
    std::cout << "[PASS] JsonAdapter Test 8: Blocked road triggers detour route\n";
}

void testJsonEmptyDeliveries() {
    const std::string req = R"({
        "command": "analyze",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 30, "remainingBattery": 30 },
        "roads": [{ "from": 0, "to": 1, "travelTime": 3, "energyCost": 2, "open": true }],
        "deliveries": []
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("sortedDeliveries").empty());
    assert(out.at("mergeSort").at("batchSize") == 0);
    assert(out.at("greedyRecommendation").at("hasRecommendation") == false);
    assert(out.at("dynamicProgramming").at("maximumReward") == 0);
    assert(out.at("backtracking").at("feasible") == true);
    assert(out.at("route").at("reachable") == false);
    std::cout << "[PASS] JsonAdapter Test 9: Empty deliveries array handled cleanly\n";
}

void testJsonUnreachableAndTypeValidation() {
    const std::string unreachableReq = R"({
        "command": "analyze",
        "nodeCount": 4,
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 30, "remainingBattery": 30 },
        "roads": [
            { "from": 0, "to": 1, "travelTime": 3, "energyCost": 2, "open": true },
            { "from": 2, "to": 3, "travelTime": 2, "energyCost": 1, "open": true }
        ],
        "deliveries": [
            { "id": 1, "destinationNode": 3, "reward": 50, "deadline": 20, "serviceTime": 1, "estimatedEnergy": 1, "status": "pending" }
        ]
    })";
    const JsonCommandResult res = processJsonCommand(unreachableReq);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("greedyRecommendation").at("hasRecommendation") == false);
    assert(out.at("route").at("reachable") == false);

    const std::string floatReward = R"({
        "command": "analyze",
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 20, "remainingBattery": 20 },
        "roads": [{ "from": 0, "to": 1, "travelTime": 2, "energyCost": 1, "open": true }],
        "deliveries": [
            { "id": 1, "destinationNode": 1, "reward": 20.5, "deadline": 15, "serviceTime": 1, "estimatedEnergy": 1, "status": "pending" }
        ]
    })";
    assert(!processJsonCommand(floatReward).ok);
    std::cout << "[PASS] JsonAdapter Test 10: Unreachable target & strict integer type checks\n";
}

void testJsonRouteNormalReachable() {
    const std::string req = R"({
        "command": "route",
        "nodeCount": 4,
        "sourceNode": 0,
        "destinationNode": 3,
        "roads": [
            { "from": 0, "to": 1, "travelTime": 4, "energyCost": 3, "open": true },
            { "from": 1, "to": 3, "travelTime": 5, "energyCost": 4, "open": true },
            { "from": 0, "to": 3, "travelTime": 15, "energyCost": 2, "open": true }
        ]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("command") == "route");
    assert(out.at("reachable") == true);
    assert(out.at("travelTime") == 9);
    assert(out.at("energyCost") == 7);
    assert((out.at("nodes").get<std::vector<int>>() == std::vector<int>{0, 1, 3}));
    std::cout << "[PASS] JsonRoute Test 1: Normal reachable route\n";
}

void testJsonRouteBlockedRoadDetour() {
    const std::string req = R"({
        "command": "route",
        "nodeCount": 4,
        "sourceNode": 0,
        "destinationNode": 3,
        "roads": [
            { "from": 0, "to": 3, "travelTime": 2, "energyCost": 1, "open": false },
            { "from": 0, "to": 1, "travelTime": 3, "energyCost": 2, "open": true },
            { "from": 1, "to": 3, "travelTime": 4, "energyCost": 3, "open": true }
        ]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("reachable") == true);
    assert(out.at("travelTime") == 7);
    assert(out.at("energyCost") == 5);
    assert((out.at("nodes").get<std::vector<int>>() == std::vector<int>{0, 1, 3}));
    std::cout << "[PASS] JsonRoute Test 2: Blocked-road detour\n";
}

void testJsonRouteUnreachableDestination() {
    const std::string req = R"({
        "command": "route",
        "nodeCount": 4,
        "sourceNode": 0,
        "destinationNode": 3,
        "roads": [
            { "from": 0, "to": 1, "travelTime": 3, "energyCost": 2, "open": true },
            { "from": 2, "to": 3, "travelTime": 2, "energyCost": 1, "open": true }
        ]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("command") == "route");
    assert(out.at("reachable") == false);
    assert(out.at("travelTime") == 0);
    assert(out.at("energyCost") == 0);
    assert(out.at("nodes").empty());
    std::cout << "[PASS] JsonRoute Test 3: Unreachable destination\n";
}

void testJsonRouteSourceEqualsDestination() {
    const std::string req = R"({
        "command": "route",
        "nodeCount": 3,
        "sourceNode": 2,
        "destinationNode": 2,
        "roads": [{ "from": 0, "to": 1, "travelTime": 3, "energyCost": 2, "open": true }]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("reachable") == true);
    assert(out.at("travelTime") == 0);
    assert(out.at("energyCost") == 0);
    assert((out.at("nodes").get<std::vector<int>>() == std::vector<int>{2}));
    std::cout << "[PASS] JsonRoute Test 4: Source equals destination\n";
}

void testJsonRouteIsolatedNodeWithNodeCount() {
    const std::string req = R"({
        "command": "route",
        "nodeCount": 6,
        "sourceNode": 0,
        "destinationNode": 5,
        "roads": [{ "from": 0, "to": 1, "travelTime": 4, "energyCost": 2, "open": true }]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("reachable") == false);
    assert(out.at("nodes").empty());
    std::cout << "[PASS] JsonRoute Test 5: Isolated node with explicit nodeCount\n";
}

void testJsonRouteInvalidSourceIndex() {
    assert(!processJsonCommand(R"({"command":"route","nodeCount":3,"sourceNode":-1,"destinationNode":1,"roads":[]})").ok);
    assert(!processJsonCommand(R"({"command":"route","nodeCount":3,"sourceNode":3,"destinationNode":1,"roads":[]})").ok);
    std::cout << "[PASS] JsonRoute Test 6: Invalid source index rejected\n";
}

void testJsonRouteInvalidDestinationIndex() {
    assert(!processJsonCommand(R"({"command":"route","nodeCount":3,"sourceNode":0,"destinationNode":-1,"roads":[]})").ok);
    assert(!processJsonCommand(R"({"command":"route","nodeCount":3,"sourceNode":0,"destinationNode":5,"roads":[]})").ok);
    std::cout << "[PASS] JsonRoute Test 7: Invalid destination index rejected\n";
}

void testJsonRouteMalformedJson() {
    assert(!processJsonCommand(R"({"command":"route","sourceNode":0,"roads":[]})").ok);
    assert(!processJsonCommand(R"({"command":"route","sourceNode":"0","destinationNode":1,"roads":[]})").ok);
    assert(!processJsonCommand(R"({"command":"route", bad json)").ok);
    std::cout << "[PASS] JsonRoute Test 8: Malformed route JSON rejected\n";
}

void testJsonRouteInvalidRoadData() {
    // Self-loop
    assert(!processJsonCommand(R"({"command":"route","sourceNode":0,"destinationNode":1,"roads":[{"from":0,"to":0,"travelTime":1,"energyCost":1,"open":true}]})").ok);
    // Duplicate road
    assert(!processJsonCommand(R"({"command":"route","sourceNode":0,"destinationNode":1,"roads":[{"from":0,"to":1,"travelTime":1,"energyCost":1,"open":true},{"from":1,"to":0,"travelTime":2,"energyCost":1,"open":true}]})").ok);
    // Negative weight
    assert(!processJsonCommand(R"({"command":"route","sourceNode":0,"destinationNode":1,"roads":[{"from":0,"to":1,"travelTime":-2,"energyCost":1,"open":true}]})").ok);
    // Non-boolean open
    assert(!processJsonCommand(R"({"command":"route","sourceNode":0,"destinationNode":1,"roads":[{"from":0,"to":1,"travelTime":2,"energyCost":1,"open":"yes"}]})").ok);
    std::cout << "[PASS] JsonRoute Test 9: Invalid road data rejected\n";
}

void testJsonAnalyzeRegressionStillWorks() {
    const std::string req = R"({
        "command": "analyze",
        "nodeCount": 4,
        "gameState": { "currentNode": 0, "currentTime": 0, "remainingTime": 30, "remainingBattery": 30, "score": 0 },
        "roads": [{ "from": 0, "to": 1, "travelTime": 4, "energyCost": 3, "open": true }],
        "deliveries": [{ "id": 1, "pickupNode": -1, "destinationNode": 1, "reward": 35, "deadline": 15, "serviceTime": 2, "estimatedEnergy": 6, "status": "pending" }]
    })";
    const JsonCommandResult res = processJsonCommand(req);
    assert(res.ok);
    const nlohmann::json out = nlohmann::json::parse(res.outputJson);
    assert(out.at("command") == "analyze");
    assert(out.at("greedyRecommendation").at("requestId") == 1);
    assert(out.at("dynamicProgramming").at("maximumReward") == 35);
    assert(out.at("backtracking").at("bestReward") == 35);
    std::cout << "[PASS] JsonRoute Test 10: Existing analyze regression verified\n";
}

void assertDeliveryListsEquivalent(
    const std::vector<DeliveryRequest>& a,
    const std::vector<DeliveryRequest>& b
) {
    assert(a.size() == b.size());
    for (std::size_t i = 0; i < a.size(); ++i) {
        assert(a[i].id == b[i].id);
        assert(a[i].deadline == b[i].deadline);
        assert(a[i].reward == b[i].reward);
        assert(a[i].destinationNode == b[i].destinationNode);
        assert(a[i].serviceTime == b[i].serviceTime);
        assert(a[i].estimatedEnergy == b[i].estimatedEnergy);
        assert(a[i].status == b[i].status);
    }
}

void testInsertionSortEmptyInput() {
    const std::vector<DeliveryRequest> input;
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.sorted.empty());
    assert(ins.comparisons == 0);
    assert(ins.elementMoves == 0);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 1: Empty input\n";
}

void testInsertionSortSingleElement() {
    const std::vector<DeliveryRequest> input = {makeReq(7, 3, 40, 15, 2, 5)};
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.sorted.size() == 1);
    assert(ins.comparisons == 0);
    assert(ins.elementMoves == 0);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 2: Single element\n";
}

void testInsertionSortAlreadySorted() {
    const std::vector<DeliveryRequest> input = {
        makeReq(1, 1, 50, 10),
        makeReq(2, 2, 40, 15),
        makeReq(3, 3, 30, 20),
        makeReq(4, 4, 20, 25),
    };
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.comparisons == 3);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 3: Already sorted input\n";
}

void testInsertionSortReverseSorted() {
    const std::vector<DeliveryRequest> input = {
        makeReq(4, 4, 20, 25),
        makeReq(3, 3, 30, 20),
        makeReq(2, 2, 40, 15),
        makeReq(1, 1, 50, 10),
    };
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.sorted[0].id == 1 && ins.sorted[3].id == 4);
    assert(input[0].id == 4 && input[3].id == 1); // Input unchanged
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 4: Reverse-sorted input (non-mutating)\n";
}

void testInsertionSortRandomOrder() {
    const std::vector<DeliveryRequest> input = {
        makeReq(5, 6, 45, 28, 3, 7),
        makeReq(1, 3, 35, 15, 2, 4),
        makeReq(4, 7, 80, 36, 4, 9),
        makeReq(2, 5, 55, 24, 1, 6),
        makeReq(3, 4, 30, 18, 2, 5),
    };
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assertSortedInvariant(ins.sorted);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 5: Random input\n";
}

void testInsertionSortEqualDeadlinesAndRewards() {
    const std::vector<DeliveryRequest> input = {
        makeReq(10, 1, 30, 20),
        makeReq(8, 2, 70, 20),
        makeReq(5, 3, 70, 20),
        makeReq(2, 4, 70, 15),
    };
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.sorted[0].id == 2);
    assert(ins.sorted[1].id == 5);
    assert(ins.sorted[2].id == 8);
    assert(ins.sorted[3].id == 10);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 6: Equal deadlines and rewards\n";
}

void testInsertionSortTieBreakById() {
    const std::vector<DeliveryRequest> input = {
        makeReq(30, 1, 50, 12),
        makeReq(10, 2, 50, 12),
        makeReq(20, 3, 50, 12),
    };
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.sorted[0].id == 10);
    assert(ins.sorted[1].id == 20);
    assert(ins.sorted[2].id == 30);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 7: Tie-breaking by ID\n";
}

void testInsertionSortStability() {
    // Identical comparison keys (deadline=15, reward=40, id=99), distinguished by destinationNode.
    const std::vector<DeliveryRequest> input = {
        makeReq(99, 1, 40, 15, 2, 3),
        makeReq(1, 2, 10, 30, 2, 4),
        makeReq(99, 4, 40, 15, 5, 6),
        makeReq(2, 3, 90, 10, 1, 2),
        makeReq(99, 7, 40, 15, 8, 9),
    };
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assert(ins.sorted[1].destinationNode == 1);
    assert(ins.sorted[2].destinationNode == 4);
    assert(ins.sorted[3].destinationNode == 7);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    std::cout << "[PASS] InsertionSort Test 8: Stability preserved\n";
}

void testInsertionSortInputUnchanged() {
    std::vector<DeliveryRequest> input = {
        makeReq(3, 4, 25, 30, 2, 5),
        makeReq(1, 2, 60, 10, 1, 3),
        makeReq(2, 3, 40, 20, 3, 4),
    };
    input[2].status = DeliveryStatus::Accepted;
    const std::vector<DeliveryRequest> snapshot = input;

    const InsertionSortResult ins = insertionSortDeliveries(input);
    assertDeliveryListsEquivalent(input, snapshot);
    assert(ins.sorted[0].id == 1);
    std::cout << "[PASS] InsertionSort Test 9: Input vector remains unchanged\n";
}

void testInsertionSortEquivalenceLargeBatch() {
    std::vector<DeliveryRequest> input;
    for (int i = 0; i < 150; ++i) {
        DeliveryRequest r = makeReq(150 - i, i % 8, 10 + ((i * 23) % 90), 5 + ((i * 31) % 60), 1 + (i % 4), 2 + (i % 10));
        if (i % 7 == 0) r.status = DeliveryStatus::Completed;
        input.push_back(r);
    }
    const InsertionSortResult ins = insertionSortDeliveries(input);
    const MergeSortResult mrg = sortDeliveries(input);
    assertDeliveryListsEquivalent(ins.sorted, mrg.sorted);
    assert(ins.comparisons > 0 && ins.elementMoves > 0);
    std::cout << "[PASS] InsertionSort Test 10: Equivalence with MergeSort on 150 items\n";
}

void assertDpAndExhaustiveMatch(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests
) {
    const DpSubsetResult dp = selectCandidateSubset(graph, courier, requests);
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(graph, courier, requests);
    assert(dp.validInput == ex.validInput);
    assert(dp.maximumReward == ex.maximumReward);
    assert(dp.selectedRequestIds == ex.selectedRequestIds);
    assert(dp.totalEstimatedTime == ex.totalEstimatedTime);
    assert(dp.totalEstimatedEnergy == ex.totalEstimatedEnergy);
}

void testExhaustiveEmptyRequests() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 15, 0};
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(city, courier, {});
    assert(ex.validInput);
    assert(ex.selectedRequestIds.empty());
    assert(ex.maximumReward == 0);
    assert(ex.subsetsEvaluated == 0);
    assertDpAndExhaustiveMatch(city, courier, {});
    std::cout << "[PASS] ExhaustiveSubset Test 1: Empty requests\n";
}

void testExhaustiveSingleRequest() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 10, 10, 0};
    const std::vector<DeliveryRequest> requests = {makeReq(1, 1, 45, 20, 2, 5)};
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(city, courier, requests);
    assert(ex.validInput);
    assert(ex.eligibleCount == 1);
    assert(ex.subsetsEvaluated == 2);
    assert(ex.maximumReward == 45);
    assert((ex.selectedRequestIds == std::vector<int>{1}));
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 2: Single request\n";
}

void testExhaustiveInvalidNegativeBudgets() {
    const Graph city = buildStarterCityGraph();
    const std::vector<DeliveryRequest> requests = {makeReq(1, 1, 20, 10, 1, 1)};
    const ExhaustiveSubsetResult negTime =
        selectCandidateSubsetExhaustive(city, CourierState{0, 0, -1, 10, 0}, requests);
    const ExhaustiveSubsetResult negBat =
        selectCandidateSubsetExhaustive(city, CourierState{0, 0, 10, -1, 0}, requests);
    assert(!negTime.validInput);
    assert(!negBat.validInput);
    assertDpAndExhaustiveMatch(city, CourierState{0, 0, -1, 10, 0}, requests);
    assertDpAndExhaustiveMatch(city, CourierState{0, 0, 10, -1, 0}, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 3: Invalid negative budgets\n";
}

void testExhaustiveDuplicateIds() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(7, 1, 20, 10, 1, 2),
        makeReq(7, 2, 30, 15, 1, 2),
    };
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(city, courier, requests);
    assert(!ex.validInput);
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 4: Duplicate IDs rejected\n";
}

void testExhaustiveNegativeCosts() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};
    const std::vector<DeliveryRequest> negReward = {makeReq(1, 1, -5, 10, 1, 2)};
    const std::vector<DeliveryRequest> negSvc = {makeReq(2, 1, 10, 10, -1, 2)};
    const std::vector<DeliveryRequest> negEnergy = {makeReq(3, 1, 10, 10, 1, -2)};
    assert(!selectCandidateSubsetExhaustive(city, courier, negReward).validInput);
    assert(!selectCandidateSubsetExhaustive(city, courier, negSvc).validInput);
    assert(!selectCandidateSubsetExhaustive(city, courier, negEnergy).validInput);
    assertDpAndExhaustiveMatch(city, courier, negReward);
    assertDpAndExhaustiveMatch(city, courier, negSvc);
    assertDpAndExhaustiveMatch(city, courier, negEnergy);
    std::cout << "[PASS] ExhaustiveSubset Test 5: Negative reward/serviceTime/energy rejected\n";
}

void testExhaustiveInvalidSourceNode() {
    const Graph city = buildStarterCityGraph();
    const std::vector<DeliveryRequest> requests = {makeReq(1, 1, 20, 10, 1, 2)};
    assert(!selectCandidateSubsetExhaustive(city, CourierState{-1, 0, 20, 20, 0}, requests).validInput);
    assert(!selectCandidateSubsetExhaustive(city, CourierState{99, 0, 20, 20, 0}, requests).validInput);
    assertDpAndExhaustiveMatch(city, CourierState{-1, 0, 20, 20, 0}, requests);
    assertDpAndExhaustiveMatch(city, CourierState{99, 0, 20, 20, 0}, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 6: Invalid source node rejected\n";
}

void testExhaustiveUnreachableDestinations() {
    Graph g(4);
    assert(g.addRoad(0, 1, 3, 1));
    // Vertices 2 and 3 are disconnected.
    const CourierState courier{0, 0, 20, 20, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 2, 100, 50, 1, 1),
        makeReq(2, 3, 90, 50, 1, 1),
        makeReq(3, 1, 25, 50, 2, 3),
    };
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(g, courier, requests);
    assert(ex.validInput);
    assert(ex.eligibleCount == 1);
    assert(ex.subsetsEvaluated == 2);
    assert(ex.maximumReward == 25);
    assert((ex.selectedRequestIds == std::vector<int>{3}));
    assertDpAndExhaustiveMatch(g, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 7: Unreachable destinations skipped\n";
}

void testExhaustiveExactCapacityBoundaries() {
    const Graph city = buildStarterCityGraph();
    // Travel time 0->1 is 4, 0->2 is 5.
    const CourierState courier{0, 0, 12, 9, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 30, 50, 2, 4), // timeCost=6, energy=4
        makeReq(2, 2, 40, 50, 1, 5), // timeCost=6, energy=5 -> sum time=12==T, energy=9==B
    };
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(city, courier, requests);
    assert(ex.validInput);
    assert(ex.maximumReward == 70);
    assert(ex.totalEstimatedTime == 12);
    assert(ex.totalEstimatedEnergy == 9);
    assert((ex.selectedRequestIds == std::vector<int>{1, 2}));
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 8: Exact time and energy boundaries\n";
}

void testExhaustiveZeroCostAndZeroReward() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 10, 10, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 0, 0, 20, 0, 0),  // zero-cost zero-reward (must be excluded)
        makeReq(2, 0, 15, 20, 0, 0), // zero-cost positive-reward (must be included)
        makeReq(3, 1, 0, 20, 1, 1),  // positive-cost zero-reward (must be excluded)
    };
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(city, courier, requests);
    assert(ex.validInput);
    assert(ex.maximumReward == 15);
    assert((ex.selectedRequestIds == std::vector<int>{2}));
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 9: Zero-cost and zero-reward requests\n";
}

void testExhaustiveEqualRewardTieBreaking() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 10, 10, 0};
    // Input intentionally unsorted by ID to verify ID-ascending normalization.
    const std::vector<DeliveryRequest> requests = {
        makeReq(30, 1, 50, 40, 2, 4), // timeCost=6
        makeReq(10, 1, 50, 40, 2, 4), // timeCost=6 (smaller ID wins tie)
        makeReq(20, 1, 25, 40, 1, 2), // timeCost=5
        makeReq(5, 1, 25, 40, 1, 2),  // timeCost=5 ({5,20} has smaller mask than {10} or {30})
    };
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 10: Equal-reward tie-breaking\n";
}

void testExhaustiveLargeLongLongRewards() {
    Graph g(2);
    assert(g.addRoad(0, 1, 2, 1));
    const int intMax = std::numeric_limits<int>::max();
    const CourierState courier{0, 0, 10, 10, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, intMax, 30, 1, 2),
        makeReq(2, 1, intMax, 30, 1, 2),
        makeReq(3, 1, intMax, 30, 1, 2),
    };
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(g, courier, requests);
    assert(ex.validInput);
    assert(ex.maximumReward == 3LL * static_cast<long long>(intMax));
    assert((ex.selectedRequestIds == std::vector<int>{1, 2, 3}));
    assertDpAndExhaustiveMatch(g, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 11: Large long long rewards\n";
}

void testExhaustiveLargeServiceTimeAndCostSafety() {
    Graph g(2);
    assert(g.addRoad(0, 1, 3, 1));
    const int intMax = std::numeric_limits<int>::max();
    const CourierState courier{0, 0, intMax, intMax, 0};
    // Two items whose individual timeCost <= INT_MAX, but sum exceeds INT_MAX.
    const std::vector<DeliveryRequest> requests = {
        makeReq(1, 1, 100, 30, intMax - 5, intMax - 1),
        makeReq(2, 1, 100, 30, intMax - 5, intMax - 1),
        makeReq(3, 1, 50, 30, intMax, 1), // travelTime(3) + INT_MAX overflows int -> skipped safely
    };
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(g, courier, requests);
    assert(ex.validInput);
    assert(ex.eligibleCount == 2);
    assert(ex.maximumReward == 100);
    assert((ex.selectedRequestIds == std::vector<int>{1}));
    std::cout << "[PASS] ExhaustiveSubset Test 12: Large serviceTime & cost accumulation safety\n";
}

void testExhaustiveCandidateLimitExceeded() {
    Graph g(2);
    assert(g.addRoad(0, 1, 1, 1));
    const CourierState courier{0, 0, 100, 100, 0};
    std::vector<DeliveryRequest> requests;
    for (int i = 1; i <= 23; ++i) {
        requests.push_back(makeReq(i, 1, 10, 50, 1, 1));
    }
    const ExhaustiveSubsetResult ex = selectCandidateSubsetExhaustive(g, courier, requests);
    assert(!ex.validInput);
    assert(ex.eligibleCount == 23);
    assert(ex.subsetsEvaluated == 0);
    std::cout << "[PASS] ExhaustiveSubset Test 13: Candidate limit (>22) rejected safely\n";
}

void testDpVsExhaustiveFullEquivalence() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 25, 20, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(8, 1, 35, 40, 2, 5),
        makeReq(2, 2, 42, 40, 1, 4),
        makeReq(5, 3, 55, 40, 1, 6),
        makeReq(1, 4, 48, 40, 0, 5),
        makeReq(9, 5, 70, 40, 1, 8),
        makeReq(3, 1, 20, 40, 1, 3),
        makeReq(6, 2, 30, 40, 2, 4),
        makeReq(4, 3, 40, 40, 1, 5),
    };
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 14: DP vs Exhaustive full-result equivalence\n";
}

void testDpVsExhaustiveTieHeavyDataset() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 16, 0};
    const std::vector<DeliveryRequest> requests = {
        makeReq(12, 1, 30, 50, 1, 3),
        makeReq(3, 1, 30, 50, 1, 3),
        makeReq(7, 2, 30, 50, 0, 3),
        makeReq(1, 2, 30, 50, 0, 3),
        makeReq(9, 1, 60, 50, 6, 6),
        makeReq(4, 2, 60, 50, 5, 6),
        makeReq(2, 1, 0, 50, 0, 0),
        makeReq(15, 2, 30, 50, 1, 4),
    };
    assertDpAndExhaustiveMatch(city, courier, requests);
    std::cout << "[PASS] ExhaustiveSubset Test 15: Tie-heavy dataset equivalence\n";
}

void testDpVsExhaustiveDeterministicRandom() {
    const Graph city = buildStarterCityGraph();
    std::mt19937 rng(42);
    std::uniform_int_distribution<int> destDist(0, 5);
    std::uniform_int_distribution<int> rewardDist(5, 80);
    std::uniform_int_distribution<int> svcDist(0, 4);
    std::uniform_int_distribution<int> energyDist(1, 8);

    for (int trial = 0; trial < 5; ++trial) {
        std::vector<DeliveryRequest> requests;
        for (int i = 1; i <= 14; ++i) {
            requests.push_back(makeReq(
                i * 3 + trial,
                destDist(rng),
                rewardDist(rng),
                100,
                svcDist(rng),
                energyDist(rng)
            ));
        }
        const CourierState courier{0, 0, 24 + trial * 2, 20 + trial * 2, 0};
        assertDpAndExhaustiveMatch(city, courier, requests);
    }
    std::cout << "[PASS] ExhaustiveSubset Test 16: Deterministic randomized equivalence\n";
}

BacktrackingResult assertPrunedAndUnprunedMatch(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& candidates
) {
    const BacktrackingResult pruned = searchFeasibleSequence(graph, courier, candidates);
    const BacktrackingResult unpruned = searchFeasibleSequenceUnpruned(graph, courier, candidates);
    assert(pruned.validInput == unpruned.validInput);
    assert(pruned.feasible == unpruned.feasible);
    assert(pruned.fullSetFeasible == unpruned.fullSetFeasible);
    assert(pruned.bestReward == unpruned.bestReward);
    assert(pruned.bestSequence == unpruned.bestSequence);
    assert(pruned.totalTimeUsed == unpruned.totalTimeUsed);
    assert(pruned.totalEnergyUsed == unpruned.totalEnergyUsed);
    assert(unpruned.prunedBranches == 0);
    if (unpruned.validInput && !candidates.empty()) {
        assert(unpruned.recursiveCalls >= 1);
    }
    return pruned;
}

void testUnprunedBtEmptyInput() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 20, 20, 0};
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, {});
    assert(res.validInput && res.feasible && res.fullSetFeasible);
    assert(res.bestSequence.empty() && res.bestReward == 0);
    std::cout << "[PASS] UnprunedBT Test 1: Empty input\n";
}

void testUnprunedBtSingleCandidate() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 15, 15, 0};
    const std::vector<DeliveryRequest> cands = {makeReq(4, 1, 50, 10, 2, 3)};
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(res.validInput && res.feasible && res.fullSetFeasible);
    assert(res.bestReward == 50 && (res.bestSequence == std::vector<int>{4}));
    std::cout << "[PASS] UnprunedBT Test 2: Single candidate\n";
}

void testUnprunedBtNoFeasibleSequence() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 3, 2, 0}; // Too tight for any delivery
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 50, 20, 2, 3),
        makeReq(2, 2, 60, 25, 2, 4),
        makeReq(3, 3, 70, 30, 2, 5),
    };
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(res.validInput && !res.feasible && !res.fullSetFeasible);
    assert(res.bestSequence.empty() && res.bestReward == 0);
    std::cout << "[PASS] UnprunedBT Test 3: No feasible sequence\n";
}

void testUnprunedBtAllFeasible() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 40, 40, 0};
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 20, 40, 1, 2),
        makeReq(2, 2, 30, 40, 1, 2),
        makeReq(3, 3, 40, 40, 1, 2),
        makeReq(4, 4, 50, 40, 1, 2),
    };
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(res.validInput && res.feasible && res.fullSetFeasible);
    assert(res.bestReward == 140 && res.bestSequence.size() == 4);
    std::cout << "[PASS] UnprunedBT Test 4: All candidates feasible\n";
}

void testUnprunedBtDeadlineBoundaryAndViolation() {
    const Graph city = buildStarterCityGraph();
    // 0->1 is 4, service=2 -> completion=6 (inclusive deadline=6 passes; deadline=5 fails)
    const CourierState courier{0, 0, 20, 20, 0};
    const std::vector<DeliveryRequest> boundary = {makeReq(1, 1, 40, 6, 2, 2)};
    const std::vector<DeliveryRequest> violated = {makeReq(2, 1, 40, 5, 2, 2)};
    const BacktrackingResult r1 = assertPrunedAndUnprunedMatch(city, courier, boundary);
    const BacktrackingResult r2 = assertPrunedAndUnprunedMatch(city, courier, violated);
    assert(r1.feasible && r1.bestReward == 40);
    assert(!r2.feasible && r2.bestReward == 0);
    std::cout << "[PASS] UnprunedBT Test 5: Deadline boundary and violation\n";
}

void testUnprunedBtInsufficientShiftTime() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 5, 30, 0}; // 0->1 takes 4 + 2 service = 6 > 5
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 45, 50, 2, 2),
        makeReq(2, 2, 55, 50, 1, 2), // 0->2 takes 5 + 1 = 6 > 5
    };
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(res.validInput && !res.feasible);
    std::cout << "[PASS] UnprunedBT Test 6: Insufficient shift time\n";
}

void testUnprunedBtInsufficientBattery() {
    const Graph city = buildStarterCityGraph();
    // 0->1 routeEnergy=2; +3 estimated = 5; battery=4 -> infeasible
    const CourierState courier{0, 0, 30, 4, 0};
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 40, 30, 1, 3),
        makeReq(2, 2, 50, 30, 1, 4),
    };
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(res.validInput && !res.feasible);
    std::cout << "[PASS] UnprunedBT Test 7: Insufficient battery\n";
}

void testUnprunedBtUnreachableRoutes() {
    Graph g(4);
    assert(g.addRoad(0, 1, 3, 1));
    const CourierState courier{0, 0, 30, 30, 0};
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 2, 100, 30, 1, 1),
        makeReq(2, 3, 90, 30, 1, 1),
        makeReq(3, 1, 25, 30, 1, 1),
    };
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(g, courier, cands);
    assert(res.validInput && res.feasible && !res.fullSetFeasible);
    assert(res.bestReward == 25 && (res.bestSequence == std::vector<int>{3}));
    std::cout << "[PASS] UnprunedBT Test 8: Unreachable routes\n";
}

void testUnprunedBtEqualRewardTieBreak() {
    const Graph city = buildStarterCityGraph();
    const std::vector<DeliveryRequest> cands = {
        makeReq(3, 1, 50, 30, 6, 1), // 0->1 (4) + 6 = 10 -> max 1 item of {1,3}
        makeReq(1, 1, 50, 30, 6, 1),
        makeReq(2, 2, 25, 30, 1, 1), // {2,4} takes 7 <= 10 for reward 50, length 2
        makeReq(4, 2, 25, 30, 1, 1),
    };
    const CourierState tight{0, 0, 10, 10, 0};
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, tight, cands);
    assert(res.validInput && res.feasible);
    assert(res.bestReward == 50 && (res.bestSequence == std::vector<int>{1}));
    std::cout << "[PASS] UnprunedBT Test 9: Equal-reward tie-breaking\n";
}

void testUnprunedBtZeroRewardCandidates() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 30, 30, 0};
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 0, 30, 1, 1),
        makeReq(2, 2, 30, 30, 1, 1),
        makeReq(3, 3, 0, 30, 1, 1),
    };
    const BacktrackingResult res = assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(res.validInput && res.feasible && !res.fullSetFeasible);
    assert(res.bestReward == 30 && (res.bestSequence == std::vector<int>{2}));
    std::cout << "[PASS] UnprunedBT Test 10: Zero-reward candidates\n";
}

void testUnprunedBtHeavyPruningWorkload() {
    const Graph city = buildStarterCityGraph();
    // Tight deadlines and low battery cause pruned search to cut most branches early.
    const CourierState courier{0, 0, 12, 8, 0};
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 60, 8, 1, 2),
        makeReq(2, 2, 20, 9, 1, 2),
        makeReq(3, 3, 15, 10, 1, 3),
        makeReq(4, 4, 10, 11, 1, 3),
        makeReq(5, 5, 10, 12, 1, 3),
        makeReq(6, 1, 5, 7, 1, 2),
    };
    const BacktrackingResult pruned = searchFeasibleSequence(city, courier, cands);
    const BacktrackingResult unpruned = searchFeasibleSequenceUnpruned(city, courier, cands);
    assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(pruned.prunedBranches > 0);
    assert(unpruned.prunedBranches == 0);
    assert(pruned.recursiveCalls < unpruned.recursiveCalls);
    std::cout << "[PASS] UnprunedBT Test 11: Heavy-pruning workload (pruned="
              << pruned.recursiveCalls << " < unpruned=" << unpruned.recursiveCalls << ")\n";
}

void testUnprunedBtLowPruningWorkload() {
    const Graph city = buildStarterCityGraph();
    // Loose budgets + all zero-reward items: no transition is pruned and B&B never triggers
    // (bestReward == 0, currentReward + remainingPossibleReward == 0 is never < 0).
    const CourierState courier{0, 0, 100, 100, 0};
    const std::vector<DeliveryRequest> cands = {
        makeReq(1, 1, 0, 100, 1, 1),
        makeReq(2, 2, 0, 100, 1, 1),
        makeReq(3, 3, 0, 100, 1, 1),
        makeReq(4, 4, 0, 100, 1, 1),
    };
    const BacktrackingResult pruned = searchFeasibleSequence(city, courier, cands);
    const BacktrackingResult unpruned = searchFeasibleSequenceUnpruned(city, courier, cands);
    assertPrunedAndUnprunedMatch(city, courier, cands);
    assert(pruned.prunedBranches == 0);
    assert(unpruned.prunedBranches == 0);
    assert(pruned.recursiveCalls == unpruned.recursiveCalls);
    std::cout << "[PASS] UnprunedBT Test 12: Low/no-pruning workload (calls equal="
              << pruned.recursiveCalls << ")\n";
}

void testUnprunedBtDeterministicRandomEquivalence() {
    const Graph city = buildStarterCityGraph();
    std::mt19937 rng(42);
    std::uniform_int_distribution<int> destDist(0, 5);
    std::uniform_int_distribution<int> rewardDist(5, 90);
    std::uniform_int_distribution<int> deadlineDist(12, 45);
    std::uniform_int_distribution<int> svcDist(1, 3);
    std::uniform_int_distribution<int> energyDist(1, 6);

    for (int trial = 0; trial < 5; ++trial) {
        std::vector<DeliveryRequest> cands;
        for (int i = 1; i <= 6; ++i) {
            cands.push_back(makeReq(
                i * 2 + trial,
                destDist(rng),
                rewardDist(rng),
                deadlineDist(rng),
                svcDist(rng),
                energyDist(rng)
            ));
        }
        const CourierState courier{0, 0, 22 + trial * 3, 18 + trial * 2, 0};
        assertPrunedAndUnprunedMatch(city, courier, cands);
    }
    std::cout << "[PASS] UnprunedBT Test 13: Deterministic randomized equivalence (seed=42)\n";
}

void testUnprunedBtCandidateLimitRejected() {
    const Graph city = buildStarterCityGraph();
    const CourierState courier{0, 0, 100, 100, 0};
    std::vector<DeliveryRequest> cands;
    for (int i = 1; i <= 11; ++i) {
        cands.push_back(makeReq(i, 1, 10, 100, 1, 1));
    }
    const BacktrackingResult pruned = searchFeasibleSequence(city, courier, cands, 20);
    const BacktrackingResult unpruned = searchFeasibleSequenceUnpruned(city, courier, cands, 20);
    assert(!pruned.validInput && !unpruned.validInput);
    assert(unpruned.prunedBranches == 0);
    std::cout << "[PASS] UnprunedBT Test 14: Candidate limit (>10) rejected\n";
}

void assertValidShortestRoute(
    const Graph& graph,
    int source,
    int destination,
    int expectedTravelTime,
    const RouteResult& route
) {
    assert(route.reachable);
    assert(route.totalTravelTime == expectedTravelTime);
    assert(!route.path.empty());
    assert(route.path.front() == source);
    assert(route.path.back() == destination);

    long long sumTime = 0;
    long long sumEnergy = 0;
    for (std::size_t k = 0; k + 1 < route.path.size(); ++k) {
        const int u = route.path[k];
        const int v = route.path[k + 1];
        bool foundOpen = false;
        for (const Edge& e : graph.getNeighbors(u)) {
            if (e.to == v && e.open) {
                sumTime += e.travelTime;
                sumEnergy += e.energyCost;
                foundOpen = true;
                break;
            }
        }
        assert(foundOpen);
    }
    assert(sumTime == route.totalTravelTime);
    assert(sumEnergy == route.totalEnergy);
}

void assertDijkstraAndLinearMatch(const Graph& graph, int source) {
    const DijkstraResult pq = runDijkstra(graph, source);
    const DijkstraResult lin = runDijkstraLinearScan(graph, source);
    assert(pq.validSource == lin.validSource);
    if (!pq.validSource) {
        return;
    }
    assert(pq.dist == lin.dist);

    const int n = graph.vertexCount();
    for (int dst = 0; dst < n; ++dst) {
        const RouteResult pqRoute = findShortestRoute(graph, source, dst);
        const RouteResult linRoute = findShortestRouteLinearScan(graph, source, dst);
        assert(pqRoute.reachable == linRoute.reachable);
        if (pq.dist[dst] == -1) {
            assert(!pqRoute.reachable && !linRoute.reachable);
        } else {
            assertValidShortestRoute(graph, source, dst, pq.dist[dst], pqRoute);
            assertValidShortestRoute(graph, source, dst, lin.dist[dst], linRoute);
        }
    }
}

void testLinearDijkstraZeroVertexAndInvalidSource() {
    Graph empty(0);
    assertDijkstraAndLinearMatch(empty, 0);
    assert(!runDijkstraLinearScan(empty, 0).validSource);
    assert(!findShortestRouteLinearScan(empty, 0, 0).reachable);

    Graph g(3);
    assert(!runDijkstraLinearScan(g, -1).validSource);
    assert(!runDijkstraLinearScan(g, 3).validSource);
    assert(!findShortestRouteLinearScan(g, 0, 3).reachable);
    std::cout << "[PASS] LinearDijkstra Test 1: Zero-vertex and invalid source\n";
}

void testLinearDijkstraSingleVertex() {
    Graph g(1);
    assertDijkstraAndLinearMatch(g, 0);
    const RouteResult r = findShortestRouteLinearScan(g, 0, 0);
    assert(r.reachable && r.totalTravelTime == 0 && r.totalEnergy == 0);
    assert((r.path == std::vector<int>{0}));
    std::cout << "[PASS] LinearDijkstra Test 2: Single vertex\n";
}

void testLinearDijkstraSourceEqualsDest() {
    const Graph city = buildStarterCityGraph();
    assertDijkstraAndLinearMatch(city, 2);
    const RouteResult r = findShortestRouteLinearScan(city, 2, 2);
    assert(r.reachable && r.totalTravelTime == 0 && r.totalEnergy == 0);
    assert((r.path == std::vector<int>{2}));
    std::cout << "[PASS] LinearDijkstra Test 3: Source equals destination\n";
}

void testLinearDijkstraDirectRoute() {
    Graph g(3);
    assert(g.addRoad(0, 1, 5, 2));
    assert(g.addRoad(1, 2, 10, 4));
    assert(g.addRoad(0, 2, 7, 3));
    assertDijkstraAndLinearMatch(g, 0);
    const RouteResult r = findShortestRouteLinearScan(g, 0, 2);
    assertValidShortestRoute(g, 0, 2, 7, r);
    assert((r.path == std::vector<int>{0, 2}));
    std::cout << "[PASS] LinearDijkstra Test 4: Direct shortest route\n";
}

void testLinearDijkstraMultiEdgeRoute() {
    Graph g(4);
    assert(g.addRoad(0, 1, 2, 1));
    assert(g.addRoad(1, 2, 2, 1));
    assert(g.addRoad(2, 3, 2, 1));
    assert(g.addRoad(0, 3, 10, 1));
    assertDijkstraAndLinearMatch(g, 0);
    const RouteResult r = findShortestRouteLinearScan(g, 0, 3);
    assertValidShortestRoute(g, 0, 3, 6, r);
    assert((r.path == std::vector<int>{0, 1, 2, 3}));
    std::cout << "[PASS] LinearDijkstra Test 5: Multi-edge shortest route\n";
}

void testLinearDijkstraDisconnectedGraph() {
    Graph g(5);
    assert(g.addRoad(0, 1, 3, 1));
    assert(g.addRoad(1, 2, 4, 2));
    assert(g.addRoad(3, 4, 2, 1)); // Separate component
    assertDijkstraAndLinearMatch(g, 0);
    assert(!findShortestRouteLinearScan(g, 0, 3).reachable);
    assert(!findShortestRouteLinearScan(g, 0, 4).reachable);
    std::cout << "[PASS] LinearDijkstra Test 6: Disconnected graph\n";
}

void testLinearDijkstraIsolatedVertices() {
    Graph g(4);
    assert(g.addRoad(0, 2, 5, 2));
    // Vertices 1 and 3 are isolated.
    assertDijkstraAndLinearMatch(g, 0);
    assertDijkstraAndLinearMatch(g, 1);
    assert(!findShortestRouteLinearScan(g, 0, 1).reachable);
    assert(!findShortestRouteLinearScan(g, 1, 2).reachable);
    std::cout << "[PASS] LinearDijkstra Test 7: Isolated vertices\n";
}

void testLinearDijkstraEqualCostAlternatives() {
    Graph g(4);
    // 0 -> 1 -> 3 (time 8, energy 4) and 0 -> 2 -> 3 (time 8, energy 10)
    assert(g.addRoad(0, 2, 4, 5));
    assert(g.addRoad(2, 3, 4, 5));
    assert(g.addRoad(0, 1, 4, 2));
    assert(g.addRoad(1, 3, 4, 2));
    assertDijkstraAndLinearMatch(g, 0);
    std::cout << "[PASS] LinearDijkstra Test 8: Equal-cost alternative paths\n";
}

void testLinearDijkstraZeroWeightEdges() {
    Graph g(4);
    assert(g.addRoad(0, 1, 0, 1));
    assert(g.addRoad(1, 2, 0, 2));
    assert(g.addRoad(2, 3, 3, 1));
    assert(g.addRoad(0, 3, 5, 1));
    assertDijkstraAndLinearMatch(g, 0);
    const RouteResult r = findShortestRouteLinearScan(g, 0, 3);
    assertValidShortestRoute(g, 0, 3, 3, r);
    std::cout << "[PASS] LinearDijkstra Test 9: Zero-weight edges\n";
}

void testLinearDijkstraNegativeWeightsRejected() {
    Graph g(3);
    assert(!g.addRoad(0, 1, -1, 1));
    assert(!g.addRoad(0, 1, 1, -1));
    assert(g.addRoad(0, 1, 4, 2));
    assertDijkstraAndLinearMatch(g, 0);
    std::cout << "[PASS] LinearDijkstra Test 10: Negative edge weights rejected\n";
}

void testLinearDijkstraOverflowBoundary() {
    Graph g(4);
    const int intMax = std::numeric_limits<int>::max();
    // 0 -> 1 -> 2 would exceed INT_MAX (intMax - 5 + 10); 0 -> 3 -> 2 is reachable (100 + 200 = 300).
    assert(g.addRoad(0, 1, intMax - 5, 1));
    assert(g.addRoad(1, 2, 10, 1));
    assert(g.addRoad(0, 3, 100, 2));
    assert(g.addRoad(3, 2, 200, 2));
    assertDijkstraAndLinearMatch(g, 0);
    const RouteResult r = findShortestRouteLinearScan(g, 0, 2);
    assertValidShortestRoute(g, 0, 2, 300, r);
    std::cout << "[PASS] LinearDijkstra Test 11: Large travel-time & overflow boundary\n";
}

void testLinearDijkstraBidirectionalRoads() {
    Graph g(3);
    assert(g.addRoad(0, 1, 4, 2));
    assert(g.addRoad(1, 2, 5, 3));
    assertDijkstraAndLinearMatch(g, 2);
    const RouteResult r = findShortestRouteLinearScan(g, 2, 0);
    assertValidShortestRoute(g, 2, 0, 9, r);
    assert((r.path == std::vector<int>{2, 1, 0}));
    std::cout << "[PASS] LinearDijkstra Test 12: Bidirectional road behavior\n";
}

void testLinearDijkstraClosedAndRestoredRoads() {
    const Graph base = buildStarterCityGraph();
    Graph g = base;
    assert(g.blockRoad(0, 1));
    assertDijkstraAndLinearMatch(g, 0);
    assert(g.restoreRoad(0, 1));
    assertDijkstraAndLinearMatch(g, 0);
    std::cout << "[PASS] LinearDijkstra Test 13: Closed and restored roads\n";
}

void testLinearDijkstraDeterministicRandomSparseAndDense() {
    std::mt19937 rng(42);
    std::uniform_int_distribution<int> timeDist(1, 25);
    std::uniform_int_distribution<int> energyDist(1, 10);

    // Sparse and dense random graphs.
    const std::vector<std::pair<int, double>> configs = {
        {20, 0.15},
        {25, 0.75},
    };
    for (const auto& cfg : configs) {
        const int n = cfg.first;
        const double prob = cfg.second;
        Graph g(n);
        std::bernoulli_distribution edgePick(prob);
        for (int u = 0; u < n; ++u) {
            for (int v = u + 1; v < n; ++v) {
                if (edgePick(rng)) {
                    assert(g.addRoad(u, v, timeDist(rng), energyDist(rng)));
                }
            }
        }
        assertDijkstraAndLinearMatch(g, 0);
        assertDijkstraAndLinearMatch(g, n / 2);
    }
    std::cout << "[PASS] LinearDijkstra Test 14: Deterministic random sparse & dense equivalence\n";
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

    testMergeSortEmptyList();
    testMergeSortSingleElement();
    testMergeSortTwoSorted();
    testMergeSortTwoReverse();
    testMergeSortRandomOrder();
    testMergeSortAlreadySorted();
    testMergeSortReverseSorted();
    testMergeSortDuplicateDeadlines();
    testMergeSortDuplicateRewards();
    testMergeSortStabilityEqualKeys();
    testMergeSortLargerBatchAndIntegrity();

    testGreedyEmptyList();
    testGreedySingleFeasibleDelivery();
    testGreedyMultipleFeasibleHighestPriority();
    testGreedyUnreachableDestinationIgnored();
    testGreedyDeadlineMissedRejected();
    testGreedyNoFeasibleDeliveries();
    testGreedyEqualScoresDeterministicTieBreak();
    testGreedyIgnoresNonPendingDeliveries();
    testGreedyBatteryAndCourierStateConstraints();
    testGreedyRespectsBlockedRoads();
    testGreedyExactBoundaryFeasibility();
    testGreedyInvalidDestinationRequestsIgnored();

    testDpEmptyDeliveryList();
    testDpSingleDelivery();
    testDpCompetingRewardsAndCosts();
    testDpTimeConstraintBinding();
    testDpBatteryConstraintBinding();
    testDpBothConstraintsSimultaneously();
    testDpZeroCostDelivery();
    testDpExceedsResourcesIgnored();
    testDpNonPendingIgnored();
    testDpDuplicateIdsAndInvalidInputs();
    testDpDeterministicTieBreaking();
    testDpBeatsGreedySuboptimalChoice();
    testDpStateLimitRejection();
    testDpUnreachableDestinationIgnored();
    testDpBruteForceCrossCheck();
    testDpOverflowRegression();

    testBtOneValidRequest();
    testBtTwoRequestsBothOrdersExplored();
    testBtOnlyOneOrderingFeasible();
    testBtDeadlineViolation();
    testBtBatteryViolation();
    testBtDisconnectedDestination();
    testBtEmptyCandidateSet();
    testBtBestFeasiblePartialSequence();
    testBtExactDeadlineEquality();
    testBtServiceTimeDeadlineViolation();
    testBtDuplicateIdsAndInvalidInput();
    testBtCandidateCountLimit();
    testBtSafeBranchAndBoundPruning();
    testBtBruteForceCrossCheck();
    testBtCombinedRouteAndEstimatedEnergyExceedsBattery();
    testBtValidateDpSubsetHelper();
    testBtValidateDpRejectsMissingId();
    testBtEqualRewardDeterministicTieBreak();
    testBtZeroRewardCandidatePolicy();
    testBtHardCandidateLimitCannotBeBypassed();

    testJsonValidAnalyzeAndFullStructure();
    testJsonMissingRequiredFields();
    testJsonMalformedAndEmpty();
    testJsonUnknownCommand();
    testJsonInvalidNodeReferences();
    testJsonDuplicateDeliveryIds();
    testJsonUnknownDeliveryStatus();
    testJsonBlockedRoadsAndDetour();
    testJsonEmptyDeliveries();
    testJsonUnreachableAndTypeValidation();

    testJsonRouteNormalReachable();
    testJsonRouteBlockedRoadDetour();
    testJsonRouteUnreachableDestination();
    testJsonRouteSourceEqualsDestination();
    testJsonRouteIsolatedNodeWithNodeCount();
    testJsonRouteInvalidSourceIndex();
    testJsonRouteInvalidDestinationIndex();
    testJsonRouteMalformedJson();
    testJsonRouteInvalidRoadData();
    testJsonAnalyzeRegressionStillWorks();

    testInsertionSortEmptyInput();
    testInsertionSortSingleElement();
    testInsertionSortAlreadySorted();
    testInsertionSortReverseSorted();
    testInsertionSortRandomOrder();
    testInsertionSortEqualDeadlinesAndRewards();
    testInsertionSortTieBreakById();
    testInsertionSortStability();
    testInsertionSortInputUnchanged();
    testInsertionSortEquivalenceLargeBatch();

    testExhaustiveEmptyRequests();
    testExhaustiveSingleRequest();
    testExhaustiveInvalidNegativeBudgets();
    testExhaustiveDuplicateIds();
    testExhaustiveNegativeCosts();
    testExhaustiveInvalidSourceNode();
    testExhaustiveUnreachableDestinations();
    testExhaustiveExactCapacityBoundaries();
    testExhaustiveZeroCostAndZeroReward();
    testExhaustiveEqualRewardTieBreaking();
    testExhaustiveLargeLongLongRewards();
    testExhaustiveLargeServiceTimeAndCostSafety();
    testExhaustiveCandidateLimitExceeded();
    testDpVsExhaustiveFullEquivalence();
    testDpVsExhaustiveTieHeavyDataset();
    testDpVsExhaustiveDeterministicRandom();

    testUnprunedBtEmptyInput();
    testUnprunedBtSingleCandidate();
    testUnprunedBtNoFeasibleSequence();
    testUnprunedBtAllFeasible();
    testUnprunedBtDeadlineBoundaryAndViolation();
    testUnprunedBtInsufficientShiftTime();
    testUnprunedBtInsufficientBattery();
    testUnprunedBtUnreachableRoutes();
    testUnprunedBtEqualRewardTieBreak();
    testUnprunedBtZeroRewardCandidates();
    testUnprunedBtHeavyPruningWorkload();
    testUnprunedBtLowPruningWorkload();
    testUnprunedBtDeterministicRandomEquivalence();
    testUnprunedBtCandidateLimitRejected();

    testLinearDijkstraZeroVertexAndInvalidSource();
    testLinearDijkstraSingleVertex();
    testLinearDijkstraSourceEqualsDest();
    testLinearDijkstraDirectRoute();
    testLinearDijkstraMultiEdgeRoute();
    testLinearDijkstraDisconnectedGraph();
    testLinearDijkstraIsolatedVertices();
    testLinearDijkstraEqualCostAlternatives();
    testLinearDijkstraZeroWeightEdges();
    testLinearDijkstraNegativeWeightsRejected();
    testLinearDijkstraOverflowBoundary();
    testLinearDijkstraBidirectionalRoads();
    testLinearDijkstraClosedAndRestoredRoads();
    testLinearDijkstraDeterministicRandomSparseAndDense();

    std::cout << "\nAll 143 C++ unit tests (10 Graph/Dijkstra + 11 MergeSort + 12 Greedy + 16 DP + 20 Backtracking + 10 JsonAdapter + 10 JsonRoute + 10 InsertionSort + 16 ExhaustiveSubset + 14 UnprunedBacktracking + 14 LinearDijkstra) passed.\n";
    return 0;
}
