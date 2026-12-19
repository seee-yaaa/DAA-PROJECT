#ifndef CLOCKWORK_MERGE_SORT_HPP
#define CLOCKWORK_MERGE_SORT_HPP

#include "DeliveryRequest.hpp"
#include <cstddef>
#include <vector>

// Holds the sorted delivery batch along with Divide-and-Conquer metrics.
struct MergeSortResult {
    std::vector<DeliveryRequest> sorted; // Sorted copy of the input deliveries
    std::size_t comparisons = 0;         // Number of key comparisons during merges
    std::size_t mergeOperations = 0;     // Number of merge() calls executed
};

// Returns true if request 'a' must appear strictly before request 'b':
// 1. Earliest deadline first (smaller deadline)
// 2. Higher reward first when deadlines are equal (larger reward)
// 3. Lower request ID first as a deterministic tie-breaker
bool shouldComeBefore(const DeliveryRequest& a, const DeliveryRequest& b);

// Sorts a delivery batch using manual Divide-and-Conquer Merge Sort.
// Does not modify the caller's input vector and preserves relative order
// (stability) for requests with equal comparison keys.
MergeSortResult sortDeliveries(const std::vector<DeliveryRequest>& requests);

#endif // CLOCKWORK_MERGE_SORT_HPP
