#include "DeliveryRequest.hpp"
#include "DynamicProgramming.hpp"
#include "ExhaustiveSubset.hpp"
#include "GameState.hpp"
#include "Graph.hpp"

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
constexpr int kBudgetTime = 60;
constexpr int kBudgetBattery = 45;

Graph buildBenchmarkGraph() {
    Graph g(10);
    g.addRoad(0, 1, 2, 1);
    g.addRoad(0, 2, 3, 2);
    g.addRoad(1, 3, 3, 2);
    g.addRoad(1, 4, 4, 2);
    g.addRoad(2, 4, 2, 1);
    g.addRoad(2, 5, 4, 3);
    g.addRoad(3, 6, 3, 2);
    g.addRoad(4, 7, 3, 2);
    g.addRoad(5, 8, 2, 1);
    g.addRoad(6, 9, 4, 2);
    g.addRoad(7, 9, 3, 2);
    g.addRoad(8, 9, 4, 3);
    return g;
}

std::vector<DeliveryRequest> generateRequests(std::size_t n) {
    std::mt19937 rng(kRandomSeed + static_cast<unsigned int>(n));
    std::uniform_int_distribution<int> destDist(1, 9);
    std::uniform_int_distribution<int> rewardDist(15, 120);
    std::uniform_int_distribution<int> svcDist(1, 4);
    std::uniform_int_distribution<int> energyDist(2, 9);

    std::vector<DeliveryRequest> requests;
    requests.reserve(n);
    for (std::size_t i = 0; i < n; ++i) {
        DeliveryRequest req;
        req.id = static_cast<int>(i + 1);
        req.pickupNode = -1;
        req.destinationNode = destDist(rng);
        req.reward = rewardDist(rng);
        req.deadline = 200;
        req.serviceTime = svcDist(rng);
        req.estimatedEnergy = energyDist(rng);
        req.status = DeliveryStatus::Pending;
        requests.push_back(req);
    }
    return requests;
}

int dpIterationsForSize(std::size_t n) {
    if (n <= 10) return 50;
    if (n <= 18) return 20;
    return 10;
}

int exhaustiveIterationsForSize(std::size_t n) {
    if (n <= 10) return 200;
    if (n <= 14) return 40;
    if (n <= 18) return 5;
    return 1;
}

int exhaustiveTrialsForSize(std::size_t n) {
    if (n <= 18) return 7;
    return 5;
}

template <typename Fn>
double measureMedianMicroseconds(
    Fn fn,
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests,
    int trials,
    int iterations,
    std::uint64_t& checksumSink
) {
    // Warm-up run
    auto warmup = fn(graph, courier, requests);
    checksumSink += static_cast<std::uint64_t>(warmup.maximumReward);

    std::vector<double> samplesUs;
    samplesUs.reserve(static_cast<std::size_t>(trials));

    for (int t = 0; t < trials; ++t) {
        const auto start = std::chrono::steady_clock::now();
        for (int iter = 0; iter < iterations; ++iter) {
            auto res = fn(graph, courier, requests);
            checksumSink += static_cast<std::uint64_t>(res.maximumReward) +
                            static_cast<std::uint64_t>(res.selectedRequestIds.size());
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
    const Graph graph = buildBenchmarkGraph();
    const CourierState courier{0, 0, kBudgetTime, kBudgetBattery, 0};
    const std::vector<std::size_t> sizes = {5, 10, 14, 18, 20, 22};

    std::uint64_t checksumSink = 0;

    std::cout << "Clockwork Courier — DP vs Exhaustive Subset Search Benchmark "
              << "(seed=" << kRandomSeed << ", T=" << kBudgetTime << ", B=" << kBudgetBattery << ")\n";
    std::cout << "Note: DpStates (DP table transitions) and ExhSubsets (2^R subsets evaluated) "
              << "measure distinct algorithm work.\n\n";

    std::cout << std::left
              << std::setw(5) << "N"
              << std::setw(13) << "DP(us)"
              << std::setw(14) << "Exh(us)"
              << std::setw(9) << "DPRew"
              << std::setw(9) << "ExhRew"
              << std::setw(11) << "DpStates"
              << std::setw(12) << "ExhSubsets"
              << std::setw(7) << "SelSz"
              << "Match\n";
    std::cout << std::string(86, '-') << "\n";

    for (const std::size_t n : sizes) {
        const std::vector<DeliveryRequest> requests = generateRequests(n);

        // Verify full-result equivalence and capacity compliance before timing.
        const DpSubsetResult dpRes = selectCandidateSubset(graph, courier, requests);
        const ExhaustiveSubsetResult exRes = selectCandidateSubsetExhaustive(graph, courier, requests);

        const bool match =
            dpRes.validInput &&
            exRes.validInput &&
            dpRes.eligibleCount == static_cast<int>(n) &&
            exRes.eligibleCount == static_cast<int>(n) &&
            dpRes.maximumReward == exRes.maximumReward &&
            dpRes.selectedRequestIds == exRes.selectedRequestIds &&
            dpRes.totalEstimatedTime == exRes.totalEstimatedTime &&
            dpRes.totalEstimatedEnergy == exRes.totalEstimatedEnergy &&
            dpRes.totalEstimatedTime <= kBudgetTime &&
            dpRes.totalEstimatedEnergy <= kBudgetBattery;
        assert(match);

        const double dpMedianUs = measureMedianMicroseconds(
            selectCandidateSubset,
            graph,
            courier,
            requests,
            7,
            dpIterationsForSize(n),
            checksumSink
        );
        const double exhMedianUs = measureMedianMicroseconds(
            selectCandidateSubsetExhaustive,
            graph,
            courier,
            requests,
            exhaustiveTrialsForSize(n),
            exhaustiveIterationsForSize(n),
            checksumSink
        );

        std::cout << std::left
                  << std::setw(5) << n
                  << std::setw(13) << std::fixed << std::setprecision(2) << dpMedianUs
                  << std::setw(14) << std::fixed << std::setprecision(2) << exhMedianUs
                  << std::setw(9) << dpRes.maximumReward
                  << std::setw(9) << exRes.maximumReward
                  << std::setw(11) << dpRes.statesEvaluated
                  << std::setw(12) << exRes.subsetsEvaluated
                  << std::setw(7) << dpRes.selectedRequestIds.size()
                  << (match ? "PASS" : "FAIL") << "\n";
    }

    std::cout << "\nBenchmark checksum sink: " << checksumSink << "\n";
    return 0;
}
