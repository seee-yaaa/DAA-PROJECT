#include "UnprunedBacktracking.hpp"

#include "Dijkstra.hpp"
#include <algorithm>
#include <unordered_map>
#include <unordered_set>

namespace {

struct UnprunedLeg {
    bool reachable = false;
    int travelTime = 0;
    int routeEnergy = 0;
};

struct UnprunedContext {
    std::vector<DeliveryRequest> items;
    // legCache[fromIdx][toItemIdx]:
    // fromIdx == 0 is courier.currentNode; fromIdx == i + 1 is items[i].destinationNode.
    std::vector<std::vector<UnprunedLeg>> legCache;
    long long initialRemainingTime = 0;
    long long initialRemainingBattery = 0;
    BacktrackingResult* result = nullptr;
};

bool isBetterSequence(
    long long candReward,
    const std::vector<int>& candSeq,
    long long bestReward,
    const std::vector<int>& bestSeq
) {
    if (candReward != bestReward) {
        return candReward > bestReward;
    }
    if (candSeq.size() != bestSeq.size()) {
        return candSeq.size() < bestSeq.size();
    }
    return candSeq < bestSeq;
}

void unprunedRecursive(
    const UnprunedContext& ctx,
    std::size_t fromIdx,
    bool prefixFeasible,
    long long elapsedTime,
    long long usedTime,
    long long usedEnergy,
    long long currentReward,
    std::vector<bool>& visited,
    std::vector<int>& currentSeq
) {
    ++ctx.result->recursiveCalls;

    if (prefixFeasible &&
        isBetterSequence(currentReward, currentSeq, ctx.result->bestReward, ctx.result->bestSequence)) {
        ctx.result->bestReward = currentReward;
        ctx.result->bestSequence = currentSeq;
        ctx.result->totalTimeUsed = static_cast<int>(usedTime);
        ctx.result->totalEnergyUsed = static_cast<int>(usedEnergy);
    }

    const std::size_t n = ctx.items.size();
    for (std::size_t i = 0; i < n; ++i) {
        if (visited[i]) {
            continue;
        }

        const DeliveryRequest& req = ctx.items[i];
        const UnprunedLeg& leg = ctx.legCache[fromIdx][i];

        bool nextFeasible = prefixFeasible;
        long long nextElapsedTime = elapsedTime;
        long long nextUsedTime = usedTime;
        long long nextUsedEnergy = usedEnergy;

        if (nextFeasible) {
            if (!leg.reachable || leg.travelTime < 0) {
                nextFeasible = false;
            } else {
                const long long stepTime =
                    static_cast<long long>(leg.travelTime) + static_cast<long long>(req.serviceTime);
                const long long stepEnergy =
                    static_cast<long long>(leg.routeEnergy) + static_cast<long long>(req.estimatedEnergy);

                nextUsedTime += stepTime;
                nextElapsedTime += stepTime;
                nextUsedEnergy += stepEnergy;

                if (nextUsedTime > ctx.initialRemainingTime ||
                    nextElapsedTime > static_cast<long long>(req.deadline) ||
                    nextUsedEnergy > ctx.initialRemainingBattery) {
                    nextFeasible = false;
                }
            }
        }

        visited[i] = true;
        currentSeq.push_back(req.id);

        unprunedRecursive(
            ctx,
            i + 1,
            nextFeasible,
            nextElapsedTime,
            nextUsedTime,
            nextUsedEnergy,
            currentReward + static_cast<long long>(req.reward),
            visited,
            currentSeq
        );

        currentSeq.pop_back();
        visited[i] = false;
    }
}

} // namespace

