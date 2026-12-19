#ifndef CLOCKWORK_DYNAMIC_PROGRAMMING_HPP
#define CLOCKWORK_DYNAMIC_PROGRAMMING_HPP

#include "DeliveryRequest.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include <cstddef>
#include <string>
#include <vector>

// Structured output of the 2-resource 0/1 Knapsack Dynamic Programming selector.
// IMPORTANT MODELING NOTE:
// The selected requests form a *candidate subset* under fixed estimated costs
// (timeCost = Dijkstra travelTime from currentNode + serviceTime, energyCost = estimatedEnergy).
// It does NOT model order-dependent inter-destination travel or sequence deadlines.
struct DpSubsetResult {
    bool validInput = true;                  // False if input validation or state limit fails
    std::vector<int> selectedRequestIds;     // IDs of selected candidate requests (sorted ascending)
    long long maximumReward = 0;             // Optimal reward under the fixed-cost model (long long prevents overflow)
    int totalEstimatedTime = 0;              // Sum of fixed time costs of selected requests
    int totalEstimatedEnergy = 0;            // Sum of fixed energy costs of selected requests
    int eligibleCount = 0;                   // Number of eligible pending requests considered
    std::size_t statesEvaluated = 0;         // Number of DP table states evaluated
    std::string note;                        // Explanation or validation error message
};

// Selects an optimal candidate subset of pending deliveries under remainingTime (T)
// and remainingBattery (B) using a full 3D 0/1 Knapsack DP table DP[i][t][b]:
//
//   DP[i][t][b] = max(DP[i-1][t][b], reward_i + DP[i-1][t - time_i][b - energy_i])
//
// Full table storage (flattened 1D vector) is used to support exact O(R) subset
// reconstruction. Deterministic tie-breaking: eligible requests are ordered by ID
// ascending, and ties (include == exclude) prefer excluding to avoid redundant cost.
DpSubsetResult selectCandidateSubset(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests
);

#endif // CLOCKWORK_DYNAMIC_PROGRAMMING_HPP
