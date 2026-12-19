#include "DeliveryRequest.hpp"
#include "InsertionSort.hpp"
#include "MergeSort.hpp"

#include <algorithm>
#include <cassert>
#include <chrono>
#include <cstdint>
#include <iomanip>
#include <iostream>
#include <random>
#include <string>
#include <vector>

namespace {

constexpr unsigned int kRandomSeed = 42;
constexpr int kTrials = 9;

enum class DatasetPattern {
    Random,
    Sorted,
    ReverseSorted
};

std::string patternName(DatasetPattern pattern) {
    switch (pattern) {
        case DatasetPattern::Random:
            return "random";
        case DatasetPattern::Sorted:
            return "sorted";
        case DatasetPattern::ReverseSorted:
            return "reverse_sorted";
    }
    return "unknown";
}

std::vector<DeliveryRequest> generateDataset(std::size_t n, DatasetPattern pattern) {
    std::mt19937 rng(kRandomSeed);
    std::uniform_int_distribution<int> deadlineDist(5, 250);
    std::uniform_int_distribution<int> rewardDist(10, 200);
    std::uniform_int_distribution<int> destDist(0, 15);
    std::uniform_int_distribution<int> serviceDist(1, 5);
    std::uniform_int_distribution<int> energyDist(1, 20);

    std::vector<DeliveryRequest> data;
    data.reserve(n);
    for (std::size_t i = 0; i < n; ++i) {
        DeliveryRequest req;
        req.id = static_cast<int>(i + 1);
        req.pickupNode = -1;
        req.destinationNode = destDist(rng);
        req.reward = rewardDist(rng);
        req.deadline = deadlineDist(rng);
        req.serviceTime = serviceDist(rng);
        req.estimatedEnergy = energyDist(rng);
        req.status = DeliveryStatus::Pending;
        data.push_back(req);
    }

    if (pattern == DatasetPattern::Random) {
        std::shuffle(data.begin(), data.end(), rng);
        return data;
    }

    // Use existing MergeSort comparator to produce deterministic sorted/reverse datasets.
    std::vector<DeliveryRequest> ordered = sortDeliveries(data).sorted;
    if (pattern == DatasetPattern::ReverseSorted) {
        std::reverse(ordered.begin(), ordered.end());
    }
    return ordered;
}

bool verifyEquivalentOutputs(
    const std::vector<DeliveryRequest>& a,
    const std::vector<DeliveryRequest>& b
) {
    if (a.size() != b.size()) {
        return false;
    }
    for (std::size_t i = 0; i < a.size(); ++i) {
        if (a[i].id != b[i].id ||
            a[i].deadline != b[i].deadline ||
            a[i].reward != b[i].reward ||
            a[i].destinationNode != b[i].destinationNode ||
            a[i].serviceTime != b[i].serviceTime ||
            a[i].estimatedEnergy != b[i].estimatedEnergy ||
            a[i].status != b[i].status) {
            return false;
        }
    }
    return true;
}

int iterationsForSize(std::size_t n) {
    if (n <= 10) return 2000;
    if (n <= 100) return 300;
    if (n <= 1000) return 30;
    return 5;
}

template <typename SortFn>
double measureMedianMicroseconds(
    SortFn sortFn,
    const std::vector<DeliveryRequest>& input,
    int iterations,
    std::uint64_t& checksumSink
) {
    // Warm-up run
    auto warmup = sortFn(input);
    if (!warmup.sorted.empty()) {
        checksumSink += static_cast<std::uint64_t>(warmup.sorted.front().id);
    }

    std::vector<double> samplesUs;
    samplesUs.reserve(kTrials);

    for (int trial = 0; trial < kTrials; ++trial) {
        const auto start = std::chrono::steady_clock::now();
        for (int iter = 0; iter < iterations; ++iter) {
            auto res = sortFn(input);
            if (!res.sorted.empty()) {
                checksumSink += static_cast<std::uint64_t>(res.sorted.back().id) +
                                static_cast<std::uint64_t>(res.comparisons);
            }
        }
        const auto end = std::chrono::steady_clock::now();
        const double totalUs =
            std::chrono::duration<double, std::micro>(end - start).count();
        samplesUs.push_back(totalUs / static_cast<double>(iterations));
    }

    std::sort(samplesUs.begin(), samplesUs.end());
    return samplesUs[samplesUs.size() / 2];
}

} // namespace

int main() {
    const std::vector<std::size_t> sizes = {10, 100, 1000, 5000};
    const std::vector<DatasetPattern> patterns = {
        DatasetPattern::Random,
        DatasetPattern::Sorted,
        DatasetPattern::ReverseSorted,
    };

    std::uint64_t checksumSink = 0;

    std::cout << "Clockwork Courier — Merge Sort vs Insertion Sort Benchmark (seed="
              << kRandomSeed << ", trials=" << kTrials << ")\n";
    std::cout << "Insertion Sort elementMoves = key extraction + shifts + key placement "
              << "(excludes initial vector copy).\n";
    std::cout << "Merge Sort reports mergeOperations (no invented element-move counter).\n\n";

    std::cout << std::left
              << std::setw(15) << "Dataset"
              << std::setw(8) << "N"
              << std::setw(14) << "Merge(us)"
              << std::setw(16) << "Insertion(us)"
              << std::setw(13) << "MergeCmp"
              << std::setw(12) << "MergeOps"
              << std::setw(13) << "InsCmp"
              << std::setw(14) << "InsMoves"
              << "Match\n";
    std::cout << std::string(110, '-') << "\n";

    for (const DatasetPattern pattern : patterns) {
        for (const std::size_t n : sizes) {
            const std::vector<DeliveryRequest> input = generateDataset(n, pattern);

            const MergeSortResult mergeRes = sortDeliveries(input);
            const InsertionSortResult insRes = insertionSortDeliveries(input);
            const bool match = verifyEquivalentOutputs(mergeRes.sorted, insRes.sorted);
            assert(match);

            const int iters = iterationsForSize(n);
            const double mergeMedianUs =
                measureMedianMicroseconds(sortDeliveries, input, iters, checksumSink);
            const double insMedianUs =
                measureMedianMicroseconds(insertionSortDeliveries, input, iters, checksumSink);

            std::cout << std::left
                      << std::setw(15) << patternName(pattern)
                      << std::setw(8) << n
                      << std::setw(14) << std::fixed << std::setprecision(3) << mergeMedianUs
                      << std::setw(16) << std::fixed << std::setprecision(3) << insMedianUs
                      << std::setw(13) << mergeRes.comparisons
                      << std::setw(12) << mergeRes.mergeOperations
                      << std::setw(13) << insRes.comparisons
                      << std::setw(14) << insRes.elementMoves
                      << (match ? "PASS" : "FAIL") << "\n";
        }
    }

    std::cout << "\nBenchmark checksum sink: " << checksumSink << "\n";
    return 0;
}
