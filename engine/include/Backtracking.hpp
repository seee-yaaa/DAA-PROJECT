#ifndef CLOCKWORK_BACKTRACKING_HPP
#define CLOCKWORK_BACKTRACKING_HPP

#include "DeliveryRequest.hpp"
#include "DynamicProgramming.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include <cstddef>
#include <string>
#include <vector>

// Hard upper bound on candidate count for factorial backtracking search.
inline constexpr std::size_t kHardMaxBacktrackCandidates = 10;

// Structured output of the Backtracking feasible sequence search.
struct BacktrackingResult {
    bool validInput = true;                 // False if validation or candidate limit fails
    bool feasible = false;                  // True if empty candidates or a valid sequence exists
    bool fullSetFeasible = false;           // True if all candidates fit in bestSequence
    std::vector<int> bestSequence;          // Ordered request IDs of the best feasible sequence
    long long bestReward = 0;               // Total reward of bestSequence
    int totalTimeUsed = 0;                  // Total elapsed travel + service time of bestSequence
    int totalEnergyUsed = 0;                // Total combined (route + estimated) energy used
    std::size_t recursiveCalls = 0;         // Total recursive search states entered
    std::size_t prunedBranches = 0;         // Branches stopped by bound or feasibility checks
    std::string note;                       // Explanation or validation error message
};

// Searches for the highest-reward feasible delivery sequence over a bounded
// set of pending candidate requests using route-dependent Dijkstra leg caching
// and safe branch-and-bound pruning.
//
// Constraints enforced per transition:
// - Destination reachable over open roads
// - travelTime + serviceTime <= remainingTime
// - currentTime + travelTime + serviceTime <= request.deadline (inclusive)
// - routeEnergy + request.estimatedEnergy <= remainingBattery
//
// Tie-breaking: higher reward -> shorter sequence -> lexicographically smaller IDs.
// Note: At equal reward (including 0), shorter sequences are preferred, so a
// zero-reward request is not added over an empty sequence.
// Enforces a hard maximum of kHardMaxBacktrackCandidates (10) even if a larger
// maxCandidates argument is passed.
BacktrackingResult searchFeasibleSequence(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& candidates,
    std::size_t maxCandidates = kHardMaxBacktrackCandidates
);

// Resolves DP-selected request IDs against allRequests and validates executable
// route-dependent feasibility via searchFeasibleSequence.
BacktrackingResult validateDpSubsetSequence(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& allRequests,
    const DpSubsetResult& dpResult,
    std::size_t maxCandidates = kHardMaxBacktrackCandidates
);

#endif // CLOCKWORK_BACKTRACKING_HPP
