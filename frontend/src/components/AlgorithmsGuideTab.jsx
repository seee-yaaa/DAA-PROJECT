import React, { useState } from 'react';
import { BookOpen, Cpu, GitBranch, Layers, Route } from 'lucide-react';
import AlgoVisualizer from './AlgoVisualizer';

const ALGOS = [
  {
    id: 'mergesort',
    name: 'Merge Sort',
    chapter: 'Chapter 2 · Divide & Conquer',
    complexity: 'Time: O(n log n) | Space: O(n)',
    icon: Layers,
    purpose:
      'Sorts all Active Requests by earliest SLA deadline (and highest value on ties) so urgent deliveries are always handled first.',
    why: 'Instead of comparing every pair like Bubble Sort O(n²), Merge Sort splits the list in half recursively and merges already-sorted halves in linear time—staying fast even when you inject many custom requests.',
    exampleTitle: 'Deep Walkthrough: Sorting Batch 1 Requests',
    exampleSteps: [
      'Unsorted Batch Arrives: [B (due 28m, +55), A (due 10m, +15), D (due 24m, +45), C (due 16m, +30)].',
      'Divide Phase: Split into Left Half [B:28m, A:10m] and Right Half [D:24m, C:16m], then down to single elements.',
      'Conquer Phase: Compare pairs—10m < 28m gives [A:10m, B:28m]; 16m < 24m gives [C:16m, D:24m].',
      'Merge Phase: Compare heads of both halves (10m vs 16m → pick A; 28m vs 16m → pick C; 28m vs 24m → pick D; remaining B).',
      'Final Priority Queue: [A (10m) → C (16m) → D (24m) → B (28m)].',
    ],
  },
  {
    id: 'floyd',
    name: 'Floyd-Warshall',
    chapter: 'Chapter 4 · Graph Optimizations',
    complexity: 'Time: O(V³) | Query: O(1) | Space: O(V²)',
    icon: Route,
    purpose:
      'Precomputes the shortest travel time and battery cost between every pair of the 20 city intersections in one 20×20 matrix.',
    why: 'Because 20³ = 8,000 operations takes under 0.2ms, Floyd-Warshall updates the entire city whenever you block a road or add 2× traffic—giving Backtracking and 0/1 Knapsack instant O(1) distance lookups.',
    exampleTitle: 'Deep Walkthrough: Rerouting Around Blocked Road 5-6',
    exampleSteps: [
      'Initial State: From Central Depot (Node 5) to Tech Plaza (Node 1), the fastest path is 5 → 6 → 1 = 3m + 3m = 6m. So dist[5][1] = 6m.',
      'Incident Occurs: Road 5-6 is clicked and blocked (edge cost becomes ∞). Direct path 5 → 6 → 1 is broken.',
      'Intermediate Node Check (k = 0, North Gate): Floyd-Warshall checks dist[5][0] + dist[0][1] = 4m + 4m = 8m.',
      'Matrix Update: Since 8m < ∞, dist[5][1] updates to 8m and nextNode[5][1] updates to 0.',
      'Live Result: The blue route on the map immediately switches to 5 → 0 → 1 (8m, 16% battery).',
    ],
  },
  {
    id: 'knapsack',
    name: '0/1 Knapsack (DP)',
    chapter: 'Chapter 5 · Dynamic Programming',
    complexity: 'Time: O(n · T) | Space: O(n · T)',
    icon: Cpu,
    purpose:
      'Computes the maximum deliverable value achievable within the remaining Fleet Window T without checking all 2ⁿ combinations.',
    why: 'Each request is 0/1 (either complete it or skip it). By storing subproblem answers in dp[i][t] ("max value using first i requests in t minutes"), the system benchmarks the theoretical best value for your Fleet Window.',
    exampleTitle: 'Deep Walkthrough: Choosing Best Subset for T = 15 mins',
    exampleSteps: [
      'Available Requests: A (weight=6m, val=+15), C (weight=7m, val=+30), B (weight=12m, val=+55).',
      'Row 1 (Consider A): For t >= 6m, taking A gives dp[1][t] = 15.',
      'Row 2 (Consider C): At t = 13m..15m, we can fit BOTH A and C (6m + 7m = 13m <= 15m), giving dp[2][15] = 15 + 30 = 45.',
      'Row 3 (Consider B): At t = 12m..15m, taking B alone uses 12m and gives 55. Since 55 > 45, DP replaces {A, C} with {B}.',
      'Final DP Answer: Maximum deliverable value in 15m is 55 (Order B).',
    ],
  },
  {
    id: 'backtracking',
    name: 'Backtracking Tour',
    chapter: 'Chapter 6 · Backtracking',
    complexity: 'Worst Case: O(bᵈ) (pruned early)',
    icon: GitBranch,
    purpose:
      'Finds the exact multi-stop driving sequence (e.g., C → B) that satisfies every individual SLA deadline and battery limit.',
    why: 'Unlike 0/1 Knapsack (which only checks total time), Backtracking simulates the actual driving order step-by-step using Floyd-Warshall distances and immediately prunes any branch that misses a deadline or runs out of battery.',
    exampleTitle: 'Deep Walkthrough: Selecting C → B Over B → A',
    exampleSteps: [
      'Starting at Central Depot (Node 5, 0m elapsed): A (due 10m, +15), C (due 16m, +30), B (due 28m, +55).',
      'Branch 1 (Try C first): Floyd-Warshall gives Depot → C = 7m (7m <= 16m ✅). Total so far = 30.',
      'Extend Branch 1 (C → B): Floyd-Warshall gives C → B = 15m. Cumulative time = 7 + 15 = 22m (22m <= 28m ✅). Total = 85!',
      'Backtrack to Depot & Try Branch 2 (B first): Depot → B = 19m (19m <= 28m ✅), then B → A = 12m → 19 + 12 = 31m (> 10m deadline ❌).',
      'Prune Branch 2 immediately! Best valid tour is C → B (+85 value), used by Follow & Auto-Dispatch.',
    ],
  },
];

