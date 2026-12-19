#ifndef CLOCKWORK_INSERTION_SORT_HPP
#define CLOCKWORK_INSERTION_SORT_HPP

#include "DeliveryRequest.hpp"
#include <cstddef>
#include <vector>

// Holds the sorted delivery batch along with Insertion Sort operation counts.
//
// Metric definitions (excluding the initial input copy):
// - comparisons:  number of invocations of shouldComeBefore()
// - elementMoves: 1 move to extract each key + 1 move per shifted element
//                 + 1 move to place the key into its sorted position
struct InsertionSortResult {
    std::vector<DeliveryRequest> sorted;
    std::size_t comparisons = 0;
    std::size_t elementMoves = 0;
};

// Sorts a copy of requests using stable Insertion Sort with the exact same
// shouldComeBefore ordering (earlier deadline -> higher reward -> lower ID).
// Does not modify the caller's input vector.
InsertionSortResult insertionSortDeliveries(const std::vector<DeliveryRequest>& requests);

#endif // CLOCKWORK_INSERTION_SORT_HPP
