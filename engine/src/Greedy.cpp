#include "Greedy.hpp"

#include "Dijkstra.hpp"
#include <algorithm>
#include <cmath>
#include <sstream>

namespace {

constexpr double kScoreEpsilon = 1e-9;

double computePriorityScore(
    const DeliveryRequest& req,
    int currentTime,
    int totalTime,
    int totalEnergy,
    double energyWeight
) {
    const int slackToDeadline = std::max(0, req.deadline - currentTime);
    const double urgency = 1.0 + 1.0 / (1.0 + static_cast<double>(slackToDeadline));
    const double weightedCost =
        static_cast<double>(totalTime) + energyWeight * static_cast<double>(totalEnergy);
    return (static_cast<double>(req.reward) * urgency) / std::max(1.0, weightedCost);
}

bool isBetterCandidate(
    double candScore,
    const DeliveryRequest& cand,
    double bestScore,
    const DeliveryRequest& best
) {
    if (candScore > bestScore + kScoreEpsilon) {
        return true;
    }
    if (std::abs(candScore - bestScore) <= kScoreEpsilon) {
        if (cand.deadline != best.deadline) {
            return cand.deadline < best.deadline;
        }
        if (cand.reward != best.reward) {
            return cand.reward > best.reward;
        }
        return cand.id < best.id;
    }
    return false;
}

std::vector<int> reconstructPath(const DijkstraResult& dijkstra, int source, int destination) {
    std::vector<int> path;
    for (int v = destination; v != -1; v = dijkstra.parent[v]) {
        path.push_back(v);
    }
    std::reverse(path.begin(), path.end());
    if (path.empty() || path.front() != source) {
        return {};
    }
    return path;
}

} // namespace

GreedyRecommendation recommendNextDelivery(
    const Graph& graph,
    const CourierState& courier,
    const std::vector<DeliveryRequest>& requests,
    double energyWeight
) {
    GreedyRecommendation result;
    result.inspectedCount = static_cast<int>(requests.size());

    if (requests.empty()) {
        result.reason = "No delivery requests are available.";
        return result;
    }

    if (energyWeight < 0.0) {
        energyWeight = 0.0;
    }

    // Run Dijkstra once from the courier's current location and reuse distances for all requests.
    const DijkstraResult dijkstra = runDijkstra(graph, courier.currentNode);
    if (!dijkstra.validSource) {
        result.reason = "Courier current location is not a valid vertex in the city graph.";
        return result;
    }

    bool foundAny = false;
    DeliveryRequest bestReq{};
    double bestScore = -1.0;
    int bestTravelTime = 0;
    int bestTotalTime = 0;
    int bestEnergy = 0;

    for (const DeliveryRequest& req : requests) {
        if (req.status != DeliveryStatus::Pending) {
            continue;
        }
        if (!graph.isValidVertex(req.destinationNode) || req.serviceTime < 0) {
            continue;
        }

        const int travelTime = dijkstra.dist[req.destinationNode];
        if (travelTime == -1) {
            continue; // Destination is unreachable over currently open roads.
        }

        const int totalTime = travelTime + req.serviceTime;
        const int totalEnergy = dijkstra.energyTo[req.destinationNode];

        if (totalTime > courier.remainingTime) {
            continue;
        }
        if (totalEnergy > courier.remainingBattery) {
            continue;
        }
        if (courier.currentTime + totalTime > req.deadline) {
            continue;
        }

        ++result.feasibleCount;

        const double score = computePriorityScore(
            req, courier.currentTime, totalTime, totalEnergy, energyWeight
        );

        if (!foundAny || isBetterCandidate(score, req, bestScore, bestReq)) {
            foundAny = true;
            bestReq = req;
            bestScore = score;
            bestTravelTime = travelTime;
            bestTotalTime = totalTime;
            bestEnergy = totalEnergy;
        }
    }

    if (!foundAny) {
        result.reason =
            "No pending delivery satisfies reachability, deadline, time, and battery constraints.";
        return result;
    }

    result.hasRecommendation = true;
    result.recommendedRequestId = bestReq.id;
    result.priorityScore = bestScore;
    result.estimatedTravelTime = bestTravelTime;
    result.estimatedTotalTime = bestTotalTime;
    result.estimatedEnergy = bestEnergy;
    result.route.reachable = true;
    result.route.totalTravelTime = bestTravelTime;
    result.route.totalEnergy = bestEnergy;
    result.route.path = reconstructPath(dijkstra, courier.currentNode, bestReq.destinationNode);

    std::ostringstream oss;
    oss << "Selected request #" << bestReq.id << " (reward " << bestReq.reward
        << ", deadline " << bestReq.deadline << ", totalTime " << bestTotalTime
        << ", energy " << bestEnergy << ") with priority score " << bestScore << ".";
    result.reason = oss.str();
    return result;
}
