#pragma once

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <stdexcept>
#include <string>
#include <unordered_map>
#include <unordered_set>
#include <vector>

#include "include/nlohmann/json.hpp"

namespace daa {

using json = nlohmann::json;

constexpr long long INF_COST = 1000000000000LL;
constexpr int MAX_BACKTRACK_STATES = 50000;
constexpr int MAX_TIME_LEFT = 10000;
constexpr int MAX_EDGE_WEIGHT = 1000000;
constexpr int MAX_DELIVERY_VALUE = 1000000000;
constexpr std::size_t MAX_NODES = 200;
constexpr std::size_t MAX_ROADS = 2000;
constexpr std::size_t MAX_DELIVERIES = 200;

struct CityNode {
    int id;
    std::string type;
};

struct RoadEdge {
    std::string id;
    int fromId;
    int toId;
    int fromIdx;
    int toIdx;
    int baseTime;
    int baseBattery;
};

struct Delivery {
    std::string id;
    int nodeId;
    int nodeIdx;
    int reward;
    int deadline;
};

template <typename T, typename Compare>
class MinHeap {
private:
    std::vector<T> data;
    Compare comp;

    void heapifyUp(int idx) {
        while (idx > 0) {
            int parent = (idx - 1) / 2;
            if (comp(data[idx], data[parent])) {
                std::swap(data[idx], data[parent]);
                idx = parent;
            } else {
                break;
            }
        }
    }

    void heapifyDown(int idx) {
        int n = static_cast<int>(data.size());
        while (true) {
            int smallest = idx;
            int left = 2 * idx + 1;
            int right = 2 * idx + 2;
            if (left < n && comp(data[left], data[smallest])) smallest = left;
            if (right < n && comp(data[right], data[smallest])) smallest = right;
            if (smallest != idx) {
                std::swap(data[idx], data[smallest]);
                idx = smallest;
            } else {
                break;
            }
        }
    }

public:
    explicit MinHeap(Compare c = Compare{}) : comp(c) {}

    bool empty() const { return data.empty(); }
    int size() const { return static_cast<int>(data.size()); }

    const T& peek() const {
        if (data.empty()) throw std::out_of_range("MinHeap is empty");
        return data[0];
    }

    void push(const T& val) {
        data.push_back(val);
        heapifyUp(static_cast<int>(data.size()) - 1);
    }

    T pop() {
        if (data.empty()) throw std::out_of_range("MinHeap is empty");
        T top = data[0];
        data[0] = data.back();
        data.pop_back();
        if (!data.empty()) heapifyDown(0);
        return top;
    }
};

// Divide & Conquer: Merge Sort deliveries by earliest deadline (tie-break: higher reward)
inline void mergeDeliveries(std::vector<Delivery>& arr, int l, int m, int r) {
    std::vector<Delivery> left(arr.begin() + l, arr.begin() + m + 1);
    std::vector<Delivery> right(arr.begin() + m + 1, arr.begin() + r + 1);
    int i = 0, j = 0, k = l;
    while (i < static_cast<int>(left.size()) && j < static_cast<int>(right.size())) {
        if (left[i].deadline < right[j].deadline ||
            (left[i].deadline == right[j].deadline && left[i].reward > right[j].reward)) {
            arr[k++] = left[i++];
        } else {
            arr[k++] = right[j++];
        }
    }
    while (i < static_cast<int>(left.size())) arr[k++] = left[i++];
    while (j < static_cast<int>(right.size())) arr[k++] = right[j++];
}

inline void mergeSortDeliveries(std::vector<Delivery>& arr, int l, int r) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    mergeSortDeliveries(arr, l, m);
    mergeSortDeliveries(arr, m + 1, r);
    mergeDeliveries(arr, l, m, r);
}

struct FloydResult {
    std::vector<std::vector<long long>> dist;
    std::vector<std::vector<long long>> bat;
    std::vector<std::vector<int>> nextNodeIdx;
    std::vector<std::vector<std::string>> nextRoadId;
};

