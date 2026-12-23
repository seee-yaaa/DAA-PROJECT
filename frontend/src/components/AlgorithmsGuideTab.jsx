import React, { useState } from 'react';
import { BookOpen, CheckCircle2, Cpu, GitBranch, Layers, Route } from 'lucide-react';
import AlgoVisualizer from './AlgoVisualizer';

const ALGOS = [
  {
    id: 'mergesort',
    name: 'Merge Sort',
    chapter: 'Chapter 2 · Divide & Conquer',
    complexity: 'Time: O(n log n) | Space: O(n)',
    icon: Layers,
    highlights: [
      { label: 'Role', value: 'Sorts Active Requests by earliest delivery deadline' },
      { label: 'Tie-Breaker', value: 'Higher delivery value comes first' },
      { label: 'Advantage', value: 'Guaranteed O(n log n) even with custom requests' },
    ],
    exampleTitle: 'Step-by-Step Breakdown (Batch 1)',
    exampleSteps: [
      { title: 'Divide', detail: 'Split [B: 28m, A: 10m, D: 24m, C: 16m] into singletons' },
      { title: 'Conquer', detail: 'Sort pairs → [A: 10m, B: 28m] and [C: 16m, D: 24m]' },
      { title: 'Merge', detail: 'Final queue: [A (10m) → C (16m) → D (24m) → B (28m)]' },
    ],
  },
  {
    id: 'floyd',
    name: 'Floyd-Warshall',
    chapter: 'Chapter 4 · Graph Optimizations',
    complexity: 'Time: O(V³) | Query: O(1) | Space: O(V²)',
    icon: Route,
    highlights: [
      { label: 'Role', value: 'Precomputes 20×20 all-pairs shortest time & battery' },
      { label: 'When It Runs', value: 'Only on road blockage or 2× traffic toggle (< 0.2ms)' },
      { label: 'Advantage', value: 'O(1) distance lookups for Knapsack & Backtracking' },
    ],
    exampleTitle: 'Step-by-Step Breakdown (Road 5-6 Blocked)',
    exampleSteps: [
      { title: 'Incident', detail: 'Road 5-6 blocked → dist[5][1] resets from 6m to ∞' },
      { title: 'Test k = 0', detail: 'Check North Gate (0): 5 → 0 (4m) + 0 → 1 (4m) = 8m < ∞' },
      { title: 'Reroute', detail: 'Blue path switches to 5 → 0 → 1 (8m, 16% battery)' },
    ],
  },
  {
    id: 'knapsack',
    name: '0/1 Knapsack (Dynamic Programming)',
    chapter: 'Chapter 5 · Dynamic Programming',
    complexity: 'Time: O(n · T) | Space: O(n · T)',
    icon: Cpu,
    highlights: [
      { label: 'Capacity (T)', value: 'Remaining Fleet Window in minutes' },
      { label: 'Items (0/1)', value: 'Each request: weight = travel time, value = reward' },
      { label: 'Advantage', value: 'Avoids O(2ⁿ) brute-force subset enumeration' },
    ],
    exampleTitle: 'Step-by-Step Breakdown (T = 15m)',
    exampleSteps: [
      { title: 'Row 1-2 (A, C)', detail: 'A (6m, +15) and C (7m, +30) fit together → 45 pts in 13m' },
      { title: 'Row 3 (B)', detail: 'B alone takes 12m and yields +55 points (55 > 45)' },
      { title: 'Best Result', detail: 'Max value in 15m window = +55 points (Order B)' },
    ],
  },
  {
    id: 'backtracking',
    name: 'Backtracking Tour',
    chapter: 'Chapter 6 · Backtracking',
    complexity: 'Worst Case: O(bᵈ) (pruned early)',
    icon: GitBranch,
    highlights: [
      { label: 'Role', value: 'Finds exact multi-stop sequence (used by Auto-Dispatch)' },
      { label: 'Constraints', value: 'Checks individual delivery deadlines & battery' },
      { label: 'Pruning', value: 'Stops exploring any branch the instant a rule fails' },
    ],
    exampleTitle: 'Step-by-Step Breakdown (From Depot 5)',
    exampleSteps: [
      { title: 'Branch 1 (C → B)', detail: 'Depot → C (7m ≤ 16m ✅) → B (22m ≤ 28m ✅) = +85' },
      { title: 'Branch 2 (B → A)', detail: 'Depot → B (19m) → A (31m > 10m ❌) → Pruned!' },
      { title: 'Optimal Tour', detail: 'Winner = C → B (+85 value)' },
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

      {/* Centered Single-Column Explanation + Middle Visualizer */}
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
          {/* 1. Scannable Key Points */}
          <div className="algo-highlights-grid">
            {current.highlights.map((h) => (
              <div key={h.label} className="algo-highlight-card">
                <span className="hl-label">{h.label}</span>
                <span className="hl-value">{h.value}</span>
              </div>
            ))}
          </div>

          {/* 2. Centered Deep Visualiser in the Middle */}
          <div className="viz-center-wrap">
            <AlgoVisualizer algoId={current.id} />
          </div>

          {/* 3. Visual Step Cards */}
          <div className="algo-section">
            <h3>
              <BookOpen size={15} /> {current.exampleTitle}
            </h3>
            <div className="step-cards-grid">
              {current.exampleSteps.map((st, idx) => (
                <div key={idx} className="step-card">
                  <div className="step-card-head">
                    <span className="step-card-num">{idx + 1}</span>
                    <strong>{st.title}</strong>
                    {idx === current.exampleSteps.length - 1 && (
                      <CheckCircle2 size={14} className="stat-icon green" style={{ marginLeft: 'auto' }} />
                    )}
                  </div>
                  <div className="step-card-detail">{st.detail}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
