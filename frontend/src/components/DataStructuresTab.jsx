import React from 'react';
import { Binary, Database, GitFork, Grid3X3, Hash, Layers, Table2 } from 'lucide-react';

const DATA_STRUCTURES = [
  {
    id: 'graph',
    name: 'Weighted Undirected Graph',
    tag: '30 Nodes · 51 Roads',
    where: 'cityMap.js · pathfinding.js',
    icon: GitFork,
    tone: 'blue',
    why: [
      'Models intersections (depot, chargers, delivery points) and bidirectional roads.',
      'Stores both travel time and battery drain per edge for real-time rerouting.',
      'Supports instant edge removal (∞) for blockages and 2× weight for traffic.',
    ],
    visual: (
      <svg viewBox="0 0 260 96" className="ds-svg" aria-label="Weighted Graph Visual">
        <line x1="45" y1="68" x2="130" y2="26" stroke="#CBD5E1" strokeWidth="3" />
        <line x1="45" y1="68" x2="130" y2="72" stroke="#3977E8" strokeWidth="3.5" strokeDasharray="5 4" />
        <line x1="130" y1="26" x2="215" y2="48" stroke="#CBD5E1" strokeWidth="3" />
        <line x1="130" y1="72" x2="215" y2="48" stroke="#3977E8" strokeWidth="3.5" strokeDasharray="5 4" />
        <rect x="72" y="34" width="26" height="14" rx="7" fill="#FFFFFF" stroke="#CBD5E1" />
        <text x="85" y="44" textAnchor="middle" fontSize="8" fontWeight="700" fill="#475569">4m</text>
        <rect x="74" y="64" width="26" height="14" rx="7" fill="#EFF6FF" stroke="#93C5FD" />
        <text x="87" y="74" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2563EB">3m</text>
        <rect x="163" y="53" width="26" height="14" rx="7" fill="#EFF6FF" stroke="#93C5FD" />
        <text x="176" y="63" textAnchor="middle" fontSize="8" fontWeight="700" fill="#2563EB">4m</text>
        <circle cx="45" cy="68" r="13" fill="#3977E8" stroke="#FFF" strokeWidth="2" />
        <text x="45" y="71" textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFF">N5</text>
        <circle cx="130" cy="26" r="12" fill="#FFF" stroke="#94A3B8" strokeWidth="2" />
        <text x="130" y="29" textAnchor="middle" fontSize="8" fontWeight="700" fill="#1E293B">N0</text>
        <circle cx="130" cy="72" r="12" fill="#FFF" stroke="#10B981" strokeWidth="2" />
        <text x="130" y="75" textAnchor="middle" fontSize="8" fontWeight="700" fill="#059669">⚡</text>
        <circle cx="215" cy="48" r="13" fill="#F59E0B" stroke="#FFF" strokeWidth="2" />
        <text x="215" y="51" textAnchor="middle" fontSize="8" fontWeight="700" fill="#FFF">N11</text>
      </svg>
    ),
  },
  {
    id: 'matrix',
    name: '2D All-Pairs Matrices',
    tag: 'O(1) Lookup · 30×30',
    where: 'dist[][], bat[][], nextNode[][]',
    icon: Grid3X3,
    tone: 'purple',
    why: [
      'Stores precomputed shortest time & battery between every pair of intersections.',
      'nextNode[][] reconstructs the exact multi-hop road path without re-searching.',
      'Lets Knapsack, Backtracking, and Charger lookup query distances in O(1).',
    ],
    visual: (
      <div className="ds-mini-table-wrap">
        <table className="ds-mini-table">
          <thead>
            <tr>
              <th>From \ To</th>
              <th>N0</th>
              <th>N1</th>
              <th>CHG1</th>
              <th>N11</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>DEPOT (5)</td>
              <td>4m</td>
              <td className="ds-cell-hi">6m</td>
              <td>3m</td>
              <td>7m</td>
            </tr>
            <tr>
              <td>CHG1 (6)</td>
              <td>4m</td>
              <td>3m</td>
              <td>0m</td>
              <td>4m</td>
            </tr>
            <tr>
              <td>N11</td>
              <td>8m</td>
              <td>7m</td>
              <td>4m</td>
              <td>0m</td>
            </tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: 'dptable',
    name: '2D Dynamic Programming Table',
    tag: 'O(n · T) · dp[i][t]',
    where: 'dpKnapsackOrders in daaAlgorithms.js',
    icon: Table2,
    tone: 'blue',
    why: [
      'Rows represent pending requests; columns represent remaining Fleet Window minutes.',
      'Caches best subset reward for every capacity t so subproblems are never recomputed.',
      'Backtracks from dp[n][T] to recover the exact chosenIds subset.',
    ],
    visual: (
      <div className="ds-mini-table-wrap">
        <table className="ds-mini-table">
          <thead>
            <tr>
              <th>Request</th>
              <th>t=0m</th>
              <th>t=6m</th>
              <th>t=12m</th>
              <th>t=15m</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>A (6m, +15)</td>
              <td>0</td>
              <td>15</td>
              <td>15</td>
              <td>15</td>
            </tr>
            <tr>
              <td>C (7m, +30)</td>
              <td>0</td>
              <td>15</td>
              <td>30</td>
              <td>45</td>
            </tr>
            <tr>
              <td>B (12m, +55)</td>
              <td>0</td>
              <td>15</td>
              <td className="ds-cell-hi">55</td>
              <td className="ds-cell-hi">55</td>
            </tr>
          </tbody>
        </table>
      </div>
    ),
  },
  {
    id: 'setmap',
    name: 'Hash Sets & Lookup Maps',
    tag: 'O(1) Access · Set & Map',
    where: 'App.jsx · CityMap.jsx',
    icon: Hash,
    tone: 'green',
    why: [
      'blockedRoads & trafficRoads Sets track road incidents with instant .has() checks.',
      'arrivalTimeByNode Map records exact arrival times to trigger along-the-way deliveries.',
      'nodeMap & deliveryByNode Maps power fast rendering across 30 nodes and 51 roads.',
    ],
    visual: (
      <div className="ds-kv-grid">
        <div className="ds-kv-box">
          <span className="ds-kv-title">Set: blockedRoads</span>
          <div className="ds-kv-pills">
            <span className="ds-pill danger">"5-6"</span>
            <span className="ds-pill danger">"12-13"</span>
          </div>
        </div>
        <div className="ds-kv-box">
          <span className="ds-kv-title">Map: arrivalTimeByNode</span>
          <div className="ds-kv-pills">
            <span className="ds-pill blue">N6 → 3m</span>
            <span className="ds-pill blue">N11 → 7m</span>
          </div>
        </div>
      </div>
    ),
  },
  {
    id: 'heap',
    name: 'Min-Heap (Binary Heap Array)',
    tag: 'O(log n) Push/Pop',
    where: 'MinHeap in daaAlgorithms.js',
    icon: Binary,
    tone: 'amber',
    why: [
      'Stores deliveries as a complete binary tree inside a flat array.',
      'Keeps the earliest-deadline request at index 0 for O(1) peek.',
      'Used in the Compare benchmark to contrast O(log n) heap extraction vs O(n²) sort.',
    ],
    visual: (
      <svg viewBox="0 0 260 96" className="ds-svg" aria-label="Min-Heap Binary Tree Visual">
        <line x1="130" y1="24" x2="75" y2="54" stroke="#CBD5E1" strokeWidth="2.5" />
        <line x1="130" y1="24" x2="185" y2="54" stroke="#CBD5E1" strokeWidth="2.5" />
        <line x1="75" y1="54" x2="45" y2="80" stroke="#CBD5E1" strokeWidth="2" />
        <line x1="75" y1="54" x2="105" y2="80" stroke="#CBD5E1" strokeWidth="2" />
        <rect x="100" y="8" width="60" height="22" rx="8" fill="#F59E0B" />
        <text x="130" y="22" textAnchor="middle" fontSize="8.5" fontWeight="700" fill="#FFF">A · 10m</text>
        <rect x="46" y="42" width="58" height="20" rx="7" fill="#FEF3C7" stroke="#F59E0B" />
        <text x="75" y="55" textAnchor="middle" fontSize="8" fontWeight="700" fill="#B45309">E · 14m</text>
        <rect x="156" y="42" width="58" height="20" rx="7" fill="#FEF3C7" stroke="#F59E0B" />
        <text x="185" y="55" textAnchor="middle" fontSize="8" fontWeight="700" fill="#B45309">C · 16m</text>
        <rect x="20" y="72" width="50" height="18" rx="6" fill="#FFF" stroke="#CBD5E1" />
        <text x="45" y="84" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#475569">G · 20m</text>
        <rect x="80" y="72" width="50" height="18" rx="6" fill="#FFF" stroke="#CBD5E1" />
        <text x="105" y="84" textAnchor="middle" fontSize="7.5" fontWeight="600" fill="#475569">H · 24m</text>
      </svg>
    ),
  },
  {
    id: 'stack',
    name: 'Recursion Stack & Visited Array',
    tag: '7-Stop Search · Pruned',
    where: 'backtrackTour in daaAlgorithms.js',
    icon: Layers,
    tone: 'green',
    why: [
      'seq[] stack builds candidate delivery tours step-by-step and pops on backtrack.',
      'used[] boolean array prevents visiting the same request twice in one tour.',
      'Immediately prunes branches when deadline, Fleet Window, or battery is exceeded.',
    ],
    visual: (
      <div className="ds-stack-visual">
        <div className="ds-stack-frame valid">
          <span>Step 1: Depot → C (7m ≤ 16m)</span>
          <span className="ds-badge ok">Keep</span>
        </div>
        <div className="ds-stack-frame valid">
          <span>Step 2: C → B (22m ≤ 28m)</span>
          <span className="ds-badge ok">Best (+85)</span>
        </div>
        <div className="ds-stack-frame pruned">
          <span>Alt: B → A (31m &gt; 10m)</span>
          <span className="ds-badge fail">Pruned ✕</span>
        </div>
      </div>
    ),
  },
];

export default function DataStructuresTab() {
  return (
    <div className="tab-page">
      <section className="hero-card ds-hero">
        <div className="hero-badge">
          <Database size={12} style={{ verticalAlign: '-1px', marginRight: 5 }} />
          System Architecture &amp; Memory Model
        </div>
        <h2>Data Structures Used in Clockwork Courier</h2>
        <p className="hero-lead" style={{ marginBottom: 0 }}>
          Every algorithm in the dispatch pipeline relies on a specific data structure so road updates,
          subset optimization, and multi-stop routing finish in under a millisecond.
        </p>
      </section>

      <section className="ds-grid">
        {DATA_STRUCTURES.map((ds) => {
          const Icon = ds.icon;
          return (
            <article key={ds.id} className="card ds-card">
              <div className="ds-card-top">
                <div className="ds-title-wrap">
                  <div className={`info-icon ${ds.tone}`}>
                    <Icon size={19} />
                  </div>
                  <div>
                    <h3>{ds.name}</h3>
                    <span className="ds-where">{ds.where}</span>
                  </div>
                </div>
                <span className="complexity-badge">{ds.tag}</span>
              </div>

              <div className="ds-visual-box">{ds.visual}</div>

              <ul className="clean-list">
                {ds.why.map((point, idx) => (
                  <li key={idx}>{point}</li>
                ))}
              </ul>
            </article>
          );
        })}
      </section>
    </div>
  );
}