inline FloydResult computeFloydWarshall(
    int numNodes,
    const std::vector<RoadEdge>& roads,
    const std::unordered_set<std::string>& blockedRoads,
    const std::unordered_set<std::string>& trafficRoads
) {
    FloydResult res;
    res.dist.assign(numNodes, std::vector<long long>(numNodes, INF_COST));
    res.bat.assign(numNodes, std::vector<long long>(numNodes, INF_COST));
    res.nextNodeIdx.assign(numNodes, std::vector<int>(numNodes, -1));
    res.nextRoadId.assign(numNodes, std::vector<std::string>(numNodes, ""));

    for (int i = 0; i < numNodes; i++) {
        res.dist[i][i] = 0;
        res.bat[i][i] = 0;
        res.nextNodeIdx[i][i] = i;
    }

    for (const auto& r : roads) {
        if (blockedRoads.count(r.id)) continue;
        const bool isTraffic = trafficRoads.count(r.id) > 0;
        const long long timeCost = static_cast<long long>(r.baseTime) * (isTraffic ? 2LL : 1LL);
        const long long batCost = isTraffic
            ? std::llround(static_cast<double>(r.baseBattery) * 1.5)
            : static_cast<long long>(r.baseBattery);

        if (timeCost < res.dist[r.fromIdx][r.toIdx]) {
            res.dist[r.fromIdx][r.toIdx] = timeCost;
            res.bat[r.fromIdx][r.toIdx] = batCost;
            res.nextNodeIdx[r.fromIdx][r.toIdx] = r.toIdx;
            res.nextRoadId[r.fromIdx][r.toIdx] = r.id;
        }
        if (timeCost < res.dist[r.toIdx][r.fromIdx]) {
            res.dist[r.toIdx][r.fromIdx] = timeCost;
            res.bat[r.toIdx][r.fromIdx] = batCost;
            res.nextNodeIdx[r.toIdx][r.fromIdx] = r.fromIdx;
            res.nextRoadId[r.toIdx][r.fromIdx] = r.id;
        }
    }

    for (int k = 0; k < numNodes; k++) {
        for (int i = 0; i < numNodes; i++) {
            if (res.dist[i][k] >= INF_COST) continue;
            for (int j = 0; j < numNodes; j++) {
                if (res.dist[k][j] >= INF_COST) continue;
                const long long alt = res.dist[i][k] + res.dist[k][j];
                if (alt < res.dist[i][j]) {
                    res.dist[i][j] = alt;
                    res.bat[i][j] = res.bat[i][k] + res.bat[k][j];
                    res.nextNodeIdx[i][j] = res.nextNodeIdx[i][k];
                    res.nextRoadId[i][j] = res.nextRoadId[i][k];
                }
            }
        }
    }
    return res;
}

struct KnapsackResult {
    long long maxReward = 0;
    long long totalTime = 0;
    std::vector<std::string> chosenIds;
};

// Dynamic Programming: 0/1 Knapsack — O(n * T).
// Note: Models each order's weight using direct travel time from courierIdx and filters
// independent time/battery feasibility. This approximates subset selection and does NOT
// guarantee a cumulatively executable multi-stop route (which Backtracking verifies).
inline KnapsackResult dpKnapsackOrders(
    const FloydResult& fw,
    int courierIdx,
    const std::vector<Delivery>& pending,
    int timeLeft,
    int batteryLeft
) {
    const int T = std::max(0, std::min(timeLeft, MAX_TIME_LEFT));
    const int n = static_cast<int>(pending.size());
    std::vector<int> weights(n, T + 1);

    for (int i = 0; i < n; i++) {
        const long long cost = fw.dist[courierIdx][pending[i].nodeIdx];
        const long long batCost = fw.bat[courierIdx][pending[i].nodeIdx];
        if (cost < INF_COST && cost <= pending[i].deadline && cost <= T && batCost <= batteryLeft) {
            weights[i] = static_cast<int>(cost);
        }
    }

    std::vector<std::vector<long long>> dp(n + 1, std::vector<long long>(T + 1, 0));
    for (int i = 1; i <= n; i++) {
        const int w = weights[i - 1];
        const long long val = pending[i - 1].reward;
        for (int t = 0; t <= T; t++) {
            dp[i][t] = dp[i - 1][t];
            if (w <= t) {
                dp[i][t] = std::max(dp[i][t], dp[i - 1][t - w] + val);
            }
        }
    }

    KnapsackResult res;
    res.maxReward = dp[n][T];
    int t = T;
    for (int i = n; i >= 1; i--) {
        if (dp[i][t] != dp[i - 1][t]) {
            res.chosenIds.push_back(pending[i - 1].id);
            res.totalTime += weights[i - 1];
            t -= weights[i - 1];
        }
    }
    std::reverse(res.chosenIds.begin(), res.chosenIds.end());
    return res;
}

