#include "Backtracking.hpp"

#include "Dijkstra.hpp"
#include <algorithm>
#include <unordered_map>
#include <unordered_set>

namespace {

struct CachedLeg {
    bool reachable = false;
    int travelTime = 0;
    int routeEnergy = 0;
};

struct SearchContext {
    std::vector<DeliveryRequest> items;
    // legCache[fromIdx][toItemIdx]:
    // fromIdx == 0 is courier.currentNode; fromIdx == i + 1 is items[i].destinationNode.
    std::vector<std::vector<CachedLeg>> legCache;
    int initialRemainingTime = 0;
    int initialRemainingBattery = 0;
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

void backtrackRecursive(
    const SearchContext& ctx,
    std::size_t fromIdx,
    int currentTime,
    int remainingTime,
    int remainingBattery,
    long long currentReward,
    long long remainingPossibleReward,
    std::vector<bool>& visited,
    std::vector<int>& currentSeq
) {
    ++ctx.result->recursiveCalls;

    if (isBetterSequence(currentReward, currentSeq, ctx.result->bestReward, ctx.result->bestSequence)) {
        ctx.result->bestReward = currentReward;
        ctx.result->bestSequence = currentSeq;
        ctx.result->totalTimeUsed = ctx.initialRemainingTime - remainingTime;
        ctx.result->totalEnergyUsed = ctx.initialRemainingBattery - remainingBattery;
    }

    // Safe branch-and-bound upper bound: strict '<' preserves equal-reward tie-breakers.
    if (currentReward + remainingPossibleReward < ctx.result->bestReward) {
        ++ctx.result->prunedBranches;
        return;
    }

    const std::size_t n = ctx.items.size();
    for (std::size_t i = 0; i < n; ++i) {
        if (visited[i]) {
            continue;
        }

        const DeliveryRequest& req = ctx.items[i];
        const CachedLeg& leg = ctx.legCache[fromIdx][i];
        if (!leg.reachable) {
            ++ctx.result->prunedBranches;
            continue;
        }

        // Overflow-safe travelTime + serviceTime validation.
        if (leg.travelTime < 0 || leg.travelTime > remainingTime) {
            ++ctx.result->prunedBranches;
            continue;
        }
        if (req.serviceTime > remainingTime - leg.travelTime) {
            ++ctx.result->prunedBranches;
            continue;
        }
        const int stepTime = leg.travelTime + req.serviceTime;

        // Absolute completion time check in long long (inclusive deadline).
        const long long completionTime =
            static_cast<long long>(currentTime) + static_cast<long long>(stepTime);
        if (completionTime > static_cast<long long>(req.deadline)) {
            ++ctx.result->prunedBranches;
            continue;
        }

        // Mandatory battery rule: route energy + request estimatedEnergy.
        const long long combinedEnergy =
            static_cast<long long>(leg.routeEnergy) + static_cast<long long>(req.estimatedEnergy);
        if (combinedEnergy > static_cast<long long>(remainingBattery)) {
            ++ctx.result->prunedBranches;
            continue;
        }

        visited[i] = true;
        currentSeq.push_back(req.id);

        backtrackRecursive(
            ctx,
            i + 1,
            static_cast<int>(completionTime),
            remainingTime - stepTime,
            remainingBattery - static_cast<int>(combinedEnergy),
            currentReward + static_cast<long long>(req.reward),
            remainingPossibleReward - static_cast<long long>(req.reward),
            visited,
            currentSeq
        );

        currentSeq.pop_back();
        visited[i] = false;
    }
}

} // namespace

BacktrackingResult searchFeasibleSequence(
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

    SearchContext ctx;
    ctx.items = candidates;
    // Sort by ID ascending so exploration and tie-breaking are deterministic.
    std::sort(ctx.items.begin(), ctx.items.end(), [](const DeliveryRequest& a, const DeliveryRequest& b) {
        return a.id < b.id;
    });

    const std::size_t n = ctx.items.size();
    ctx.legCache.assign(n + 1, std::vector<CachedLeg>(n));

    // Precompute shortest-time routes from courier.currentNode and each unique destination.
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
                ctx.legCache[fromIdx][j] = CachedLeg{
                    true,
                    dijkstra.dist[dstNode],
                    dijkstra.energyTo[dstNode]
                };
            }
        }
    }

    long long totalPossibleReward = 0;
    for (const DeliveryRequest& req : ctx.items) {
        totalPossibleReward += static_cast<long long>(req.reward);
    }

    ctx.initialRemainingTime = courier.remainingTime;
    ctx.initialRemainingBattery = courier.remainingBattery;
    ctx.result = &result;

    std::vector<bool> visited(n, false);
    std::vector<int> currentSeq;
    currentSeq.reserve(n);

    backtrackRecursive(
        ctx,
        0,
        courier.currentTime,
        courier.remainingTime,
        courier.remainingBattery,
        0,
        totalPossibleReward,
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

BacktrackingResult validateDpSubsetSequence(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& allRequests,
    const DpSubsetResult& dpResult,
    std::size_t maxCandidates
) {
    BacktrackingResult result;
    if (!dpResult.validInput) {
        result.validInput = false;
        result.note = "Cannot validate sequence because DP input/result is invalid.";
        return result;
    }

    std::unordered_map<int, const DeliveryRequest*> requestById;
    for (const DeliveryRequest& req : allRequests) {
        if (!requestById.emplace(req.id, &req).second) {
            result.validInput = false;
            result.note = "Duplicate delivery request ID in allRequests.";
            return result;
        }
    }

    std::unordered_set<int> selectedSeen;
    std::vector<DeliveryRequest> selectedRequests;
    selectedRequests.reserve(dpResult.selectedRequestIds.size());

    for (int id : dpResult.selectedRequestIds) {
        if (!selectedSeen.insert(id).second) {
            result.validInput = false;
            result.note = "Duplicate request ID in DP selectedRequestIds.";
            return result;
        }
        auto it = requestById.find(id);
        if (it == requestById.end()) {
            result.validInput = false;
            result.note = "DP selected request ID not found in allRequests.";
            return result;
        }
        selectedRequests.push_back(*it->second);
    }

    return searchFeasibleSequence(graph, courier, selectedRequests, maxCandidates);
}
