import React, { useEffect, useState } from 'react';
import { Play, RotateCcw, SkipForward } from 'lucide-react';

const MERGE_STEPS = [
  {
    caption: '1. Unsorted active requests arrive: [B: 28m, A: 10m, D: 24m, C: 16m].',
    groups: [[{ id: 'B', d: 28 }, { id: 'A', d: 10 }, { id: 'D', d: 24 }, { id: 'C', d: 16 }]],
    tone: 'neutral',
  },
  {
    caption: '2. First Divide: Split the 4-element list into two halves of size 2.',
    groups: [
      [{ id: 'B', d: 28 }, { id: 'A', d: 10 }],
      [{ id: 'D', d: 24 }, { id: 'C', d: 16 }],
    ],
    tone: 'split',
  },
  {
    caption: '3. Deepest Divide: Split into 4 single-element lists (base case).',
    groups: [
      [{ id: 'B', d: 28 }],
      [{ id: 'A', d: 10 }],
      [{ id: 'D', d: 24 }],
      [{ id: 'C', d: 16 }],
    ],
    tone: 'split',
  },
  {
    caption: '4. Conquer Left: Compare B(28m) vs A(10m) → A comes first → [A:10m, B:28m].',
    groups: [
      [{ id: 'A', d: 10 }, { id: 'B', d: 28 }],
      [{ id: 'D', d: 24 }],
      [{ id: 'C', d: 16 }],
    ],
    tone: 'sort',
  },
  {
    caption: '5. Conquer Right: Compare D(24m) vs C(16m) → C comes first → [C:16m, D:24m].',
    groups: [
      [{ id: 'A', d: 10 }, { id: 'B', d: 28 }],
      [{ id: 'C', d: 16 }, { id: 'D', d: 24 }],
    ],
    tone: 'sort',
  },
  {
    caption: '6. Merging: Compare heads (10m < 16m → pick A), then (16m < 28m → pick C), then (24m < 28m → pick D).',
    groups: [
      [{ id: 'A', d: 10 }, { id: 'C', d: 16 }, { id: 'D', d: 24 }],
      [{ id: 'B', d: 28 }],
    ],
    tone: 'sort',
  },
  {
    caption: '7. Final Merged Queue: [A:10m → C:16m → D:24m → B:28m] sorted in O(n log n)!',
    groups: [[{ id: 'A', d: 10 }, { id: 'C', d: 16 }, { id: 'D', d: 24 }, { id: 'B', d: 28 }]],
    tone: 'done',
  },
];

const FLOYD_STEPS = [
  {
    caption: '1. Initial shortest path: Depot (5) → Greenway (6) → Tech Plaza (1) = 3m + 3m = 6m.',
    blocked: false,
    testingK: false,
    highlight5to0: false,
    highlight0to1: false,
    dist5to1: '6m',
    route: '5-6-1',
  },
  {
    caption: '2. Incident: Road 5-6 is BLOCKED (cost becomes ∞). Direct path 5 → 6 → 1 is broken!',
    blocked: true,
    testingK: false,
    highlight5to0: false,
    highlight0to1: false,
    dist5to1: '6m (stale)',
    route: 'none',
  },
  {
    caption: '3. Matrix invalidated: dist[5][1] resets to ∞ while Floyd-Warshall recomputes.',
    blocked: true,
    testingK: false,
    highlight5to0: false,
    highlight0to1: false,
    dist5to1: '∞',
    route: 'none',
  },
  {
    caption: '4. Floyd tests intermediate node k = 0 (North Gate): checks first leg dist[5][0] = 4m.',
    blocked: true,
    testingK: true,
    highlight5to0: true,
    highlight0to1: false,
    dist5to1: '∞',
    route: 'none',
  },
  {
    caption: '5. Checks second leg dist[0][1] = 4m → Candidate route 5 → 0 → 1 = 4m + 4m = 8m.',
    blocked: true,
    testingK: true,
    highlight5to0: true,
    highlight0to1: true,
    dist5to1: '8m < ∞',
    route: 'none',
  },
  {
    caption: '6. Relaxation succeeds! Update dist[5][1] = 8m and nextNode[5][1] = 0.',
    blocked: true,
    testingK: false,
    highlight5to0: false,
    highlight0to1: false,
    dist5to1: '8m',
    route: '5-0-1',
  },
  {
    caption: '7. Reroute Complete: Blue path switches to 5 → 0 → 1 (8m). All 20×20 pairs ready in O(1)!',
    blocked: true,
    testingK: false,
    highlight5to0: false,
    highlight0to1: false,
    dist5to1: '8m',
    route: '5-0-1',
  },
];