struct BacktrackResult {
    long long bestReward = 0;
    long long totalTime = 0;
    long long totalBattery = 0;
    int statesExplored = 0;
    bool truncated = false;
    std::vector<std::string> sequenceIds;
};

// Backtracking with Branch-and-Bound upper-bound pruning and MAX_BACKTRACK_STATES cap.
inline BacktrackResult backtrackTour(
    const FloydResult& fw,
    int startIdx,
    const std::vector<Delivery>& pending,
    int timeLeft,
    int batteryLeft
) {
    std::vector<Delivery> candidates;
    for (const auto& d : pending) {
        const long long t = fw.dist[startIdx][d.nodeIdx];
        const long long b = fw.bat[startIdx][d.nodeIdx];
        if (t < INF_COST && t <= d.deadline && t <= timeLeft && b <= batteryLeft) {
            candidates.push_back(d);
        }
    }

    BacktrackResult res;
    if (candidates.empty()) return res;

    std::vector<bool> used(candidates.size(), false);
    std::vector<std::string> currSeq;

    auto dfs = [&](auto& self, int currIdx, long long elapsed, long long batUsed, long long reward) -> void {
        if (reward > res.bestReward) {
            res.bestReward = reward;
            res.totalTime = elapsed;
            res.totalBattery = batUsed;
            res.sequenceIds = currSeq;
        }

        if (res.statesExplored >= MAX_BACKTRACK_STATES) {
            res.truncated = true;
            return;
        }
        res.statesExplored++;

        long long upperBound = reward;
        for (size_t i = 0; i < candidates.size(); i++) {
            if (used[i]) continue;
            const auto& d = candidates[i];
            const long long t = fw.dist[currIdx][d.nodeIdx];
            const long long b = fw.bat[currIdx][d.nodeIdx];
            if (t < INF_COST && elapsed + t <= d.deadline && elapsed + t <= timeLeft &&
                batUsed + b <= batteryLeft) {
                upperBound += d.reward;
            }
        }
        if (upperBound <= res.bestReward) return;

        for (size_t i = 0; i < candidates.size(); i++) {
            if (used[i]) continue;
            const auto& d = candidates[i];
            const long long t = fw.dist[currIdx][d.nodeIdx];
            const long long b = fw.bat[currIdx][d.nodeIdx];
            if (t >= INF_COST) continue;

            const long long nextTime = elapsed + t;
            const long long nextBat = batUsed + b;
            if (nextTime > d.deadline || nextTime > timeLeft || nextBat > batteryLeft) continue;

            used[i] = true;
            currSeq.push_back(d.id);
            self(self, d.nodeIdx, nextTime, nextBat, reward + d.reward);
            currSeq.pop_back();
            used[i] = false;

            if (res.truncated) return;
        }
    };

    dfs(dfs, startIdx, 0, 0, 0);
    return res;
}

inline json errorResponse(const std::string& message) {
    return json{
        {"success", false},
        {"error", message}
    };
}

