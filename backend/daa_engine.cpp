#include <algorithm>
#include <chrono>
#include <climits>
#include <iostream>
#include <string>
#include <unordered_map>
#include <vector>

using namespace std;

struct RoadEdge {
    string id;
    int from;
    int to;
    int baseTime;
    int baseBattery;
};

struct Delivery {
    string id;
    int nodeId;
    int reward;
    int deadline;
    string status; // "pending", "delivered", "expired"
};

// 1. Custom Min-Heap (Binary Heap) for Dijkstra & Urgent Deadlines
template <typename T, typename Compare>
class MinHeap {
private:
    vector<T> data;
    Compare comp;

    void heapifyUp(int idx) {
        while (idx > 0) {
            int parent = (idx - 1) / 2;
            if (comp(data[idx], data[parent])) {
                swap(data[idx], data[parent]);
                idx = parent;
            } else {
                break;
            }
        }
    }

    void heapifyDown(int idx) {
        int n = (int)data.size();
        while (true) {
            int smallest = idx;
            int left = 2 * idx + 1;
            int right = 2 * idx + 2;
            if (left < n && comp(data[left], data[smallest])) smallest = left;
            if (right < n && comp(data[right], data[smallest])) smallest = right;
            if (smallest != idx) {
                swap(data[idx], data[smallest]);
                idx = smallest;
            } else {
                break;
            }
        }
    }

public:
    bool empty() const { return data.empty(); }
    int size() const { return (int)data.size(); }
    const T& peek() const { return data[0]; }

    void push(const T& val) {
        data.push_back(val);
        heapifyUp((int)data.size() - 1);
    }

    T pop() {
        T top = data[0];
        data[0] = data.back();
        data.pop_back();
        if (!data.empty()) heapifyDown(0);
        return top;
    }
};

// 2. Segment Tree for Dynamic Road-Cost Updates & Range Queries
class SegmentTree {
private:
    int n;
    vector<long long> sumTree;
    vector<int> maxTree;

    void build(const vector<int>& costs, int node, int l, int r) {
        if (l == r) {
            sumTree[node] = costs[l];
            maxTree[node] = costs[l];
            return;
        }
        int mid = (l + r) / 2;
        build(costs, 2 * node, l, mid);
        build(costs, 2 * node + 1, mid + 1, r);
        sumTree[node] = sumTree[2 * node] + sumTree[2 * node + 1];
        maxTree[node] = max(maxTree[2 * node], maxTree[2 * node + 1]);
    }

    void update(int node, int l, int r, int idx, int val) {
        if (l == r) {
            sumTree[node] = val;
            maxTree[node] = val;
            return;
        }
        int mid = (l + r) / 2;
        if (idx <= mid) update(2 * node, l, mid, idx, val);
        else update(2 * node + 1, mid + 1, r, idx, val);
        sumTree[node] = sumTree[2 * node] + sumTree[2 * node + 1];
        maxTree[node] = max(maxTree[2 * node], maxTree[2 * node + 1]);
    }

    long long querySum(int node, int l, int r, int ql, int qr) const {
        if (qr < l || r < ql) return 0;
        if (ql <= l && r <= qr) return sumTree[node];
        int mid = (l + r) / 2;
        return querySum(2 * node, l, mid, ql, qr) +
               querySum(2 * node + 1, mid + 1, r, ql, qr);
    }

public:
    SegmentTree(const vector<int>& costs) {
        n = (int)costs.size();
        sumTree.assign(4 * n, 0);
        maxTree.assign(4 * n, 0);
        if (n > 0) build(costs, 1, 0, n - 1);
    }

    void updateCost(int idx, int newCost) { update(1, 0, n - 1, idx, newCost); }
    long long totalNetworkCost() const { return querySum(1, 0, n - 1, 0, n - 1); }
    int maxEdgeCost() const { return n > 0 ? maxTree[1] : 0; }
};

// 3. Divide & Conquer: Merge Sort for Delivery Batches by Deadline
void mergeDeliveries(vector<Delivery>& arr, int l, int m, int r) {
    vector<Delivery> left(arr.begin() + l, arr.begin() + m + 1);
    vector<Delivery> right(arr.begin() + m + 1, arr.begin() + r + 1);
    int i = 0, j = 0, k = l;
    while (i < (int)left.size() && j < (int)right.size()) {
        if (left[i].deadline < right[j].deadline ||
            (left[i].deadline == right[j].deadline && left[i].reward > right[j].reward)) {
            arr[k++] = left[i++];
        } else {
            arr[k++] = right[j++];
        }
    }
    while (i < (int)left.size()) arr[k++] = left[i++];
    while (j < (int)right.size()) arr[k++] = right[j++];
}