const KNAPSACK_STEPS = [
  {
    caption: '1. Initialize DP Table for Capacity T = 15m. Base row (0 items) = 0 value everywhere.',
    row: 0,
    activeCol: -1,
    chosen: 'None (0m → +0)',
    fillPct: 0,
  },
  {
    caption: '2. Row 1 (Order A: 6m, +15): At t = 6m, A fits → dp[1][6] = 15.',
    row: 1,
    activeCol: 1,
    chosen: 'A (6m → +15)',
    fillPct: 40,
  },
  {
    caption: '3. Row 1 (t = 12m, 15m): Only A is available so far → dp[1][12] = 15, dp[1][15] = 15.',
    row: 1,
    activeCol: 3,
    chosen: 'A (6m → +15)',
    fillPct: 40,
  },
  {
    caption: '4. Row 2 (Order C: 7m, +30): At t = 12m, C alone fits (30 > 15) → dp[2][12] = 30.',
    row: 2,
    activeCol: 2,
    chosen: 'C (7m → +30)',
    fillPct: 47,
  },
  {
    caption: '5. Row 2 (t = 15m): BOTH A + C fit (6 + 7 = 13m <= 15m) → dp[2][15] = 15 + 30 = 45!',
    row: 2,
    activeCol: 3,
    chosen: 'A + C (13m → +45)',
    fillPct: 87,
  },
  {
    caption: '6. Row 3 (Order B: 12m, +55): At t = 12m, B alone gives 55 > 30 → dp[3][12] = 55!',
    row: 3,
    activeCol: 2,
    chosen: 'B alone (12m → +55)',
    fillPct: 80,
  },
  {
    caption: '7. Row 3 (t = 15m): Compare skip B (45) vs take B (55 + dp[2][3]=0) → Best = 55 (Order B)!',
    row: 3,
    activeCol: 3,
    chosen: 'B alone (12m → +55)',
    fillPct: 80,
  },
];

const BACKTRACK_STEPS = [
  { caption: '1. Start at Central Depot (Node 5, 0m elapsed, 0 value).', phase: 1 },
  { caption: '2. Explore Branch 1: Visit C first. Depot → C = 7m (<= 16m SLA ✅). Value = 30.', phase: 2 },
  { caption: '3. Extend Branch 1: From C → B takes 15m. Total = 22m (<= 28m SLA ✅). Value = 85!', phase: 3 },
  { caption: '4. Record bestTour = [C → B] (85 value). Backtrack to Depot to test other branches.', phase: 4 },
  { caption: '5. Explore Branch 2: Visit B first. Depot → B = 19m (<= 28m SLA ✅). Value = 55.', phase: 5 },
  { caption: '6. Extend Branch 2: From B → A takes 12m. Total = 19 + 12 = 31m (> 10m SLA ❌)!', phase: 6 },
  { caption: '7. PRUNE Branch 2 immediately & backtrack! Final optimal tour: C → B (+85 value).', phase: 7 },
];

