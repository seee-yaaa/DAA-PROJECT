#include "InsertionSort.hpp"

#include "MergeSort.hpp"
#include <utility>

InsertionSortResult insertionSortDeliveries(const std::vector<DeliveryRequest>& requests) {
    InsertionSortResult result;
    result.sorted = requests;

    const std::size_t n = result.sorted.size();
    if (n <= 1) {
        return result;
    }

    for (std::size_t i = 1; i < n; ++i) {
        DeliveryRequest key = std::move(result.sorted[i]);
        ++result.elementMoves; // Extract key

        std::size_t j = i;
        while (j > 0) {
            ++result.comparisons;
            // Stop before elements with equal keys to preserve stability.
            if (!shouldComeBefore(key, result.sorted[j - 1])) {
                break;
            }
            result.sorted[j] = std::move(result.sorted[j - 1]);
            ++result.elementMoves; // Shift element right
            --j;
        }

        result.sorted[j] = std::move(key);
        ++result.elementMoves; // Place key
    }

    return result;
}
