#ifndef CLOCKWORK_GREEDY_HPP
#define CLOCKWORK_GREEDY_HPP

#include "DeliveryRequest.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include <string>
#include <vector>

// Structured output of the Greedy next-delivery recommendation.
struct GreedyRecommendation {
    bool hasRecommendation = false;   // True if at least one feasible pending request exists
    int recommendedRequestId = -1;    // ID of the selected request (-1 if none)
    double priorityScore = 0.0;       // Greedy heuristic score of the selected request
    int estimatedTravelTime = 0;      // Dijkstra shortest-path travel time
    int estimatedTotalTime = 0;       // travelTime + serviceTime
    int estimatedEnergy = 0;          // Energy summed along the minimum-time path (Policy A)
    int feasibleCount = 0;            // Number of feasible pending candidates evaluated
    int inspectedCount = 0;           // Total requests inspected
    RouteResult route;                // Shortest-time route for the recommended request
    std::string reason;               // Human-readable explanation of the decision
};

// Recommends the next feasible delivery using a single-source Dijkstra pass
// and a deterministic greedy priority heuristic:
//
//   urgency       = 1.0 + 1.0 / (1.0 + (deadline - currentTime))
//   priorityScore = (reward * urgency) / max(1.0, totalTime + energyWeight * totalEnergy)
//
// Feasibility checks:
// - Request status is Pending
// - Destination vertex is valid and reachable over open roads
// - totalTime = travelTime + serviceTime <= courier.remainingTime
// - totalEnergy <= courier.remainingBattery
// - courier.currentTime + totalTime <= request.deadline
//
// Tie-breaking (within 1e-9): earlier deadline -> higher reward -> lower request ID.
// Note: Greedy is a local heuristic and does not guarantee a globally optimal shift score.
GreedyRecommendation recommendNextDelivery(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests,
    double energyWeight = 0.5
);

#endif // CLOCKWORK_GREEDY_HPP