export default function AlgorithmsGuideTab() {
  const [activeAlgoId, setActiveAlgoId] = useState('mergesort');
  const current = ALGOS.find((a) => a.id === activeAlgoId) || ALGOS[0];
  const Icon = current.icon;

  return (
    <div className="tab-page algo-page-centered">
      {/* Sub-tabs for each algorithm */}
      <div className="algo-subtabs" role="tablist" aria-label="Algorithm explanations">
        {ALGOS.map((algo) => {
          const TabIcon = algo.icon;
          return (
            <button
              key={algo.id}
              className={`algo-subtab ${activeAlgoId === algo.id ? 'active' : ''}`}
              onClick={() => setActiveAlgoId(algo.id)}
            >
              <TabIcon size={15} />
              <span>{algo.name}</span>
            </button>
          );
        })}
      </div>

      {/* Centered Single-Column Deep Explanation + Middle Visualizer */}
      <section className="card algo-detail-card">
        <div className="algo-detail-header">
          <div className="algo-title-block">
            <div className="info-icon blue">
              <Icon size={20} />
            </div>
            <div>
              <span className="algo-chapter">{current.chapter}</span>
              <h2>{current.name}</h2>
            </div>
          </div>
          <span className="complexity-badge">{current.complexity}</span>
        </div>

        <div className="algo-single-flow">
          {/* 1. Overview */}
          <div className="algo-section">
            <h3>
              <BookOpen size={15} /> What It Decides in Clockwork Courier
            </h3>
            <p>{current.purpose}</p>
            <p className="muted-p">{current.why}</p>
          </div>

          {/* 2. Centered Deep Visualiser in the Middle */}
          <div className="viz-center-wrap">
            <AlgoVisualizer algoId={current.id} />
          </div>

          {/* 3. Deep Step-by-Step Example */}
          <div className="algo-section deep-example-box">
            <h3>{current.exampleTitle}</h3>
            <ol className="example-steps">
              {current.exampleSteps.map((step, idx) => (
                <li key={idx}>{step}</li>
              ))}
            </ol>
          </div>
        </div>
      </section>
    </div>
  );
}
