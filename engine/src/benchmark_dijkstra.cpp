#include "Dijkstra.hpp"
#include "DijkstraLinearScan.hpp"
#include "GameState.hpp"
#include "Graph.hpp"

#include <algorithm>
#include <cassert>
#include <chrono>
#include <cstdint>
#include <iomanip>
#include <iostream>
#include <numeric>
#include <random>
#include <string>
#include <utility>
#include <vector>

namespace {

constexpr unsigned int kRandomSeed = 42;

enum class DensityRegime {
    Sparse,
    Medium,
    Dense
};

std::string regimeName(DensityRegime regime) {
    switch (regime) {
        case DensityRegime::Sparse:
            return "sparse";
        case DensityRegime::Medium:
            return "medium";
        case DensityRegime::Dense:
            return "dense";
    }
    return "unknown";
}

struct GeneratedGraph {
    Graph graph;
    std::size_t edgeCount = 0;
    double density = 0.0;
};

std::size_t targetEdgeCount(int v, DensityRegime regime) {
    const std::size_t n = static_cast<std::size_t>(v);
    const std::size_t maxEdges = n * (n - 1) / 2;
    const std::size_t minEdges = n - 1;
    std::size_t target = minEdges;

    switch (regime) {
        case DensityRegime::Sparse:
            target = 2 * n;
            break;
        case DensityRegime::Medium:
            target = maxEdges / 4;
            break;
        case DensityRegime::Dense:
            target = (maxEdges * 3) / 4;
            break;
    }
    return std::clamp(target, minEdges, maxEdges);
}

GeneratedGraph generateConnectedGraph(int v, DensityRegime regime) {
    std::mt19937 rng(
        kRandomSeed + static_cast<unsigned int>(v) * 31U +
        static_cast<unsigned int>(regime) * 101U
    );
    std::uniform_int_distribution<int> timeDist(1, 50);
    std::uniform_int_distribution<int> energyDist(1, 15);

    const std::size_t n = static_cast<std::size_t>(v);
    const std::size_t maxEdges = n * (n - 1) / 2;
    const std::size_t target = targetEdgeCount(v, regime);

    Graph g(v);
    std::vector<std::uint8_t> used(n * n, 0);
    std::size_t added = 0;

    // Step 1: Build a deterministic spanning tree so the graph is connected.
    for (int i = 1; i < v; ++i) {
        std::uniform_int_distribution<int> prevDist(0, i - 1);
        const int u = prevDist(rng);
        const bool ok = g.addRoad(u, i, timeDist(rng), energyDist(rng));
        assert(ok);
        used[static_cast<std::size_t>(u) * n + static_cast<std::size_t>(i)] = 1;
        used[static_cast<std::size_t>(i) * n + static_cast<std::size_t>(u)] = 1;
        ++added;
    }

    // Step 2: Sample remaining unique undirected pairs up to target edge count.
    if (added < target) {
        std::vector<std::pair<int, int>> pool;
        pool.reserve(maxEdges - added);
        for (int u = 0; u < v; ++u) {
            for (int w = u + 1; w < v; ++w) {
                if (!used[static_cast<std::size_t>(u) * n + static_cast<std::size_t>(w)]) {
                    pool.emplace_back(u, w);
                }
            }
        }
        std::shuffle(pool.begin(), pool.end(), rng);
        const std::size_t need = std::min(target - added, pool.size());
        for (std::size_t idx = 0; idx < need; ++idx) {
            const bool ok = g.addRoad(
                pool[idx].first, pool[idx].second, timeDist(rng), energyDist(rng)
            );
            assert(ok);
            ++added;
        }
    }

    const double density = static_cast<double>(added) / static_cast<double>(maxEdges);
    return GeneratedGraph{std::move(g), added, density};
}

bool verifyRouteValid(
    const Graph& graph,
    int source,
    int destination,
    int expectedTravelTime,
    const RouteResult& route
) {
    if (!route.reachable || route.totalTravelTime != expectedTravelTime || route.path.empty()) {
        return false;
    }
    if (route.path.front() != source || route.path.back() != destination) {
        return false;
    }
    long long sumTime = 0;
    long long sumEnergy = 0;
    for (std::size_t k = 0; k + 1 < route.path.size(); ++k) {
        const int u = route.path[k];
        const int w = route.path[k + 1];
        bool found = false;
        for (const Edge& e : graph.getNeighbors(u)) {
            if (e.to == w && e.open) {
                sumTime += e.travelTime;
                sumEnergy += e.energyCost;
                found = true;
                break;
            }
        }
        if (!found) {
            return false;
        }
    }
    return sumTime == route.totalTravelTime && sumEnergy == route.totalEnergy;
}

int iterationsFor(int v, DensityRegime regime) {
    if (v <= 50) return 200;
    if (v <= 150) return 40;
    if (v <= 300) return (regime == DensityRegime::Dense) ? 10 : 15;
    return (regime == DensityRegime::Dense) ? 4 : 6;
}

int trialsFor(int v) {
    if (v <= 150) return 9;
    if (v <= 300) return 7;
    return 5;
}

template <typename Fn>
double measureMedianMicroseconds(
    Fn fn,
    const Graph& graph,
    int source,
    int trials,
    int iterations,
    std::uint64_t& checksumSink
) {
    auto warmup = fn(graph, source);
    if (warmup.validSource && !warmup.dist.empty()) {
        checksumSink += static_cast<std::uint64_t>(warmup.dist.back());
    }

    std::vector<double> samplesUs;
    samplesUs.reserve(static_cast<std::size_t>(trials));

    for (int t = 0; t < trials; ++t) {
        const auto start = std::chrono::steady_clock::now();
        for (int iter = 0; iter < iterations; ++iter) {
            auto res = fn(graph, source);
            if (!res.dist.empty()) {
                checksumSink += static_cast<std::uint64_t>(res.dist.back()) +
                                static_cast<std::uint64_t>(res.energyTo.back());
            }
        }
        const auto end = std::chrono::steady_clock::now();
        const double totalUs =
            std::chrono::duration<double, std::micro>(end - start).count();
        samplesUs.push_back(totalUs / static_cast<double>(iterations));
    }

    std::sort(samplesUs.begin(), samplesUs.end());
    return samplesUs[samplesUs.size() / 2];
}

} // namespace

