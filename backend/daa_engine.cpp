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

// 4. Dijkstra Shortest Path using Adjacency List + MinHeap
struct AdjItem { int to; int roadIdx; };
struct HeapNode { int node; int dist; };
struct HeapNodeComp {
    bool operator()(const HeapNode& a, const HeapNode& b) const { return a.dist < b.dist; }
};

pair<int, vector<int>> dijkstra(
    int numNodes,
    const vector<vector<AdjItem>>& adj,
    const vector<int>& liveCosts,
    int start,
    int target
) {
    vector<int> dist(numNodes, INT_MAX);
    vector<int> parent(numNodes, -1);
    MinHeap<HeapNode, HeapNodeComp> pq;

    dist[start] = 0;
    pq.push({start, 0});

    while (!pq.empty()) {
        HeapNode curr = pq.pop();
        if (curr.dist > dist[curr.node]) continue;
        if (curr.node == target) break;

        for (const auto& edge : adj[curr.node]) {
            int cost = liveCosts[edge.roadIdx];
            if (cost >= 999999) continue; // Blocked
            if (dist[curr.node] + cost < dist[edge.to]) {
                dist[edge.to] = dist[curr.node] + cost;
                parent[edge.to] = curr.node;
                pq.push({edge.to, dist[edge.to]});
            }
        }
    }

    vector<int> path;
    if (dist[target] == INT_MAX) return {INT_MAX, path};
    for (int v = target; v != -1; v = parent[v]) path.push_back(v);
    reverse(path.begin(), path.end());
    return {dist[target], path};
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

// 6. Backtracking: Find Exact Sequence Satisfying All Deadlines
void backtrackSequence(
    int currNode,
    int elapsedTime,
    int totalReward,
    const vector<Delivery>& pending,
    vector<bool>& used,
    vector<string>& currentSeq,
    int& bestReward,
    vector<string>& bestSeq,
    int numNodes,
    const vector<vector<AdjItem>>& adj,
    const vector<int>& liveCosts
) {
    if (totalReward > bestReward) {
        bestReward = totalReward;
        bestSeq = currentSeq;
    }

    for (int i = 0; i < (int)pending.size(); i++) {
        if (used[i]) continue;
        auto res = dijkstra(numNodes, adj, liveCosts, currNode, pending[i].nodeId);
        int travel = res.first;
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
            numNodes,
            adj,
            liveCosts
        );
        currentSeq.pop_back();
        used[i] = false;
    }
}

int main() {
    const int NUM_NODES = 12;
    vector<RoadEdge> roads = {
        {"0-1", 0, 1, 4, 8},  {"1-2", 1, 2, 4, 8},  {"2-3", 2, 3, 5, 10},
        {"4-5", 4, 5, 3, 6},  {"5-6", 5, 6, 4, 8},  {"6-7", 6, 7, 5, 10},
        {"8-9", 8, 9, 4, 8},  {"9-10", 9, 10, 4, 8},{"10-11", 10, 11, 5, 10},
        {"0-4", 0, 4, 4, 8},  {"4-8", 4, 8, 4, 8},  {"1-5", 1, 5, 3, 6},
        {"5-9", 5, 9, 4, 8},  {"2-6", 2, 6, 4, 8},  {"6-10", 6, 10, 4, 8},
        {"3-7", 3, 7, 4, 8},  {"7-11", 7, 11, 4, 8}
    };

    vector<vector<AdjItem>> adj(NUM_NODES);
    vector<int> liveCosts(roads.size());
    for (int i = 0; i < (int)roads.size(); i++) {
        adj[roads[i].from].push_back({roads[i].to, i});
        adj[roads[i].to].push_back({roads[i].from, i});
        liveCosts[i] = roads[i].baseTime;
    }

    SegmentTree segTree(liveCosts);

    // Hash Map for O(1) delivery status tracking
    unordered_map<string, Delivery> deliveryMap;
    vector<Delivery> batch = {
        {"B", 3, 50, 25, "pending"},
        {"A", 1, 15, 8,  "pending"},
        {"C", 9, 30, 16, "pending"}
    };
    for (const auto& d : batch) deliveryMap[d.id] = d;

    cout << "=== Clockwork Courier C++ DAA Engine ===\n";
    cout << "Segment Tree Initial Network Cost: " << segTree.totalNetworkCost() << "m\n";

    // Merge Sort by deadline
    mergeSortDeliveries(batch, 0, (int)batch.size() - 1);
    cout << "Merge Sort (by deadline): ";
    for (const auto& d : batch) cout << d.id << "(d=" << d.deadline << "m) ";
    cout << "\n";

    // Dijkstra from Depot (Node 4)
    vector<int> travelTimes;
    for (const auto& d : batch) {
        auto res = dijkstra(NUM_NODES, adj, liveCosts, 4, d.nodeId);
        travelTimes.push_back(res.first);
        cout << "Dijkstra 4 -> " << d.nodeId << " (" << d.id << "): " << res.first << "m\n";
    }

    // DP Optimal Batch (Time = 25m)
    auto dpRes = dpMaxReward(batch, travelTimes, 25);
    cout << "DP Max Reward (T=25m): " << dpRes.first << " pts | Orders: ";
    for (const auto& id : dpRes.second) cout << id << " ";
    cout << "\n";

    // Backtracking Exact Sequence
    vector<bool> used(batch.size(), false);
    vector<string> currSeq, bestSeq;
    int bestReward = 0;
    backtrackSequence(4, 0, 0, batch, used, currSeq, bestReward, bestSeq, NUM_NODES, adj, liveCosts);
    cout << "Backtracking Valid Sequence: ";
    for (const auto& id : bestSeq) cout << id << " ";
    cout << "(" << bestReward << " pts)\n";

    // Live Demo: Block road 4-5 (index 3) via Segment Tree
    liveCosts[3] = 999999;
    segTree.updateCost(3, 999999);
    auto rerouted = dijkstra(NUM_NODES, adj, liveCosts, 4, 1);
    cout << "After Blocking Road 4-5 -> Dijkstra 4 -> 1: " << rerouted.first << "m\n";

    return 0;
}
