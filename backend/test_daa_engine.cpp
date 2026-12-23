#include <cassert>
#include <fstream>
#include <iostream>
#include <sstream>
#include <string>
#include <vector>

#include "daa_engine.hpp"

using daa::json;

static json loadSharedCityGraph() {
    std::ifstream ifs("shared/cityGraph.json");
    if (!ifs.is_open()) {
        ifs.open("../shared/cityGraph.json");
    }
    assert(ifs.is_open() && "Could not open shared/cityGraph.json");
    json g;
    ifs >> g;
    return g;
}

static json buildBaseRequest(const json& cityGraph) {
    return json{
        {"nodes", cityGraph["nodes"]},
        {"roads", cityGraph["roads"]},
        {"blockedRoads", json::array()},
        {"trafficRoads", json::array()},
        {"courierNodeId", 5},
        {"timeLeft", 75},
        {"battery", 100},
        {"deliveries", cityGraph["initialDeliveries"]},
        {"includeComparison", false}
    };
}

int main() {
    const json cityGraph = loadSharedCityGraph();
    int code = 0;

    // 1. Valid initial 30-node graph
    {
        json req = buildBaseRequest(cityGraph);
        json res = daa::executeEngine(req, code);
        assert(code == 0 && res["success"] == true);
        assert(res["floydWarshall"]["dist"].size() == 30);
        assert(res["sortedPendingIds"] == json({"A", "E", "C", "G", "H", "D", "F", "I", "B", "J"}));
        assert(res["knapsack"]["maxReward"] == 250);
        assert(res["knapsack"]["chosenIds"] == json({"E", "C", "G", "D", "B", "J"}));
        assert(res["backtracking"]["bestReward"] == 285);
        assert(res["backtracking"]["sequenceIds"] == json({"A", "E", "H", "B", "F", "I", "J"}));
        assert(res["backtracking"]["truncated"] == false);
        assert(res["nearestCharger"]["nodeId"] == 6);
        assert(res["nearestCharger"]["totalTime"] == 3);
        assert(res["nearestCharger"]["totalBattery"] == 6);
        assert(!res.contains("benchmark"));
    }

    // 2. 56-road graph integrity & path reconstruction 5 -> 6 -> 1
    {
        json req = buildBaseRequest(cityGraph);
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["floydWarshall"]["dist"][5][1] == 6);
        assert(res["floydWarshall"]["bat"][5][1] == 12);
        assert(res["floydWarshall"]["nextNode"][5][1] == 6);
        assert(res["floydWarshall"]["nextRoad"][5][1] == "5-6");
        assert(res["floydWarshall"]["nextNode"][6][1] == 1);
        assert(res["floydWarshall"]["nextRoad"][6][1] == "1-6");
        assert(res["floydWarshall"]["nextRoad"][5][5].is_null());
    }

    // 3. Empty delivery list
    {
        json req = buildBaseRequest(cityGraph);
        req["deliveries"] = json::array();
        json res = daa::executeEngine(req, code);
        assert(code == 0 && res["success"] == true);
        assert(res["sortedPendingIds"].empty());
        assert(res["knapsack"]["maxReward"] == 0);
        assert(res["backtracking"]["bestReward"] == 0);
        assert(res["backtracking"]["sequenceIds"].empty());
    }

    // 4. Zero remaining time
    {
        json req = buildBaseRequest(cityGraph);
        req["timeLeft"] = 0;
        json res = daa::executeEngine(req, code);
        assert(code == 0 && res["success"] == true);
        assert(res["knapsack"]["maxReward"] == 0);
        assert(res["backtracking"]["bestReward"] == 0);
    }

    // 5. Low battery filtering (battery = 10 -> only orders with bat <= 10% eligible)
    {
        json req = buildBaseRequest(cityGraph);
        req["battery"] = 10;
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        // From node 5 with 10% battery: E (node 0, 8% bat, 25 pts) is reachable; A (12%), C (14%) are not
        assert(res["knapsack"]["chosenIds"] == json({"E"}));
        assert(res["backtracking"]["sequenceIds"] == json({"E"}));
        assert(res["backtracking"]["totalBattery"] <= 10);
    }

    // 6. Cumulative battery feasibility in backtracking
    {
        json req = buildBaseRequest(cityGraph);
        req["battery"] = 14;
        // E (node 0, 8% bat) and A (node 1, 12% direct, 8%+8%=16% chained) -> only 1 can fit
        req["deliveries"] = json::array({
            {{"id", "E"}, {"nodeId", 0}, {"reward", 25}, {"deadline", 30}},
            {{"id", "A"}, {"nodeId", 1}, {"reward", 30}, {"deadline", 30}}
        });
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["backtracking"]["sequenceIds"] == json({"A"}));
        assert(res["backtracking"]["bestReward"] == 30);
        assert(res["backtracking"]["totalBattery"] == 12);
    }

    // 7. Cumulative deadline/time feasibility
    {
        json req = buildBaseRequest(cityGraph);
        req["deliveries"] = json::array({
            {{"id", "D1"}, {"nodeId", 1}, {"reward", 15}, {"deadline", 6}},
            {{"id", "D2"}, {"nodeId", 11}, {"reward", 30}, {"deadline", 7}}
        });
        // D1 takes 6m (deadline 6), then 1->11 takes 7m (arrival 13 > 7). D2 takes 7m (deadline 7), then 11->1 takes 7m (arrival 14 > 6).
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["backtracking"]["sequenceIds"] == json({"D2"}));
        assert(res["backtracking"]["bestReward"] == 30);
    }

    // 8. More than 7 delivery candidates (10 feasible orders)
    {
        json req = buildBaseRequest(cityGraph);
        json many = json::array();
        for (int i = 0; i < 10; i++) {
            int nid = (i == 5) ? 20 : i;
            many.push_back({{"id", "M" + std::to_string(i)}, {"nodeId", nid}, {"reward", 20}, {"deadline", 70}});
        }
        req["deliveries"] = many;
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["backtracking"]["sequenceIds"].size() > 7);
        assert(res["backtracking"]["bestReward"] == 200);
    }

    // 9. State-limit truncation (15 generous orders -> hits MAX_BACKTRACK_STATES = 50000)
    {
        json req = buildBaseRequest(cityGraph);
        json stress = json::array();
        for (int i = 0; i < 15; i++) {
            int nid = (i * 2) % 29 + 1;
            stress.push_back({{"id", "S" + std::to_string(i)}, {"nodeId", nid}, {"reward", 20}, {"deadline", 75}});
        }
        req["deliveries"] = stress;
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["backtracking"]["truncated"] == true);
        assert(res["backtracking"]["statesExplored"] == daa::MAX_BACKTRACK_STATES);
    }

    // 10. Blocked-road rerouting (block 5-6 -> 5->1 reroutes via 0 in 8m)
    {
        json req = buildBaseRequest(cityGraph);
        req["blockedRoads"] = json::array({"5-6"});
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["floydWarshall"]["dist"][5][1] == 8);
        assert(res["floydWarshall"]["nextNode"][5][1] == 0);
    }

    // 11. Traffic multiplier (traffic on 5-6 -> 6m*2 + 3m = 9m, so 5->0->1 = 8m wins)
    {
        json req = buildBaseRequest(cityGraph);
        req["trafficRoads"] = json::array({"5-6"});
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["floydWarshall"]["dist"][5][6] == 6);
        assert(res["floydWarshall"]["bat"][5][6] == 9);
        assert(res["floydWarshall"]["dist"][5][1] == 8);
    }

    // 12. Unreachable destinations (isolate node 5)
    {
        json req = buildBaseRequest(cityGraph);
        req["blockedRoads"] = json::array({"5-6", "0-5", "5-10"});
        json res = daa::executeEngine(req, code);
        assert(code == 0);
        assert(res["floydWarshall"]["dist"][5][1].is_null());
        assert(res["floydWarshall"]["bat"][5][1].is_null());
        assert(res["floydWarshall"]["nextNode"][5][1].is_null());
        assert(res["nearestCharger"].is_null());
        assert(res["knapsack"]["maxReward"] == 0);
        assert(res["backtracking"]["bestReward"] == 0);
    }

    // 13. Invalid node IDs
    {
        json req = buildBaseRequest(cityGraph);
        req["courierNodeId"] = 999;
        json res = daa::executeEngine(req, code);
        assert(code == 1 && res["success"] == false);

        json req2 = buildBaseRequest(cityGraph);
        req2["deliveries"][0]["nodeId"] = 999;
        json res2 = daa::executeEngine(req2, code);
        assert(code == 1 && res2["success"] == false);
    }

    // 14. Invalid numeric values
    {
        json req = buildBaseRequest(cityGraph);
        req["battery"] = 150;
        json res = daa::executeEngine(req, code);
        assert(code == 1 && res["success"] == false);

        json req2 = buildBaseRequest(cityGraph);
        req2["timeLeft"] = -5;
        json res2 = daa::executeEngine(req2, code);
        assert(code == 1 && res2["success"] == false);
    }

    // 15. Empty graph handling
    {
        json req = buildBaseRequest(cityGraph);
        req["nodes"] = json::array();
        json res = daa::executeEngine(req, code);
        assert(code == 1 && res["success"] == false);
    }

    // 16. includeComparison = true
    {
        json req = buildBaseRequest(cityGraph);
        req["includeComparison"] = true;
        json res = daa::executeEngine(req, code);
        assert(code == 0 && res["success"] == true);
        assert(res.contains("benchmark"));
        assert(res["benchmark"]["dp"]["reward"] == 250);
        assert(res["benchmark"]["bruteForce"]["reward"] == 250);
        assert(res["benchmark"]["subsetTruncated"] == false);
        assert(res["benchmark"]["heapTop"] == "A");
    }

    // 17. timeLeft exceeding MAX_TIME_LEFT (10000) & extreme numeric inputs
    {
        json req = buildBaseRequest(cityGraph);
        req["timeLeft"] = 10001;
        json res = daa::executeEngine(req, code);
        assert(code == 1 && res["success"] == false);

        json reqHuge = buildBaseRequest(cityGraph);
        reqHuge["timeLeft"] = 9999999999999LL;
        json resHuge = daa::executeEngine(reqHuge, code);
        assert(code == 1 && resHuge["success"] == false);

        json reqBadEdge = buildBaseRequest(cityGraph);
        reqBadEdge["roads"][0]["time"] = 1000001;
        json resBadEdge = daa::executeEngine(reqBadEdge, code);
        assert(code == 1 && resBadEdge["success"] == false);
    }

    // 18. Reward & Floyd-Warshall 64-bit overflow prevention
    {
        json req = buildBaseRequest(cityGraph);
        req["deliveries"] = json::array({
            {{"id", "R1"}, {"nodeId", 6}, {"reward", 1000000000}, {"deadline", 30}},
            {{"id", "R2"}, {"nodeId", 1}, {"reward", 1000000000}, {"deadline", 30}},
            {{"id", "R3"}, {"nodeId", 0}, {"reward", 1000000000}, {"deadline", 30}}
        });
        json res = daa::executeEngine(req, code);
        assert(code == 0 && res["success"] == true);
        assert(res["knapsack"]["maxReward"] == 3000000000LL);
        assert(res["backtracking"]["bestReward"] == 3000000000LL);

        json chainReq = {
            {"nodes", json::array({{{"id", 0}}, {{"id", 1}}, {{"id", 2}}, {{"id", 3}}})},
            {"roads", json::array({
                {{"id", "0-1"}, {"from", 0}, {"to", 1}, {"time", 1000000}, {"battery", 1000000}},
                {{"id", "1-2"}, {"from", 1}, {"to", 2}, {"time", 1000000}, {"battery", 1000000}},
                {{"id", "2-3"}, {"from", 2}, {"to", 3}, {"time", 1000000}, {"battery", 1000000}}
            })},
            {"courierNodeId", 0},
            {"timeLeft", 10},
            {"battery", 100},
            {"deliveries", json::array()}
        };
        json chainRes = daa::executeEngine(chainReq, code);
        assert(code == 0 && chainRes["success"] == true);
        assert(chainRes["floydWarshall"]["dist"][0][3] == 3000000LL);
    }

    // 19. Fair benchmark with 17 orders (high-reward orders after first 15 sorted entries)
    {
        json req = buildBaseRequest(cityGraph);
        req["includeComparison"] = true;
        json orders17 = json::array();
        for (int i = 0; i < 15; i++) {
            orders17.push_back({
                {"id", "E" + std::to_string(i)},
                {"nodeId", (i % 10) + 1},
                {"reward", 10},
                {"deadline", 15 + i}
            });
        }
        orders17.push_back({{"id", "BIG1"}, {"nodeId", 6}, {"reward", 500}, {"deadline", 60}});
        orders17.push_back({{"id", "BIG2"}, {"nodeId", 0}, {"reward", 500}, {"deadline", 65}});
        req["deliveries"] = orders17;

        json res = daa::executeEngine(req, code);
        assert(code == 0 && res["success"] == true);
        assert(res["benchmark"]["ordersEvaluated"] == 15);
        assert(res["benchmark"]["totalPendingOrders"] == 17);
        assert(res["benchmark"]["subsetTruncated"] == true);
        assert(res["benchmark"]["dp"]["reward"] == res["benchmark"]["bruteForce"]["reward"]);
    }

    // 20. Nearest-charger feasibility (battery, timeLeft, multiple chargers, none feasible)
    {
        // 20a: Battery too low for nearest charger (node 6 needs 6% battery)
        json reqBat = buildBaseRequest(cityGraph);
        reqBat["battery"] = 5;
        json resBat = daa::executeEngine(reqBat, code);
        assert(code == 0 && resBat["nearestCharger"].is_null());

        // 20b: Time too low for nearest charger (node 6 needs 3m)
        json reqTime = buildBaseRequest(cityGraph);
        reqTime["timeLeft"] = 2;
        json resTime = daa::executeEngine(reqTime, code);
        assert(code == 0 && resTime["nearestCharger"].is_null());

        // 20c: Multiple chargers — fast charger (2m, 20% bat) infeasible at 10% bat; slower charger (4m, 5% bat) selected
        json multiReq = {
            {"nodes", json::array({
                {{"id", 0}, {"type", "depot"}},
                {{"id", 1}, {"type", "charger"}},
                {{"id", 2}, {"type", "charger"}}
            })},
            {"roads", json::array({
                {{"id", "0-1"}, {"from", 0}, {"to", 1}, {"time", 2}, {"battery", 20}},
                {{"id", "0-2"}, {"from", 0}, {"to", 2}, {"time", 4}, {"battery", 5}}
            })},
            {"courierNodeId", 0},
            {"timeLeft", 10},
            {"battery", 10},
            {"deliveries", json::array()}
        };
        json multiRes = daa::executeEngine(multiReq, code);
        assert(code == 0 && multiRes["nearestCharger"]["nodeId"] == 2);
        assert(multiRes["nearestCharger"]["totalTime"] == 4);
        assert(multiRes["nearestCharger"]["totalBattery"] == 5);
    }

    // 21. Resource limits: reject >200 nodes, >2000 roads, >200 deliveries; accept exact limits
    {
        // 21a: 201 nodes rejected, 200 nodes accepted
        json nodes200 = json::array();
        for (int i = 0; i < 200; i++) nodes200.push_back({{"id", i}});
        json req200 = {
            {"nodes", nodes200},
            {"roads", json::array()},
            {"courierNodeId", 0},
            {"timeLeft", 0},
            {"battery", 100},
            {"deliveries", json::array()}
        };
        json res200 = daa::executeEngine(req200, code);
        assert(code == 0 && res200["success"] == true);

        json req201 = req200;
        req201["nodes"].push_back({{"id", 200}});
        json res201 = daa::executeEngine(req201, code);
        assert(code == 1 && res201["success"] == false);

        // 21b: 2001 roads rejected, 2000 roads accepted
        json roads2000 = json::array();
        for (int i = 0; i < 2000; i++) {
            roads2000.push_back({
                {"id", "r" + std::to_string(i)},
                {"from", i % 200},
                {"to", (i + 1) % 200},
                {"time", 1},
                {"battery", 1}
            });
        }
        json reqR2000 = req200;
        reqR2000["roads"] = roads2000;
        json resR2000 = daa::executeEngine(reqR2000, code);
        assert(code == 0 && resR2000["success"] == true);

        json reqR2001 = reqR2000;
        reqR2001["roads"].push_back({{"id", "r2000"}, {"from", 0}, {"to", 1}, {"time", 1}, {"battery", 1}});
        json resR2001 = daa::executeEngine(reqR2001, code);
        assert(code == 1 && resR2001["success"] == false);

        // 21c: 201 deliveries rejected, 200 deliveries accepted
        json deliv200 = json::array();
        for (int i = 0; i < 200; i++) {
            deliv200.push_back({{"id", "D" + std::to_string(i)}, {"nodeId", 1}, {"reward", 10}, {"deadline", 10}});
        }
        json reqD200 = {
            {"nodes", json::array({{{"id", 0}}, {{"id", 1}}})},
            {"roads", json::array({{{"id", "0-1"}, {"from", 0}, {"to", 1}, {"time", 1}, {"battery", 2}}})},
            {"courierNodeId", 0},
            {"timeLeft", 0},
            {"battery", 100},
            {"deliveries", deliv200}
        };
        json resD200 = daa::executeEngine(reqD200, code);
        assert(code == 0 && resD200["success"] == true);

        json reqD201 = reqD200;
        reqD201["deliveries"].push_back({{"id", "D200"}, {"nodeId", 1}, {"reward", 10}, {"deadline", 10}});
        json resD201 = daa::executeEngine(reqD201, code);
        assert(code == 1 && resD201["success"] == false);
    }

    std::cout << "ALL 21 C++ REGRESSION TESTS PASSED\n";
    return 0;
}