void mergeSortDeliveries(vector<Delivery>& arr, int l, int r) {
    if (l >= r) return;
    int m = l + (r - l) / 2;
    mergeSortDeliveries(arr, l, m);
    mergeSortDeliveries(arr, m + 1, r);
    mergeDeliveries(arr, l, m, r);
}

// 4. Floyd-Warshall All-Pairs Shortest Path — O(V^3)
// Recomputed whenever road costs change, giving O(1) distance lookups.
vector<vector<int>> floydWarshall(
    int numNodes,
    const vector<RoadEdge>& roads,
    const vector<int>& liveCosts
) {
    const int INF = 999999;
    vector<vector<int>> dist(numNodes, vector<int>(numNodes, INF));
    for (int i = 0; i < numNodes; i++) dist[i][i] = 0;

    for (int i = 0; i < (int)roads.size(); i++) {
        int cost = liveCosts[i];
        if (cost >= INF) continue;
        int u = roads[i].from;
        int v = roads[i].to;
        dist[u][v] = min(dist[u][v], cost);
        dist[v][u] = min(dist[v][u], cost);
    }

    for (int k = 0; k < numNodes; k++) {
        for (int i = 0; i < numNodes; i++) {
            if (dist[i][k] >= INF) continue;
            for (int j = 0; j < numNodes; j++) {
                if (dist[k][j] >= INF) continue;
                dist[i][j] = min(dist[i][j], dist[i][k] + dist[k][j]);
            }
        }
    }
    return dist;
}

// 5. Dynamic Programming: 0/1 Knapsack for Max Reward under Time Capacity T
pair<int, vector<string>> dpMaxReward(
    const vector<Delivery>& pending,
    const vector<int>& travelTimes,
    int timeCap
) {
    int n = (int)pending.size();
    vector<vector<int>> dp(n + 1, vector<int>(timeCap + 1, 0));

    for (int i = 1; i <= n; i++) {
        int cost = travelTimes[i - 1];
        int val = pending[i - 1].reward;
        for (int t = 0; t <= timeCap; t++) {
            dp[i][t] = dp[i - 1][t];
            if (cost <= t && cost < 999999) {
                dp[i][t] = max(dp[i][t], dp[i - 1][t - cost] + val);
            }
        }
    }

    vector<string> chosen;
    int t = timeCap;
    for (int i = n; i >= 1; i--) {
        if (dp[i][t] != dp[i - 1][t]) {
            chosen.push_back(pending[i - 1].id);
            t -= travelTimes[i - 1];
        }
    }
    reverse(chosen.begin(), chosen.end());
    return {dp[n][timeCap], chosen};
}

// 6. Backtracking: Find exact sequence satisfying all deadlines using O(1) Floyd lookups
void backtrackSequence(
    int currNode,
    int elapsedTime,
    int totalReward,
    const vector<Delivery>& pending,
    vector<bool>& used,
    vector<string>& currentSeq,
    int& bestReward,
    vector<string>& bestSeq,
    const vector<vector<int>>& floydDist
) {
    if (totalReward > bestReward) {
        bestReward = totalReward;
        bestSeq = currentSeq;
    }

    for (int i = 0; i < (int)pending.size(); i++) {
        if (used[i]) continue;
        int travel = floydDist[currNode][pending[i].nodeId];
        if (travel >= 999999) continue;
        if (elapsedTime + travel > pending[i].deadline) continue; // Prune!

        used[i] = true;
        currentSeq.push_back(pending[i].id);
        backtrackSequence(
            pending[i].nodeId,
            elapsedTime + travel,
            totalReward + pending[i].reward,
            pending,
            used,
            currentSeq,
            bestReward,
            bestSeq,
            floydDist
        );
        currentSeq.pop_back();
        used[i] = false;
    }
}