BacktrackingResult searchFeasibleSequenceUnpruned(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& candidates,
    std::size_t maxCandidates
) {
    BacktrackingResult result;

    const std::size_t effectiveLimit = std::min(maxCandidates, kHardMaxBacktrackCandidates);
    if (candidates.size() > effectiveLimit) {
        result.validInput = false;
        result.note = "Candidate count exceeds maximum allowed limit for backtracking.";
        return result;
    }

    if (courier.remainingTime < 0 || courier.remainingBattery < 0) {
        result.validInput = false;
        result.note = "Courier remainingTime and remainingBattery must be non-negative.";
        return result;
    }

    if (!graph.isValidVertex(courier.currentNode)) {
        result.validInput = false;
        result.note = "Courier currentNode is not a valid vertex in the city graph.";
        return result;
    }

    std::unordered_set<int> seenIds;
    for (const DeliveryRequest& req : candidates) {
        if (!seenIds.insert(req.id).second) {
            result.validInput = false;
            result.note = "Duplicate delivery request ID in backtracking candidates.";
            return result;
        }
        if (req.reward < 0 || req.serviceTime < 0 || req.estimatedEnergy < 0) {
            result.validInput = false;
            result.note = "Delivery reward, serviceTime, and estimatedEnergy must be non-negative.";
            return result;
        }
        if (req.status != DeliveryStatus::Pending) {
            result.validInput = false;
            result.note = "All backtracking candidates must have Pending status.";
            return result;
        }
        if (!graph.isValidVertex(req.destinationNode)) {
            result.validInput = false;
            result.note = "Candidate contains an invalid destinationNode.";
            return result;
        }
    }

    if (candidates.empty()) {
        result.feasible = true;
        result.fullSetFeasible = true;
        result.note = "Empty candidate set; empty sequence is trivially feasible.";
        return result;
    }

    UnprunedContext ctx;
    ctx.items = candidates;
    std::sort(ctx.items.begin(), ctx.items.end(), [](const DeliveryRequest& a, const DeliveryRequest& b) {
        return a.id < b.id;
    });

    const std::size_t n = ctx.items.size();
    ctx.legCache.assign(n + 1, std::vector<UnprunedLeg>(n));

    std::unordered_map<int, DijkstraResult> dijkstraBySource;
    auto getDijkstraFrom = [&](int sourceNode) -> const DijkstraResult& {
        auto it = dijkstraBySource.find(sourceNode);
        if (it != dijkstraBySource.end()) {
            return it->second;
        }
        auto inserted = dijkstraBySource.emplace(sourceNode, runDijkstra(graph, sourceNode));
        return inserted.first->second;
    };

    for (std::size_t fromIdx = 0; fromIdx <= n; ++fromIdx) {
        const int srcNode =
            (fromIdx == 0) ? courier.currentNode : ctx.items[fromIdx - 1].destinationNode;
        const DijkstraResult& dijkstra = getDijkstraFrom(srcNode);

        for (std::size_t j = 0; j < n; ++j) {
            const int dstNode = ctx.items[j].destinationNode;
            if (dijkstra.validSource && dijkstra.dist[dstNode] != -1) {
                ctx.legCache[fromIdx][j] = UnprunedLeg{
                    true,
                    dijkstra.dist[dstNode],
                    dijkstra.energyTo[dstNode]
                };
            }
        }
    }

    ctx.initialRemainingTime = static_cast<long long>(courier.remainingTime);
    ctx.initialRemainingBattery = static_cast<long long>(courier.remainingBattery);
    ctx.result = &result;

    std::vector<bool> visited(n, false);
    std::vector<int> currentSeq;
    currentSeq.reserve(n);

    unprunedRecursive(
        ctx,
        0,
        true,
        static_cast<long long>(courier.currentTime),
        0,
        0,
        0,
        visited,
        currentSeq
    );

    result.feasible = !result.bestSequence.empty();
    result.fullSetFeasible = (result.bestSequence.size() == n);

    if (!result.feasible) {
        result.note = "No feasible non-empty delivery sequence satisfies route, deadline, time, and battery constraints.";
    } else if (result.fullSetFeasible) {
        result.note = "Found a feasible sequence covering the entire candidate set.";
    } else {
        result.note = "Full candidate set infeasible; retained best feasible partial sequence.";
    }

    return result;
}
