#include "MergeSort.hpp"

#include <utility>

namespace {

void mergeRanges(
    std::vector<DeliveryRequest>& arr,
    std::vector<DeliveryRequest>& buffer,
    std::size_t left,
    std::size_t mid,
    std::size_t right,
    MergeSortResult& result
) {
    // Copy the two sorted halves [left..mid] and [mid+1..right] into scratch space.
    for (std::size_t idx = left; idx <= right; ++idx) {
        buffer[idx] = arr[idx];
    }

    std::size_t i = left;
    std::size_t j = mid + 1;
    std::size_t k = left;

    while (i <= mid && j <= right) {
        ++result.comparisons;
        // Take from the left half whenever right is NOT strictly before left.
        // This guarantees stability when keys are equal.
        if (!shouldComeBefore(buffer[j], buffer[i])) {
            arr[k++] = std::move(buffer[i++]);
        } else {
            arr[k++] = std::move(buffer[j++]);
        }
    }

    while (i <= mid) {
        arr[k++] = std::move(buffer[i++]);
    }

    while (j <= right) {
        arr[k++] = std::move(buffer[j++]);
    }

    ++result.mergeOperations;
}

void mergeSortRecursive(
    std::vector<DeliveryRequest>& arr,
    std::vector<DeliveryRequest>& buffer,
    std::size_t left,
    std::size_t right,
    MergeSortResult& result
) {
    // Base case: 0 or 1 element is already sorted.
    if (left >= right) {
        return;
    }

    const std::size_t mid = left + (right - left) / 2;

    // Divide & Conquer: recursively sort left and right halves.
    mergeSortRecursive(arr, buffer, left, mid, result);
    mergeSortRecursive(arr, buffer, mid + 1, right, result);

    // Combine: merge the two sorted halves.
    mergeRanges(arr, buffer, left, mid, right, result);
}

} // namespace

bool shouldComeBefore(const DeliveryRequest& a, const DeliveryRequest& b) {
    if (a.deadline != b.deadline) {
        return a.deadline < b.deadline;
    }
    if (a.reward != b.reward) {
        return a.reward > b.reward;
    }
    return a.id < b.id;
}

MergeSortResult sortDeliveries(const std::vector<DeliveryRequest>& requests) {
    MergeSortResult result;
    result.sorted = requests;

    if (result.sorted.size() <= 1) {
        return result;
    }

    std::vector<DeliveryRequest> buffer(result.sorted.size());
    mergeSortRecursive(result.sorted, buffer, 0, result.sorted.size() - 1, result);
    return result;
}