int main() {
    const int NUM_NODES = 20;
    vector<RoadEdge> roads = {
        // East-West Aligned Avenues
        {"0-1", 0, 1, 4, 8}, {"1-2", 1, 2, 4, 8}, {"2-3", 2, 3, 5, 10}, {"3-4", 3, 4, 4, 8},
        {"5-6", 5, 6, 3, 6}, {"6-7", 6, 7, 4, 8}, {"7-8", 7, 8, 5, 10}, {"8-9", 8, 9, 4, 8},
        {"10-11", 10, 11, 4, 8}, {"11-12", 11, 12, 4, 8}, {"12-13", 12, 13, 5, 10}, {"13-14", 13, 14, 4, 8},
        {"15-16", 15, 16, 4, 8}, {"16-17", 16, 17, 4, 8}, {"17-18", 17, 18, 5, 10}, {"18-19", 18, 19, 4, 8},
        // North-South Aligned Streets
        {"0-5", 0, 5, 4, 8}, {"5-10", 5, 10, 4, 8}, {"10-15", 10, 15, 4, 8},
        {"1-6", 1, 6, 3, 6}, {"6-11", 6, 11, 4, 8}, {"11-16", 11, 16, 4, 8},
        {"2-7", 2, 7, 4, 8}, {"7-12", 7, 12, 4, 8}, {"12-17", 12, 17, 4, 8},
        {"3-8", 3, 8, 4, 8}, {"8-13", 8, 13, 4, 8}, {"13-18", 13, 18, 4, 8},
        {"4-9", 4, 9, 4, 8}, {"9-14", 9, 14, 4, 8}, {"14-19", 14, 19, 4, 8},
        // Express Shortcuts
        {"0-6", 0, 6, 4, 7}, {"7-11", 7, 11, 4, 7}, {"2-8", 2, 8, 5, 9},
        {"13-19", 13, 19, 4, 7}, {"10-16", 10, 16, 4, 7}
    };

    vector<int> liveCosts(roads.size());
    for (int i = 0; i < (int)roads.size(); i++) {
        liveCosts[i] = roads[i].baseTime;
    }

    SegmentTree segTree(liveCosts);
    vector<vector<int>> floydDist = floydWarshall(NUM_NODES, roads, liveCosts);

    // Hash Map for O(1) delivery status tracking
    unordered_map<string, Delivery> deliveryMap;
    vector<Delivery> batch = {
        {"B", 4,  55, 28, "pending"},
        {"A", 1,  15, 10, "pending"},
        {"C", 11, 30, 16, "pending"},
        {"D", 18, 45, 24, "pending"}
    };
    for (const auto& d : batch) deliveryMap[d.id] = d;

    cout << "=== Clockwork Courier: Smart City EV Dispatch Engine (20-Node Network) ===\n";
    cout << "Segment Tree Initial Network Cost: " << segTree.totalNetworkCost() << "m\n";

    // Merge Sort by deadline
    mergeSortDeliveries(batch, 0, (int)batch.size() - 1);
    cout << "Merge Sort (by deadline): ";
    for (const auto& d : batch) cout << d.id << "(d=" << d.deadline << "m) ";
    cout << "\n";

    // Floyd-Warshall O(1) lookups from Depot (Node 5)
    vector<int> travelTimes;
    for (const auto& d : batch) {
        int cost = floydDist[5][d.nodeId];
        travelTimes.push_back(cost);
        cout << "Floyd 5 -> " << d.nodeId << " (" << d.id << "): " << cost << "m\n";
    }

    // DP Optimal Batch (Time = 30m)
    auto dpRes = dpMaxReward(batch, travelTimes, 30);
    cout << "DP Max Reward (T=30m): " << dpRes.first << " pts | Orders: ";
    for (const auto& id : dpRes.second) cout << id << " ";
    cout << "\n";

    // Backtracking Exact Sequence
    vector<bool> used(batch.size(), false);
    vector<string> currSeq, bestSeq;
    int bestReward = 0;
    backtrackSequence(5, 0, 0, batch, used, currSeq, bestReward, bestSeq, floydDist);
    cout << "Backtracking Valid Sequence: ";
    for (const auto& id : bestSeq) cout << id << " ";
    cout << "(" << bestReward << " pts)\n";

    // Live Demo: Block road 5-6 (index 4) and recompute Floyd-Warshall
    liveCosts[4] = 999999;
    segTree.updateCost(4, 999999);
    floydDist = floydWarshall(NUM_NODES, roads, liveCosts);
    cout << "After Blocking Road 5-6 -> Floyd 5 -> 1: " << floydDist[5][1] << "m\n";

    return 0;
}