int main() {
    const std::vector<int> vertexCounts = {50, 150, 300, 600};
    const std::vector<DensityRegime> regimes = {
        DensityRegime::Sparse,
        DensityRegime::Medium,
        DensityRegime::Dense,
    };

    std::uint64_t checksumSink = 0;

    std::cout << "Clockwork Courier — Priority-Queue Dijkstra O((V+E)logV) vs "
              << "Linear-Scan Dijkstra O(V^2+E) Benchmark (seed=" << kRandomSeed << ")\n";
    std::cout << "Both algorithms use O(V+E) auxiliary space; graph density and constant factors "
              << "govern crossover.\n\n";

    std::cout << std::left
              << std::setw(9) << "Regime"
              << std::setw(6) << "V"
              << std::setw(9) << "E"
              << std::setw(10) << "Density"
              << std::setw(12) << "PQ(us)"
              << std::setw(13) << "Linear(us)"
              << "Match\n";
    std::cout << std::string(66, '-') << "\n";

    for (const DensityRegime regime : regimes) {
        for (const int v : vertexCounts) {
            const GeneratedGraph gen = generateConnectedGraph(v, regime);
            const int source = 0;

            const DijkstraResult pqRes = runDijkstra(gen.graph, source);
            const DijkstraResult linRes = runDijkstraLinearScan(gen.graph, source);
            const RouteResult pqRoute = findShortestRoute(gen.graph, source, v - 1);
            const RouteResult linRoute = findShortestRouteLinearScan(gen.graph, source, v - 1);

            const bool match =
                pqRes.validSource &&
                linRes.validSource &&
                pqRes.dist == linRes.dist &&
                verifyRouteValid(gen.graph, source, v - 1, pqRes.dist[v - 1], pqRoute) &&
                verifyRouteValid(gen.graph, source, v - 1, linRes.dist[v - 1], linRoute);
            assert(match);

            const int trials = trialsFor(v);
            const int iters = iterationsFor(v, regime);
            const double pqMedianUs =
                measureMedianMicroseconds(runDijkstra, gen.graph, source, trials, iters, checksumSink);
            const double linMedianUs =
                measureMedianMicroseconds(runDijkstraLinearScan, gen.graph, source, trials, iters, checksumSink);

            std::cout << std::left
                      << std::setw(9) << regimeName(regime)
                      << std::setw(6) << v
                      << std::setw(9) << gen.edgeCount
                      << std::setw(10) << std::fixed << std::setprecision(3) << gen.density
                      << std::setw(12) << std::fixed << std::setprecision(2) << pqMedianUs
                      << std::setw(13) << std::fixed << std::setprecision(2) << linMedianUs
                      << (match ? "PASS" : "FAIL") << "\n";
        }
    }

    std::cout << "\nBenchmark checksum sink: " << checksumSink << "\n";
    return 0;
}
