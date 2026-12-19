#ifndef CLOCKWORK_EXHAUSTIVE_SUBSET_HPP
#define CLOCKWORK_EXHAUSTIVE_SUBSET_HPP

#include "DeliveryRequest.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include <cstddef>
#include <string>
#include <vector>

// Safe upper bound on eligible candidates for 2^R exhaustive subset enumeration.
inline constexpr std::size_t kMaxExhaustiveCandidates = 22;

// Structured output of the independent exhaustive subset-search baseline.
// Evaluates the same fixed-cost 2-resource 0/1 knapsack model as Dynamic Programming.
struct ExhaustiveSubsetResult {
    bool validInput = true;                  // False if input validation or candidate limit fails
    std::vector<int> selectedRequestIds;     // IDs of selected candidate requests (sorted ascending)
    long long maximumReward = 0;             // Optimal reward under the fixed-cost model
    int totalEstimatedTime = 0;              // Sum of fixed time costs of selected requests
    int totalEstimatedEnergy = 0;            // Sum of fixed energy costs of selected requests
    int eligibleCount = 0;                   // Number of eligible pending requests considered
    std::size_t subsetsEvaluated = 0;        // Total subsets evaluated (including the empty subset)
    std::string note;                        // Explanation or validation error message
};

// Evaluates all 2^R subsets of eligible pending requests under remainingTime (T)
// and remainingBattery (B) without calling the production DP implementation.
// Matches DP validation, fixed-cost model, and deterministic tie-breaking.
ExhaustiveSubsetResult selectCandidateSubsetExhaustive(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests
);

#endif // CLOCKWORK_EXHAUSTIVE_SUBSET_HPP