export default function AlgoVisualizer({ algoId }) {
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);

  const maxSteps =
    algoId === 'mergesort'
      ? MERGE_STEPS.length
      : algoId === 'floyd'
      ? FLOYD_STEPS.length
      : algoId === 'knapsack'
      ? KNAPSACK_STEPS.length
      : BACKTRACK_STEPS.length;

  useEffect(() => {
    setStep(0);
    setPlaying(false);
  }, [algoId]);

  useEffect(() => {
    if (!playing) return;
    if (step >= maxSteps - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(() => setStep((s) => s + 1), 1500);
    return () => clearTimeout(timer);
  }, [playing, step, maxSteps]);

  const currentCaption =
    algoId === 'mergesort'
      ? MERGE_STEPS[step].caption
      : algoId === 'floyd'
      ? FLOYD_STEPS[step].caption
      : algoId === 'knapsack'
      ? KNAPSACK_STEPS[step].caption
      : BACKTRACK_STEPS[step].caption;

  return (
    <div className="viz-box">
      <div className="viz-header">
        <span className="viz-title">Interactive Visual Walkthrough</span>
        <div className="viz-controls">
          <button
            className="btn-mini primary-fill"
            onClick={() => {
              if (step >= maxSteps - 1) setStep(0);
              setPlaying((p) => !p);
            }}
          >
            <Play size={12} /> {playing ? 'Pause' : 'Auto Play'}
          </button>
          <button
            className="btn-mini"
            onClick={() => {
              setPlaying(false);
              setStep((s) => (s + 1) % maxSteps);
            }}
          >
            <SkipForward size={12} /> Step ({step + 1}/{maxSteps})
          </button>
          <button
            className="btn-mini"
            onClick={() => {
              setPlaying(false);
              setStep(0);
            }}
          >
            <RotateCcw size={12} />
          </button>
        </div>
      </div>

      <div className="viz-caption">{currentCaption}</div>

      {/* 1. Merge Sort Visual */}
      {algoId === 'mergesort' && (
        <div className="viz-mergesort">
          {MERGE_STEPS[step].groups.map((grp, gIdx) => (
            <div key={gIdx} className={`ms-group ${MERGE_STEPS[step].tone}`}>
              {grp.map((item) => (
                <div key={item.id} className="ms-pill">
                  <span className="ms-id">{item.id}</span>
                  <span className="ms-bar-wrap">
                    <span className="ms-bar" style={{ width: `${(item.d / 30) * 100}%` }} />
                  </span>
                  <span className="ms-time">{item.d}m</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* 2. Floyd-Warshall Visual */}
      {algoId === 'floyd' && (() => {
        const fs = FLOYD_STEPS[step];
        return (
          <div className="viz-floyd">
            <svg viewBox="0 0 360 155" className="viz-svg">
              <line x1="70" y1="115" x2="70" y2="35" stroke={fs.highlight5to0 ? '#F59E0B' : '#D5D9DC'} strokeWidth="8" strokeLinecap="round" />
              <line x1="70" y1="35" x2="290" y2="35" stroke={fs.highlight0to1 ? '#F59E0B' : '#D5D9DC'} strokeWidth="8" strokeLinecap="round" />
              <line x1="70" y1="115" x2="290" y2="115" stroke="#D5D9DC" strokeWidth="8" strokeLinecap="round" />
              <line x1="290" y1="115" x2="290" y2="35" stroke="#D5D9DC" strokeWidth="8" strokeLinecap="round" />

              {fs.blocked && (
                <g>
                  <line x1="70" y1="115" x2="290" y2="115" stroke="#EF4444" strokeWidth="4" strokeDasharray="5 5" />
                  <circle cx="180" cy="115" r="10" fill="#EF4444" />
                  <text x="180" y="119" textAnchor="middle" fill="#FFF" fontSize="11" fontWeight="700">✕</text>
                </g>
              )}

              {fs.route === '5-6-1' && (
                <path d="M 70 115 L 290 115 L 290 35" fill="none" stroke="#3977E8" strokeWidth="4" strokeDasharray="8 6" className="route-flow" />
              )}
              {fs.route === '5-0-1' && (
                <path d="M 70 115 L 70 35 L 290 35" fill="none" stroke="#3977E8" strokeWidth="4" strokeDasharray="8 6" className="route-flow" />
              )}

              <text x="50" y="78" fontSize="10" fontWeight="700" fill="#607D8B">4m</text>
              <text x="180" y="24" fontSize="10" fontWeight="700" fill="#607D8B">4m</text>
              <text x="306" y="78" fontSize="10" fontWeight="700" fill="#607D8B">3m</text>
              {!fs.blocked && <text x="180" y="132" fontSize="10" fontWeight="700" fill="#607D8B">3m</text>}

              <circle cx="70" cy="115" r="13" fill="#3977E8" stroke="#FFF" strokeWidth="2" />
              <text x="70" y="119" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">5</text>

              <circle cx="70" cy="35" r="13" fill={fs.testingK ? '#F59E0B' : '#FFF'} stroke={fs.testingK ? '#D97706' : '#94A3B8'} strokeWidth="2.5" />
              <text x="70" y="39" textAnchor="middle" fill={fs.testingK ? '#FFF' : '#263238'} fontSize="10" fontWeight="700">0</text>

              <circle cx="290" cy="35" r="13" fill="#F59E0B" stroke="#FFF" strokeWidth="2" />
              <text x="290" y="39" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">1</text>

              <circle cx="290" cy="115" r="13" fill="#FFF" stroke="#10B981" strokeWidth="2.5" />
              <text x="290" y="119" textAnchor="middle" fill="#263238" fontSize="10" fontWeight="700">6</text>
            </svg>
            <div className="floyd-matrix-pill">
              <span>Matrix Cell <code>dist[5][1]</code> = </span>
              <strong className={fs.dist5to1 === '∞' ? 'text-danger' : ''}>{fs.dist5to1}</strong>
            </div>
          </div>
        );
      })()}

      {/* 3. 0/1 Knapsack DP Visual */}
      {algoId === 'knapsack' && (() => {
        const ks = KNAPSACK_STEPS[step];
        const rows = [
          { label: 'A (6m, +15)', cells: ['0', '15', '15', '15'] },
          { label: 'C (7m, +30)', cells: ['0', '15', '30', '45'] },
          { label: 'B (12m, +55)', cells: ['0', '15', '55', '55'] },
        ];
        return (
          <div className="viz-knapsack">
            <div className="ks-cap-row">
              <span>Fleet Window Used: <strong>{ks.chosen}</strong></span>
              <div className="ks-bar-bg">
                <div className="ks-bar-fill" style={{ width: `${ks.fillPct}%` }} />
              </div>
            </div>
            <table className="ks-table">
              <thead>
                <tr>
                  <th>Item</th>
                  <th>t = 0m</th>
                  <th>t = 6m</th>
                  <th>t = 12m</th>
                  <th>t = 15m</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r, idx) => (
                  <tr key={r.label} className={idx + 1 === ks.row ? 'ks-active-row' : idx + 1 < ks.row ? 'ks-done-row' : ''}>
                    <td>{r.label}</td>
                    {r.cells.map((val, cIdx) => {
                      const visible =
                        idx + 1 < ks.row || (idx + 1 === ks.row && cIdx <= ks.activeCol);
                      return (
                        <td
                          key={cIdx}
                          style={
                            idx + 1 === ks.row && cIdx === ks.activeCol
                              ? { background: '#3977E8', color: '#FFFFFF', borderRadius: 4 }
                              : undefined
                          }
                        >
                          {visible ? val : '—'}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })()}

      {/* 4. Backtracking Decision Tree Visual */}
      {algoId === 'backtracking' && (() => {
        const phase = BACKTRACK_STEPS[step].phase;
        return (
          <svg viewBox="0 0 380 155" className="viz-svg">
            <rect x="145" y="8" width="90" height="24" rx="8" fill="#3977E8" />
            <text x="190" y="24" textAnchor="middle" fill="#FFF" fontSize="10" fontWeight="700">DEPOT (0m)</text>

            {phase >= 2 && (
              <g>
                <line x1="165" y1="32" x2="95" y2="62" stroke="#10B981" strokeWidth="2.5" />
                <rect x="35" y="62" width="120" height="24" rx="8" fill="#DCFCE7" stroke="#10B981" strokeWidth="1.5" />
                <text x="95" y="78" textAnchor="middle" fill="#15803D" fontSize="9.5" fontWeight="700">C: 7m ≤ 16m ✅</text>
              </g>
            )}

            {phase >= 3 && (
              <g>
                <line x1="95" y1="86" x2="95" y2="114" stroke="#10B981" strokeWidth="2.5" />
                <rect x="20" y="114" width="150" height="26" rx="8" fill={phase === 4 || phase === 7 ? '#059669' : '#10B981'} />
                <text x="95" y="131" textAnchor="middle" fill="#FFF" fontSize="9.5" fontWeight="700">B: 22m ≤ 28m ✅ (+85)</text>
              </g>
            )}

            {phase >= 5 && (
              <g>
                <line x1="215" y1="32" x2="285" y2="62" stroke="#F59E0B" strokeWidth="2.5" />
                <rect x="225" y="62" width="120" height="24" rx="8" fill="#FEF3C7" stroke="#F59E0B" strokeWidth="1.5" />
                <text x="285" y="78" textAnchor="middle" fill="#B45309" fontSize="9.5" fontWeight="700">B: 19m ≤ 28m ✅</text>
              </g>
            )}

            {phase >= 6 && (
              <g>
                <line x1="285" y1="86" x2="285" y2="114" stroke="#EF4444" strokeWidth="2.5" strokeDasharray="4 3" />
                <rect x="205" y="114" width="160" height="26" rx="8" fill="#FEE2E2" stroke="#EF4444" strokeWidth="1.5" />
                <text x="285" y="131" textAnchor="middle" fill="#B91C1C" fontSize="9.5" fontWeight="700">
                  {phase === 7 ? 'PRUNED ✕ (31m > 10m)' : 'A: 31m > 10m ❌'}
                </text>
              </g>
            )}
          </svg>
        );
      })()}
    </div>
  );
}
