#include "ExhaustiveSubset.hpp"

#include "Dijkstra.hpp"
#include <algorithm>
#include <cstdint>
#include <unordered_set>

namespace {

struct ExhaustiveCandidate {
    int id = 0;
    int reward = 0;
    int timeCost = 0;
    int energyCost = 0;
};

} // namespace

ExhaustiveSubsetResult selectCandidateSubsetExhaustive(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests
) {
    ExhaustiveSubsetResult result;

    if (courier.remainingTime < 0 || courier.remainingBattery < 0) {
        result.validInput = false;
        result.note = "Courier remainingTime and remainingBattery must be non-negative.";
        return result;
    }

    if (requests.empty()) {
        result.note = "Candidate subset is empty (no delivery requests provided).";
        return result;
    }

    // Validate request IDs and non-negative fixed costs across all input requests.
    std::unordered_set<int> seenIds;
    for (const DeliveryRequest& req : requests) {
        if (!seenIds.insert(req.id).second) {
            result.validInput = false;
            result.note = "Duplicate delivery request ID detected.";
            return result;
        }
        if (req.reward < 0 || req.serviceTime < 0 || req.estimatedEnergy < 0) {
            result.validInput = false;
            result.note = "Delivery reward, serviceTime, and estimatedEnergy must be non-negative.";
            return result;
        }
    }

    const DijkstraResult dijkstra = runDijkstra(graph, courier.currentNode);
    if (!dijkstra.validSource) {
        result.validInput = false;
        result.note = "Courier currentNode is not a valid vertex in the city graph.";
        return result;
    }

    const int T = courier.remainingTime;
    const int B = courier.remainingBattery;

    // Filter to eligible pending requests that individually fit within T and B.
    std::vector<ExhaustiveCandidate> items;
    for (const DeliveryRequest& req : requests) {
        if (req.status != DeliveryStatus::Pending) {
            continue;
        }
        if (!graph.isValidVertex(req.destinationNode)) {
            continue;
        }
        const int travelTime = dijkstra.dist[req.destinationNode];
        if (travelTime == -1) {
            continue;
        }

        if (travelTime > T || req.serviceTime > T - travelTime) {
            continue;
        }
        const int timeCost = travelTime + req.serviceTime;
        const int energyCost = req.estimatedEnergy;
        if (energyCost > B) {
            continue;
        }

        items.push_back(ExhaustiveCandidate{req.id, req.reward, timeCost, energyCost});
    }

    // Sort by ID ascending so bitmask order matches DP item order.
    std::sort(items.begin(), items.end(), [](const ExhaustiveCandidate& a, const ExhaustiveCandidate& b) {
        return a.id < b.id;
    });

    result.eligibleCount = static_cast<int>(items.size());
    if (items.empty()) {
        result.note = "No pending delivery fits within remaining time and battery budgets.";
        return result;
    }

    const std::size_t R = items.size();
    if (R > kMaxExhaustiveCandidates) {
        result.validInput = false;
        result.note = "Eligible candidate count exceeds exhaustive search limit (22).";
        return result;
    }

    const std::uint64_t totalSubsets = (std::uint64_t{1} << R);
    const long long T64 = static_cast<long long>(T);
    const long long B64 = static_cast<long long>(B);

    std::vector<long long> subReward(totalSubsets, 0);
    std::vector<long long> subTime(totalSubsets, 0);
    std::vector<long long> subEnergy(totalSubsets, 0);

    // Evaluate empty subset (mask = 0).
    long long bestReward = 0;
    std::uint64_t bestMask = 0;
    result.subsetsEvaluated = 1;

    // Incremental subset evaluation in strictly ascending mask order [1, 2^R - 1].
    //
    // Tie-breaking equivalence with DP:
    // DP processes items sorted by ID ascending and uses strict '>' (include > exclude),
    // so it never includes a higher-ID item when an earlier prefix already achieves the
    // same reward (and never includes zero-reward items). In ascending mask order, any
    // subset avoiding higher-ID items has a strictly smaller mask, so updating bestMask
    // only on strict (subReward[mask] > bestReward) produces the exact same subset as DP.
    for (std::size_t i = 0; i < R; ++i) {
        const std::uint64_t bit = (std::uint64_t{1} << i);
        const ExhaustiveCandidate& item = items[i];
        for (std::uint64_t prev = 0; prev < bit; ++prev) {
            const std::uint64_t mask = bit | prev;
            subReward[mask] = subReward[prev] + static_cast<long long>(item.reward);
            subTime[mask] = subTime[prev] + static_cast<long long>(item.timeCost);
            subEnergy[mask] = subEnergy[prev] + static_cast<long long>(item.energyCost);
            ++result.subsetsEvaluated;

            if (subTime[mask] <= T64 && subEnergy[mask] <= B64 && subReward[mask] > bestReward) {
                bestReward = subReward[mask];
                bestMask = mask;
            }
        }
    }

    result.maximumReward = bestReward;
    result.totalEstimatedTime = static_cast<int>(subTime[bestMask]);
    result.totalEstimatedEnergy = static_cast<int>(subEnergy[bestMask]);

    for (std::size_t i = 0; i < R; ++i) {
        if ((bestMask & (std::uint64_t{1} << i)) != 0) {
            result.selectedRequestIds.push_back(items[i].id);
        }
    }

    result.note =
        "Optimal candidate subset found by exhaustive 2^R enumeration under fixed-cost model.";
    return result;
}