inline bool isFiniteInt(const json& val, int& out) {
    if (val.is_number_integer()) {
        out = val.get<int>();
        return true;
    }
    if (val.is_number_float()) {
        double d = val.get<double>();
        if (std::isfinite(d) && std::floor(d) == d && d >= -2147483648.0 && d <= 2147483647.0) {
            out = static_cast<int>(d);
            return true;
        }
    }
    return false;
}

inline json executeEngine(const json& req, int& exitCode) {
    exitCode = 0;
    const auto tStart = std::chrono::steady_clock::now();

    if (!req.is_object()) {
        exitCode = 1;
        return errorResponse("Request payload must be a JSON object.");
    }

    // 1. Validate nodes
    if (!req.contains("nodes") || !req["nodes"].is_array() || req["nodes"].empty()) {
        exitCode = 1;
        return errorResponse("Field 'nodes' must be a non-empty array.");
    }
    if (req["nodes"].size() > MAX_NODES) {
        exitCode = 1;
        return errorResponse("Field 'nodes' exceeds maximum allowed count of 200.");
    }

    std::vector<CityNode> nodes;
    std::unordered_map<int, int> nodeIdToIdx;
    for (const auto& nJson : req["nodes"]) {
        if (!nJson.is_object() || !nJson.contains("id")) {
            exitCode = 1;
            return errorResponse("Each node must be an object with an integer 'id'.");
        }
        int id = 0;
        if (!isFiniteInt(nJson["id"], id) || id < 0) {
            exitCode = 1;
            return errorResponse("Node 'id' must be a non-negative integer.");
        }
        if (nodeIdToIdx.count(id)) {
            exitCode = 1;
            return errorResponse("Duplicate node id: " + std::to_string(id));
        }
        std::string type = "intersection";
        if (nJson.contains("type")) {
            if (!nJson["type"].is_string()) {
                exitCode = 1;
                return errorResponse("Node 'type' must be a string.");
            }
            type = nJson["type"].get<std::string>();
        }
        nodeIdToIdx[id] = static_cast<int>(nodes.size());
        nodes.push_back({id, type});
    }
    const int numNodes = static_cast<int>(nodes.size());

    // 2. Validate roads
    if (!req.contains("roads") || !req["roads"].is_array()) {
        exitCode = 1;
        return errorResponse("Field 'roads' must be an array.");
    }
    if (req["roads"].size() > MAX_ROADS) {
        exitCode = 1;
        return errorResponse("Field 'roads' exceeds maximum allowed count of 2000.");
    }

    std::vector<RoadEdge> roads;
    std::unordered_set<std::string> roadIds;
    for (const auto& rJson : req["roads"]) {
        if (!rJson.is_object() || !rJson.contains("id") || !rJson.contains("from") ||
            !rJson.contains("to") || !rJson.contains("time") || !rJson.contains("battery")) {
            exitCode = 1;
            return errorResponse("Each road must contain 'id', 'from', 'to', 'time', and 'battery'.");
        }
        if (!rJson["id"].is_string() || rJson["id"].get<std::string>().empty()) {
            exitCode = 1;
            return errorResponse("Road 'id' must be a non-empty string.");
        }
        std::string rid = rJson["id"].get<std::string>();
        if (roadIds.count(rid)) {
            exitCode = 1;
            return errorResponse("Duplicate road id: " + rid);
        }
        int fromId = 0, toId = 0, baseTime = 0, baseBat = 0;
        if (!isFiniteInt(rJson["from"], fromId) || !isFiniteInt(rJson["to"], toId)) {
            exitCode = 1;
            return errorResponse("Road 'from' and 'to' must be integers.");
        }
        if (!nodeIdToIdx.count(fromId) || !nodeIdToIdx.count(toId)) {
            exitCode = 1;
            return errorResponse("Road '" + rid + "' references an unknown node ID.");
        }
        if (!isFiniteInt(rJson["time"], baseTime) || baseTime < 0 || baseTime > MAX_EDGE_WEIGHT ||
            !isFiniteInt(rJson["battery"], baseBat) || baseBat < 0 || baseBat > MAX_EDGE_WEIGHT) {
            exitCode = 1;
            return errorResponse("Road '" + rid + "' time and battery must be integers in [0, 1000000].");
        }
        roadIds.insert(rid);
        roads.push_back({rid, fromId, toId, nodeIdToIdx[fromId], nodeIdToIdx[toId], baseTime, baseBat});
    }

    // 3. Validate road conditions
    std::unordered_set<std::string> blockedRoads;
    if (req.contains("blockedRoads")) {
        if (!req["blockedRoads"].is_array()) {
            exitCode = 1;
            return errorResponse("Field 'blockedRoads' must be an array of strings.");
        }
        for (const auto& s : req["blockedRoads"]) {
            if (!s.is_string()) {
                exitCode = 1;
                return errorResponse("Each entry in 'blockedRoads' must be a string.");
            }
            blockedRoads.insert(s.get<std::string>());
        }
    }

    std::unordered_set<std::string> trafficRoads;
    if (req.contains("trafficRoads")) {
        if (!req["trafficRoads"].is_array()) {
            exitCode = 1;
            return errorResponse("Field 'trafficRoads' must be an array of strings.");
        }
        for (const auto& s : req["trafficRoads"]) {
            if (!s.is_string()) {
                exitCode = 1;
                return errorResponse("Each entry in 'trafficRoads' must be a string.");
            }
            trafficRoads.insert(s.get<std::string>());
        }
    }

    // 4. Validate courier state
    if (!req.contains("courierNodeId") || !req.contains("timeLeft") || !req.contains("battery")) {
        exitCode = 1;
        return errorResponse("Courier state requires 'courierNodeId', 'timeLeft', and 'battery'.");
    }
    int courierNodeId = 0, timeLeft = 0, battery = 0;
    if (!isFiniteInt(req["courierNodeId"], courierNodeId) || !nodeIdToIdx.count(courierNodeId)) {
        exitCode = 1;
        return errorResponse("Invalid or unknown 'courierNodeId'.");
    }
    if (!isFiniteInt(req["timeLeft"], timeLeft) || timeLeft < 0 || timeLeft > MAX_TIME_LEFT) {
        exitCode = 1;
        return errorResponse("Field 'timeLeft' must be an integer between 0 and 10000.");
    }
    if (!isFiniteInt(req["battery"], battery) || battery < 0 || battery > 100) {
        exitCode = 1;
        return errorResponse("Field 'battery' must be an integer between 0 and 100.");
    }
    const int courierIdx = nodeIdToIdx[courierNodeId];

    // 5. Validate deliveries
    if (!req.contains("deliveries") || !req["deliveries"].is_array()) {
        exitCode = 1;
        return errorResponse("Field 'deliveries' must be an array.");
    }
    if (req["deliveries"].size() > MAX_DELIVERIES) {
        exitCode = 1;
        return errorResponse("Field 'deliveries' exceeds maximum allowed count of 200.");
    }
    std::vector<Delivery> deliveries;
    std::unordered_set<std::string> deliveryIds;
    for (const auto& dJson : req["deliveries"]) {
        if (!dJson.is_object() || !dJson.contains("id") || !dJson.contains("nodeId") ||
            !dJson.contains("reward") || !dJson.contains("deadline")) {
            exitCode = 1;
            return errorResponse("Each delivery must contain 'id', 'nodeId', 'reward', and 'deadline'.");
        }
        if (!dJson["id"].is_string() || dJson["id"].get<std::string>().empty()) {
            exitCode = 1;
            return errorResponse("Delivery 'id' must be a non-empty string.");
        }
        std::string did = dJson["id"].get<std::string>();
        if (deliveryIds.count(did)) {
            exitCode = 1;
            return errorResponse("Duplicate delivery id: " + did);
        }
        int dNodeId = 0, reward = 0, deadline = 0;
        if (!isFiniteInt(dJson["nodeId"], dNodeId) || !nodeIdToIdx.count(dNodeId)) {
            exitCode = 1;
            return errorResponse("Delivery '" + did + "' references an unknown 'nodeId'.");
        }
        if (!isFiniteInt(dJson["reward"], reward) || reward < 0 || reward > MAX_DELIVERY_VALUE ||
            !isFiniteInt(dJson["deadline"], deadline) || deadline < 0 || deadline > MAX_DELIVERY_VALUE) {
            exitCode = 1;
            return errorResponse("Delivery '" + did + "' reward and deadline must be integers in [0, 1000000000].");
        }
        deliveryIds.insert(did);
        deliveries.push_back({did, dNodeId, nodeIdToIdx[dNodeId], reward, deadline});
    }

    bool includeComparison = false;
    if (req.contains("includeComparison")) {
        if (!req["includeComparison"].is_boolean()) {
            exitCode = 1;
            return errorResponse("Field 'includeComparison' must be a boolean.");
        }
        includeComparison = req["includeComparison"].get<bool>();
    }

    // --- Execute DAA Pipeline ---
    if (!deliveries.empty()) {
        mergeSortDeliveries(deliveries, 0, static_cast<int>(deliveries.size()) - 1);
    }

    json sortedPendingIds = json::array();
    for (const auto& d : deliveries) sortedPendingIds.push_back(d.id);

    const FloydResult fw = computeFloydWarshall(numNodes, roads, blockedRoads, trafficRoads);

    // Serialize matrices (null for unreachable)
    json distJson = json::array();
    json batJson = json::array();
    json nextNodeJson = json::array();
    json nextRoadJson = json::array();
    for (int i = 0; i < numNodes; i++) {
        json dRow = json::array(), bRow = json::array(), nnRow = json::array(), nrRow = json::array();
        for (int j = 0; j < numNodes; j++) {
            if (fw.dist[i][j] >= INF_COST) {
                dRow.push_back(nullptr);
                bRow.push_back(nullptr);
                nnRow.push_back(nullptr);
                nrRow.push_back(nullptr);
            } else {
                dRow.push_back(fw.dist[i][j]);
                bRow.push_back(fw.bat[i][j]);
                nnRow.push_back(nodes[fw.nextNodeIdx[i][j]].id);
                if (i == j || fw.nextRoadId[i][j].empty()) {
                    nrRow.push_back(nullptr);
                } else {
                    nrRow.push_back(fw.nextRoadId[i][j]);
                }
            }
        }
        distJson.push_back(dRow);
        batJson.push_back(bRow);
        nextNodeJson.push_back(nnRow);
        nextRoadJson.push_back(nrRow);
    }

    const KnapsackResult dpRes = dpKnapsackOrders(fw, courierIdx, deliveries, timeLeft, battery);
    const BacktrackResult btRes = backtrackTour(fw, courierIdx, deliveries, timeLeft, battery);

    // Nearest feasible charger (must be reachable, within remaining battery, and within timeLeft)
    json nearestChargerJson = nullptr;
    int bestChargerIdx = -1;
    long long bestChargerTime = INF_COST;
    for (int i = 0; i < numNodes; i++) {
        if (nodes[i].type != "charger") continue;
        const long long t = fw.dist[courierIdx][i];
        const long long b = fw.bat[courierIdx][i];
        if (t < INF_COST && t <= timeLeft && b <= battery && t < bestChargerTime) {
            bestChargerTime = t;
            bestChargerIdx = i;
        }
    }
    if (bestChargerIdx != -1) {
        nearestChargerJson = {
            {"nodeId", nodes[bestChargerIdx].id},
            {"totalTime", fw.dist[courierIdx][bestChargerIdx]},
            {"totalBattery", fw.bat[courierIdx][bestChargerIdx]}
        };
    }

    const auto tEnd = std::chrono::steady_clock::now();
    const double totalMs = std::chrono::duration<double, std::milli>(tEnd - tStart).count();

    json out = {
        {"success", true},
        {"sortedPendingIds", sortedPendingIds},
        {"floydWarshall", {
            {"dist", distJson},
            {"bat", batJson},
            {"nextNode", nextNodeJson},
            {"nextRoad", nextRoadJson}
        }},
        {"knapsack", {
            {"maxReward", dpRes.maxReward},
            {"totalTime", dpRes.totalTime},
            {"chosenIds", dpRes.chosenIds}
        }},
        {"backtracking", {
            {"bestReward", btRes.bestReward},
            {"sequenceIds", btRes.sequenceIds},
            {"totalTime", btRes.totalTime},
            {"totalBattery", btRes.totalBattery},
            {"statesExplored", btRes.statesExplored},
            {"truncated", btRes.truncated}
        }},
        {"nearestCharger", nearestChargerJson},
        {"computeTimeMs", std::round(totalMs * 1000.0) / 1000.0}
    };

    if (includeComparison) {
        // Ensure DP and brute-force evaluate the exact same subset (capped at 15 orders)
        const int bfN = std::min(static_cast<int>(deliveries.size()), 15);
        const bool subsetTruncated = static_cast<int>(deliveries.size()) > 15;
        std::vector<Delivery> cmpDeliveries(deliveries.begin(), deliveries.begin() + bfN);

        const auto dpT0 = std::chrono::steady_clock::now();
        const KnapsackResult cmpDp = dpKnapsackOrders(fw, courierIdx, cmpDeliveries, timeLeft, battery);
        const auto dpT1 = std::chrono::steady_clock::now();
        const double dpMs = std::chrono::duration<double, std::milli>(dpT1 - dpT0).count();

        const auto bfT0 = std::chrono::steady_clock::now();
        std::vector<long long> bfCosts(bfN, INF_COST);
        for (int i = 0; i < bfN; i++) {
            const long long c = fw.dist[courierIdx][cmpDeliveries[i].nodeIdx];
            const long long b = fw.bat[courierIdx][cmpDeliveries[i].nodeIdx];
            if (c < INF_COST && c <= cmpDeliveries[i].deadline && b <= battery) {
                bfCosts[i] = c;
            }
        }
        long long bfBest = 0;
        const int limit = 1 << bfN;
        for (int mask = 0; mask < limit; mask++) {
            long long sumT = 0;
            long long sumR = 0;
            for (int i = 0; i < bfN; i++) {
                if (mask & (1 << i)) {
                    sumT += bfCosts[i];
                    sumR += cmpDeliveries[i].reward;
                }
            }
            if (sumT <= timeLeft && sumR > bfBest) bfBest = sumR;
        }
        const auto bfT1 = std::chrono::steady_clock::now();
        const double bfMs = std::chrono::duration<double, std::milli>(bfT1 - bfT0).count();

        auto heapCmp = [](const Delivery& a, const Delivery& b) {
            return a.deadline < b.deadline;
        };
        MinHeap<Delivery, decltype(heapCmp)> heap(heapCmp);
        for (const auto& d : deliveries) heap.push(d);

        out["benchmark"] = {
            {"description", "0/1 Knapsack DP O(n*T) vs Brute-Force O(2^n) on identical subset (capped at 15 orders), plus MinHeap earliest-deadline peek"},
            {"ordersEvaluated", bfN},
            {"totalPendingOrders", deliveries.size()},
            {"subsetTruncated", subsetTruncated},
            {"dp", {{"reward", cmpDp.maxReward}, {"timeMs", std::round(dpMs * 1000.0) / 1000.0}}},
            {"bruteForce", {{"reward", bfBest}, {"ordersEvaluated", bfN}, {"timeMs", std::round(bfMs * 1000.0) / 1000.0}}},
            {"heapTop", heap.empty() ? "-" : heap.peek().id}
        };
    }

    return out;
}

} // namespace daa
