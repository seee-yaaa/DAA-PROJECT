#include "JsonAdapter.hpp"

#include "Backtracking.hpp"
#include "DeliveryRequest.hpp"
#include "Dijkstra.hpp"
#include "DynamicProgramming.hpp"
#include "GameState.hpp"
#include "Graph.hpp"
#include "Greedy.hpp"
#include "MergeSort.hpp"

#include <algorithm>
#include <cctype>
#include <cstdint>
#include <limits>
#include <nlohmann/json.hpp>
#include <unordered_set>
#include <vector>

namespace {

using json = nlohmann::json;

bool readRequiredInt(const json& obj, const char* key, int& out, std::string& err) {
    if (!obj.contains(key)) {
        err = std::string("Missing required integer field: '") + key + "'.";
        return false;
    }
    const json& val = obj.at(key);
    if (!val.is_number_integer()) {
        err = std::string("Field '") + key + "' must be an integer.";
        return false;
    }
    if (val.is_number_unsigned()) {
        const std::uint64_t u = val.get<std::uint64_t>();
        if (u > static_cast<std::uint64_t>(std::numeric_limits<int>::max())) {
            err = std::string("Field '") + key + "' overflows 32-bit int.";
            return false;
        }
        out = static_cast<int>(u);
        return true;
    }
    const std::int64_t s = val.get<std::int64_t>();
    if (s < std::numeric_limits<int>::min() || s > std::numeric_limits<int>::max()) {
        err = std::string("Field '") + key + "' overflows 32-bit int.";
        return false;
    }
    out = static_cast<int>(s);
    return true;
}

bool readOptionalInt(const json& obj, const char* key, int defaultVal, int& out, std::string& err) {
    if (!obj.contains(key) || obj.at(key).is_null()) {
        out = defaultVal;
        return true;
    }
    return readRequiredInt(obj, key, out, err);
}

bool parseDeliveryStatus(const std::string& s, DeliveryStatus& out) {
    if (s == "pending") {
        out = DeliveryStatus::Pending;
        return true;
    }
    if (s == "accepted") {
        out = DeliveryStatus::Accepted;
        return true;
    }
    if (s == "completed") {
        out = DeliveryStatus::Completed;
        return true;
    }
    if (s == "expired") {
        out = DeliveryStatus::Expired;
        return true;
    }
    if (s == "rejected") {
        out = DeliveryStatus::Rejected;
        return true;
    }
    return false;
}

std::string deliveryStatusToString(DeliveryStatus status) {
    switch (status) {
        case DeliveryStatus::Pending:
            return "pending";
        case DeliveryStatus::Accepted:
            return "accepted";
        case DeliveryStatus::Completed:
            return "completed";
        case DeliveryStatus::Expired:
            return "expired";
        case DeliveryStatus::Rejected:
            return "rejected";
    }
    return "pending";
}

json serializeDelivery(const DeliveryRequest& req) {
    return json{
        {"id", req.id},
        {"pickupNode", req.pickupNode},
        {"destinationNode", req.destinationNode},
        {"reward", req.reward},
        {"deadline", req.deadline},
        {"serviceTime", req.serviceTime},
        {"estimatedEnergy", req.estimatedEnergy},
        {"status", deliveryStatusToString(req.status)},
    };
}

struct ParsedRoad {
    int from = -1;
    int to = -1;
    int travelTime = 0;
    int energyCost = 0;
    bool open = true;
};

bool parseRoadsArray(
    const json& root,
    std::vector<ParsedRoad>& roads,
    int& maxVertexSeen,
    std::string& err
) {
    if (!root.contains("roads") || !root.at("roads").is_array()) {
        err = "Missing or invalid 'roads' array.";
        return false;
    }

    for (const json& r : root.at("roads")) {
        if (!r.is_object()) {
            err = "Each road entry must be a JSON object.";
            return false;
        }
        ParsedRoad road;
        if (!readRequiredInt(r, "from", road.from, err) ||
            !readRequiredInt(r, "to", road.to, err) ||
            !readRequiredInt(r, "travelTime", road.travelTime, err) ||
            !readRequiredInt(r, "energyCost", road.energyCost, err)) {
            err = "Invalid road entry: " + err;
            return false;
        }
        if (r.contains("open")) {
            if (!r.at("open").is_boolean()) {
                err = "Road field 'open' must be a boolean.";
                return false;
            }
            road.open = r.at("open").get<bool>();
        }
        if (road.from < 0 || road.to < 0 || road.travelTime < 0 || road.energyCost < 0) {
            err = "Road endpoints and costs must be non-negative.";
            return false;
        }
        maxVertexSeen = std::max({maxVertexSeen, road.from, road.to});
        roads.push_back(road);
    }
    return true;
}

bool buildGraphFromJson(
    const json& root,
    const std::vector<ParsedRoad>& roads,
    int maxVertexSeen,
    Graph& outGraph,
    std::string& err
) {
    int nodeCount = maxVertexSeen + 1;
    if (root.contains("nodeCount") && !root.at("nodeCount").is_null()) {
        if (!readRequiredInt(root, "nodeCount", nodeCount, err)) {
            err = "Invalid nodeCount: " + err;
            return false;
        }
        if (nodeCount < 1) {
            err = "nodeCount must be at least 1.";
            return false;
        }
        if (maxVertexSeen >= nodeCount) {
            err = "Vertex index exceeds specified nodeCount.";
            return false;
        }
    }

    Graph graph(nodeCount);
    for (const ParsedRoad& road : roads) {
        if (!graph.addRoad(road.from, road.to, road.travelTime, road.energyCost)) {
            err = "Failed to add road (self-loop, duplicate, or invalid vertex).";
            return false;
        }
        if (!road.open) {
            graph.blockRoad(road.from, road.to);
        }
    }

    outGraph = std::move(graph);
    return true;
}

JsonCommandResult handleRouteCommand(const json& root) {
    JsonCommandResult result;
    std::string err;

    int sourceNode = -1;
    int destinationNode = -1;
    if (!readRequiredInt(root, "sourceNode", sourceNode, err) ||
        !readRequiredInt(root, "destinationNode", destinationNode, err)) {
        result.errorMessage = "Invalid route request: " + err;
        return result;
    }
    if (sourceNode < 0 || destinationNode < 0) {
        result.errorMessage = "Route sourceNode and destinationNode must be non-negative.";
        return result;
    }

    std::vector<ParsedRoad> roads;
    int maxVertexSeen = std::max(sourceNode, destinationNode);
    if (!parseRoadsArray(root, roads, maxVertexSeen, err)) {
        result.errorMessage = err;
        return result;
    }

    Graph graph(0);
    if (!buildGraphFromJson(root, roads, maxVertexSeen, graph, err)) {
        result.errorMessage = err;
        return result;
    }

    const RouteResult route = findShortestRoute(graph, sourceNode, destinationNode);
    json response = {
        {"command", "route"},
        {"reachable", route.reachable},
        {"travelTime", route.totalTravelTime},
        {"energyCost", route.totalEnergy},
        {"nodes", route.path},
    };

    result.ok = true;
    result.outputJson = response.dump();
    return result;
}

JsonCommandResult handleAnalyzeCommand(const json& root) {
    JsonCommandResult result;
    if (!root.contains("gameState") || !root.at("gameState").is_object()) {
        result.errorMessage = "Missing or invalid 'gameState' object.";
        return result;
    }
    const json& gs = root.at("gameState");

    CourierState courier;
    std::string err;
    if (!readRequiredInt(gs, "currentNode", courier.currentNode, err) ||
        !readRequiredInt(gs, "currentTime", courier.currentTime, err) ||
        !readRequiredInt(gs, "remainingTime", courier.remainingTime, err) ||
        !readRequiredInt(gs, "remainingBattery", courier.remainingBattery, err) ||
        !readOptionalInt(gs, "score", 0, courier.score, err)) {
        result.errorMessage = "Invalid gameState: " + err;
        return result;
    }
    if (courier.remainingTime < 0 || courier.remainingBattery < 0) {
        result.errorMessage = "gameState.remainingTime and remainingBattery must be non-negative.";
        return result;
    }
    if (courier.currentNode < 0) {
        result.errorMessage = "gameState.currentNode must be non-negative.";
        return result;
    }

    std::vector<ParsedRoad> roads;
    int maxVertexSeen = courier.currentNode;
    if (!parseRoadsArray(root, roads, maxVertexSeen, err)) {
        result.errorMessage = err;
        return result;
    }

    if (!root.contains("deliveries") || !root.at("deliveries").is_array()) {
        result.errorMessage = "Missing or invalid 'deliveries' array.";
        return result;
    }
    std::vector<DeliveryRequest> deliveries;
    std::unordered_set<int> seenIds;

    for (const json& d : root.at("deliveries")) {
        if (!d.is_object()) {
            result.errorMessage = "Each delivery entry must be a JSON object.";
            return result;
        }
        DeliveryRequest req;
        if (!readRequiredInt(d, "id", req.id, err) ||
            !readOptionalInt(d, "pickupNode", -1, req.pickupNode, err) ||
            !readRequiredInt(d, "destinationNode", req.destinationNode, err) ||
            !readRequiredInt(d, "reward", req.reward, err) ||
            !readRequiredInt(d, "deadline", req.deadline, err) ||
            !readRequiredInt(d, "serviceTime", req.serviceTime, err) ||
            !readRequiredInt(d, "estimatedEnergy", req.estimatedEnergy, err)) {
            result.errorMessage = "Invalid delivery entry: " + err;
            return result;
        }
        if (!d.contains("status") || !d.at("status").is_string()) {
            result.errorMessage = "Delivery field 'status' must be a string.";
            return result;
        }
        if (!parseDeliveryStatus(d.at("status").get<std::string>(), req.status)) {
            result.errorMessage = "Unknown delivery status: '" + d.at("status").get<std::string>() + "'.";
            return result;
        }
        if (!seenIds.insert(req.id).second) {
            result.errorMessage = "Duplicate delivery request ID in input.";
            return result;
        }
        if (req.destinationNode < 0 || req.reward < 0 || req.serviceTime < 0 || req.estimatedEnergy < 0) {
            result.errorMessage = "Delivery destinationNode, reward, serviceTime, and estimatedEnergy must be non-negative.";
            return result;
        }
        maxVertexSeen = std::max(maxVertexSeen, req.destinationNode);
        deliveries.push_back(req);
    }

    Graph graph(0);
    if (!buildGraphFromJson(root, roads, maxVertexSeen, graph, err)) {
        result.errorMessage = err;
        return result;
    }

    const MergeSortResult sortedRes = sortDeliveries(deliveries);
    const GreedyRecommendation greedyRes = recommendNextDelivery(graph, courier, deliveries);
    const DpSubsetResult dpRes = selectCandidateSubset(graph, courier, deliveries);
    const BacktrackingResult btRes =
        validateDpSubsetSequence(graph, courier, deliveries, dpRes);

    json sortedArray = json::array();
    for (const DeliveryRequest& req : sortedRes.sorted) {
        sortedArray.push_back(serializeDelivery(req));
    }

    const RouteResult& route = greedyRes.hasRecommendation ? greedyRes.route : RouteResult{};

    json response = {
        {"command", "analyze"},
        {"sortedDeliveries", sortedArray},
        {"mergeSort", {
            {"batchSize", sortedRes.sorted.size()},
            {"comparisons", sortedRes.comparisons},
            {"mergeOperations", sortedRes.mergeOperations},
        }},
        {"greedyRecommendation", {
            {"hasRecommendation", greedyRes.hasRecommendation},
            {"requestId", greedyRes.recommendedRequestId},
            {"priorityScore", greedyRes.priorityScore},
            {"estimatedTravelTime", greedyRes.estimatedTravelTime},
            {"estimatedTotalTime", greedyRes.estimatedTotalTime},
            {"estimatedEnergy", greedyRes.estimatedEnergy},
            {"feasibleCount", greedyRes.feasibleCount},
            {"inspectedCount", greedyRes.inspectedCount},
            {"reason", greedyRes.reason},
        }},
        {"dynamicProgramming", {
            {"validInput", dpRes.validInput},
            {"selectedRequestIds", dpRes.selectedRequestIds},
            {"maximumReward", dpRes.maximumReward},
            {"estimatedTime", dpRes.totalEstimatedTime},
            {"estimatedEnergy", dpRes.totalEstimatedEnergy},
            {"eligibleCount", dpRes.eligibleCount},
            {"statesEvaluated", dpRes.statesEvaluated},
            {"note", dpRes.note},
        }},
        {"backtracking", {
            {"validInput", btRes.validInput},
            {"feasible", btRes.feasible},
            {"fullSetFeasible", btRes.fullSetFeasible},
            {"sequence", btRes.bestSequence},
            {"bestReward", btRes.bestReward},
            {"totalTimeUsed", btRes.totalTimeUsed},
            {"totalEnergyUsed", btRes.totalEnergyUsed},
            {"recursiveCalls", btRes.recursiveCalls},
            {"prunedBranches", btRes.prunedBranches},
            {"note", btRes.note},
        }},
        {"route", {
            {"reachable", route.reachable},
            {"nodes", route.path},
            {"travelTime", route.totalTravelTime},
            {"energyCost", route.totalEnergy},
        }},
    };

    result.ok = true;
    result.outputJson = response.dump();
    return result;
}

} // namespace

JsonCommandResult processJsonCommand(const std::string& inputJson) {
    JsonCommandResult result;

    const bool allWhitespace = std::all_of(inputJson.begin(), inputJson.end(), [](unsigned char ch) {
        return std::isspace(ch) != 0;
    });
    if (allWhitespace) {
        result.errorMessage = "Input JSON is empty.";
        return result;
    }

    json root;
    try {
        root = json::parse(inputJson);
    } catch (const json::parse_error& ex) {
        result.errorMessage = std::string("Malformed JSON: ") + ex.what();
        return result;
    }

    if (!root.is_object()) {
        result.errorMessage = "Root JSON value must be an object.";
        return result;
    }

    if (!root.contains("command") || !root.at("command").is_string()) {
        result.errorMessage = "Missing or invalid 'command' field (expected string).";
        return result;
    }

    const std::string command = root.at("command").get<std::string>();
    if (command == "analyze") {
        return handleAnalyzeCommand(root);
    }
    if (command == "route") {
        return handleRouteCommand(root);
    }

    result.errorMessage = "Unsupported command '" + command + "'. Expected 'analyze' or 'route'.";
    return result;
}
