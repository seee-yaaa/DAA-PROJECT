#include "DynamicProgramming.hpp"

#include "Dijkstra.hpp"
#include <algorithm>
#include <unordered_set>

namespace {

constexpr std::size_t kMaxDpStates = 5000000;

struct DpCandidate {
    int id = 0;
    int reward = 0;
    int timeCost = 0;
    int energyCost = 0;
};

} // namespace

DpSubsetResult selectCandidateSubset(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests
) {
    DpSubsetResult result;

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
    std::vector<DpCandidate> items;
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

        items.push_back(DpCandidate{req.id, req.reward, timeCost, energyCost});
    }

    // Sort by ID ascending so DP selection and tie-breaking are order-independent.
    std::sort(items.begin(), items.end(), [](const DpCandidate& a, const DpCandidate& b) {
        return a.id < b.id;
    });

    result.eligibleCount = static_cast<int>(items.size());
    if (items.empty()) {
        result.note = "No pending delivery fits within remaining time and battery budgets.";
        return result;
    }

    const std::size_t bDim = static_cast<std::size_t>(B) + 1;
    const std::size_t tDim = static_cast<std::size_t>(T) + 1;
    if (tDim > kMaxDpStates / bDim) {
        result.validInput = false;
        result.note = "DP state space exceeds safe memory limit; reduce capacity scale.";
        return result;
    }
    const std::size_t strideB = bDim;
    const std::size_t strideT = tDim * strideB;

    const std::size_t R = items.size();
    // Equivalent to (R + 1) > kMaxDpStates / strideT without overflowing R + 1.
    if (R >= kMaxDpStates / strideT) {
        result.validInput = false;
        result.note = "DP state space exceeds safe memory limit; reduce capacity scale.";
        return result;
    }

    const std::size_t totalStates = (R + 1) * strideT;
    std::vector<long long> dp(totalStates, 0);

    auto at = [&](std::size_t i, int t, int b) -> long long& {
        return dp[i * strideT + static_cast<std::size_t>(t) * strideB + static_cast<std::size_t>(b)];
    };

    for (std::size_t i = 1; i <= R; ++i) {
        const DpCandidate& item = items[i - 1];
        for (int t = 0; t <= T; ++t) {
            for (int b = 0; b <= B; ++b) {
                long long best = at(i - 1, t, b);
                if (item.timeCost <= t && item.energyCost <= b) {
                    const long long includeVal =
                        static_cast<long long>(item.reward) +
                        at(i - 1, t - item.timeCost, b - item.energyCost);
                    // Strict '>' prefers excluding on equal reward (smaller subset / less cost).
                    if (includeVal > best) {
                        best = includeVal;
                    }
                }
                at(i, t, b) = best;
                ++result.statesEvaluated;
            }
        }
    }

    result.maximumReward = at(R, T, B);

    // Reconstruct selected candidate subset from DP[R][T][B] back to DP[0].
    int remT = T;
    int remB = B;
    for (std::size_t i = R; i >= 1; --i) {
        if (at(i, remT, remB) != at(i - 1, remT, remB)) {
            const DpCandidate& item = items[i - 1];
            result.selectedRequestIds.push_back(item.id);
            result.totalEstimatedTime += item.timeCost;
            result.totalEstimatedEnergy += item.energyCost;
            remT -= item.timeCost;
            remB -= item.energyCost;
        }
    }

    std::reverse(result.selectedRequestIds.begin(), result.selectedRequestIds.end());
    result.note =
        "Candidate subset computed under fixed-cost 2-resource 0/1 knapsack model "
        "(order-dependent routing and deadlines must be validated separately).";
    return result;
}
