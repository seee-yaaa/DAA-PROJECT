#ifndef CLOCKWORK_UNPRUNED_BACKTRACKING_HPP
#define CLOCKWORK_UNPRUNED_BACKTRACKING_HPP

#include "Backtracking.hpp"
#include "DeliveryRequest.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include <cstddef>
#include <vector>

// Independent unpruned backtracking baseline for benchmarking against
// searchFeasibleSequence(). Disables both branch-and-bound and transition
// feasibility pruning, exploring every partial permutation while preserving
// identical validation, route/energy rules, tie-breaking, and output semantics.
BacktrackingResult searchFeasibleSequenceUnpruned(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& candidates,
    std::size_t maxCandidates = kHardMaxBacktrackCandidates
);

#endif // CLOCKWORK_UNPRUNED_BACKTRACKING_HPP
