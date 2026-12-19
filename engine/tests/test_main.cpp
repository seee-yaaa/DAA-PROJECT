#include "DeliveryRequest.hpp"
#include "Dijkstra.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include "Greedy.hpp"
#include "MergeSort.hpp"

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

    std::cout << "\nAll 33 C++ unit tests (10 Graph/Dijkstra + 11 MergeSort + 12 Greedy) passed.\n";
    return 0;
}
