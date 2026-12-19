#include "Backtracking.hpp"
#include "DeliveryRequest.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include "UnprunedBacktracking.hpp"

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

enum class WorkloadRegime {
    PruningEffective,
    PruningLessEffective
};

std::string regimeName(WorkloadRegime regime) {
    switch (regime) {
        case WorkloadRegime::PruningEffective:
            return "pruning_effective";
        case WorkloadRegime::PruningLessEffective:
            return "pruning_less_effective";
    }
    return "unknown";
}

Graph buildBenchmarkGraph() {
    Graph g(8);
    g.addRoad(0, 1, 2, 1);
    g.addRoad(0, 2, 3, 2);
    g.addRoad(1, 3, 2, 1);
    g.addRoad(1, 4, 3, 2);
    g.addRoad(2, 4, 2, 1);
    g.addRoad(2, 5, 4, 2);
    g.addRoad(3, 6, 3, 2);
    g.addRoad(4, 7, 2, 1);
    g.addRoad(5, 7, 3, 2);
    g.addRoad(6, 7, 2, 1);
    return g;
}

CourierState buildCourier(WorkloadRegime regime) {
    if (regime == WorkloadRegime::PruningEffective) {
        return CourierState{0, 0, 28, 22, 0};
    }
    return CourierState{0, 0, 500, 500, 0};
}

std::vector<DeliveryRequest> generateCandidates(std::size_t n, WorkloadRegime regime) {
    std::mt19937 rng(kRandomSeed + static_cast<unsigned int>(n) * 17U);
    std::uniform_int_distribution<int> destDist(1, 7);
    std::uniform_int_distribution<int> rewardDist(20, 120);
    std::uniform_int_distribution<int> deadlineDist(10, 30);
    std::uniform_int_distribution<int> svcDist(1, 3);
    std::uniform_int_distribution<int> energyDist(2, 5);

    std::vector<DeliveryRequest> candidates;
    candidates.reserve(n);
    for (std::size_t i = 0; i < n; ++i) {
        DeliveryRequest req;
        req.id = static_cast<int>(i + 1);
        req.pickupNode = -1;
        req.destinationNode = destDist(rng);
        if (regime == WorkloadRegime::PruningEffective) {
            req.reward = rewardDist(rng);
            req.deadline = deadlineDist(rng);
            req.serviceTime = svcDist(rng);
            req.estimatedEnergy = energyDist(rng);
        } else {
            // Loose budgets + zero reward prevent both feasibility pruning and strict-< B&B.
            req.reward = 0;
            req.deadline = 500;
            req.serviceTime = 1;
            req.estimatedEnergy = 1;
        }
        req.status = DeliveryStatus::Pending;
        candidates.push_back(req);
    }
    return candidates;
}

int iterationsFor(std::size_t n, bool isUnpruned, WorkloadRegime regime) {
    if (!isUnpruned && regime == WorkloadRegime::PruningEffective) {
        return (n <= 5) ? 50 : 20;
    }
    if (n <= 3) return 200;
    if (n <= 5) return 50;
    if (n <= 7) return 5;
    return 1;
}

int trialsForSize(std::size_t n) {
    if (n <= 7) return 7;
    if (n == 8) return 5;
    return 3;
}

template <typename Fn>
double measureMedianMicroseconds(
    Fn fn,
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& candidates,
    int trials,
    int iterations,
    std::uint64_t& checksumSink
) {
    // Warm-up run
    auto warmup = fn(graph, courier, candidates, kHardMaxBacktrackCandidates);
    checksumSink += static_cast<std::uint64_t>(warmup.bestReward) +
                    static_cast<std::uint64_t>(warmup.recursiveCalls);

    std::vector<double> samplesUs;
    samplesUs.reserve(static_cast<std::size_t>(trials));

    for (int t = 0; t < trials; ++t) {
        const auto start = std::chrono::steady_clock::now();
        for (int iter = 0; iter < iterations; ++iter) {
            auto res = fn(graph, courier, candidates, kHardMaxBacktrackCandidates);
            checksumSink += static_cast<std::uint64_t>(res.bestReward) +
                            static_cast<std::uint64_t>(res.bestSequence.size());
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
    const std::vector<std::size_t> sizes = {3, 5, 7, 8, 9};
    const std::vector<WorkloadRegime> regimes = {
        WorkloadRegime::PruningEffective,
        WorkloadRegime::PruningLessEffective,
    };

    std::uint64_t checksumSink = 0;

    std::cout << "Clockwork Courier — Backtracking (Pruned vs Unpruned) Benchmark (seed="
              << kRandomSeed << ")\n";
    std::cout << "Note: recursiveCalls and prunedBranches are reported separately "
              << "(not equivalent work units).\n\n";

    std::cout << std::left
              << std::setw(24) << "Regime"
              << std::setw(4) << "N"
              << std::setw(13) << "Pruned(us)"
              << std::setw(14) << "Unpruned(us)"
              << std::setw(13) << "PrunedCalls"
              << std::setw(15) << "PrunedBranches"
              << std::setw(15) << "UnprunedCalls"
              << std::setw(8) << "Reward"
              << "Match\n";
    std::cout << std::string(112, '-') << "\n";

    for (const WorkloadRegime regime : regimes) {
        const CourierState courier = buildCourier(regime);
        for (const std::size_t n : sizes) {
            const std::vector<DeliveryRequest> candidates = generateCandidates(n, regime);

            const BacktrackingResult prunedRes =
                searchFeasibleSequence(graph, courier, candidates);
            const BacktrackingResult unprunedRes =
                searchFeasibleSequenceUnpruned(graph, courier, candidates);

            const bool match =
                prunedRes.validInput &&
                unprunedRes.validInput &&
                prunedRes.feasible == unprunedRes.feasible &&
                prunedRes.fullSetFeasible == unprunedRes.fullSetFeasible &&
                prunedRes.bestReward == unprunedRes.bestReward &&
                prunedRes.bestSequence == unprunedRes.bestSequence &&
                prunedRes.totalTimeUsed == unprunedRes.totalTimeUsed &&
                prunedRes.totalEnergyUsed == unprunedRes.totalEnergyUsed &&
                unprunedRes.prunedBranches == 0;
            assert(match);

            const int trials = trialsForSize(n);
            const double prunedMedianUs = measureMedianMicroseconds(
                searchFeasibleSequence,
                graph,
                courier,
                candidates,
                trials,
                iterationsFor(n, false, regime),
                checksumSink
            );
            const double unprunedMedianUs = measureMedianMicroseconds(
                searchFeasibleSequenceUnpruned,
                graph,
                courier,
                candidates,
                trials,
                iterationsFor(n, true, regime),
                checksumSink
            );

            std::cout << std::left
                      << std::setw(24) << regimeName(regime)
                      << std::setw(4) << n
                      << std::setw(13) << std::fixed << std::setprecision(2) << prunedMedianUs
                      << std::setw(14) << std::fixed << std::setprecision(2) << unprunedMedianUs
                      << std::setw(13) << prunedRes.recursiveCalls
                      << std::setw(15) << prunedRes.prunedBranches
                      << std::setw(15) << unprunedRes.recursiveCalls
                      << std::setw(8) << prunedRes.bestReward
                      << (match ? "PASS" : "FAIL") << "\n";
        }
    }

    std::cout << "\nBenchmark checksum sink: " << checksumSink << "\n";
    return 0;
}
