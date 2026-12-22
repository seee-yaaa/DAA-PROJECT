import React from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Clock,
  Cpu,
  Globe2,
  Layers,
  MapPin,
  ShieldCheck,
  Zap,
} from 'lucide-react';

export default function SystemOverviewTab({ onLaunchSystem, onOpenAlgorithms }) {
  return (
    <div className="tab-page">
      {/* Hero Banner with Animated Mini-City SVG */}
      <section className="hero-card hero-split">
        <div>
          <div className="hero-badge">UN SDG 11 · Sustainable Cities & Communities</div>
          <h2>Clockwork Courier: Smart City EV Dispatch & Route Optimization System</h2>
          <p className="hero-lead">
            An intelligent urban logistics platform that dispatches electric delivery vehicles
            across a 20-intersection city network—adapting live to road blockages, traffic
            congestion, battery constraints, and strict customer SLA deadlines.
          </p>
          <div className="hero-actions">
            <button className="btn-primary hero-btn" onClick={onLaunchSystem}>
              Open Live Dispatch System <ArrowRight size={16} />
            </button>
            <button className="btn-secondary hero-btn" onClick={onOpenAlgorithms}>
              Explore Visual Algorithms
            </button>
          </div>
        </div>

        {/* Animated Smart-City Dispatch Visual */}
        <div className="hero-visual">
          <svg viewBox="0 0 360 220" className="hero-svg" aria-label="Animated EV Dispatch Preview">
            <rect width="360" height="220" rx="14" fill="#F3F5F2" stroke="#E5E7EB" />
            {/* Canal */}
            <path d="M 225 0 L 225 220" stroke="#B9DDEB" strokeWidth="26" />
            {/* Grid Roads */}
            <line x1="50" y1="60" x2="310" y2="60" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="50" y1="155" x2="310" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="50" y1="60" x2="50" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="165" y1="60" x2="165" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="310" y1="60" x2="310" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />

            {/* Blocked Road Example */}
            <line x1="165" y1="60" x2="310" y2="60" stroke="#FCA5A5" strokeWidth="6" strokeDasharray="6 6" />
            <circle cx="238" cy="60" r="10" fill="#EF4444" />
            <text x="238" y="64" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">✕</text>

            {/* Active Floyd-Warshall Route */}
            <path
              d="M 50 155 L 165 155 L 310 155 L 310 60"
              fill="none"
              stroke="#3977E8"
              strokeWidth="4"
              strokeDasharray="8 6"
              className="route-flow"
            />

            {/* Nodes */}
            <circle cx="50" cy="155" r="12" fill="#3977E8" stroke="#FFFFFF" strokeWidth="2.5" />
            <text x="50" y="182" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#263238">DEPOT</text>

            <circle cx="165" cy="155" r="11" fill="#FFFFFF" stroke="#10B981" strokeWidth="2.5" />
            <text x="165" y="159" textAnchor="middle" fontSize="10">⚡</text>
            <text x="165" y="182" textAnchor="middle" fontSize="9" fontWeight="600" fill="#263238">CHG</text>

            <circle cx="310" cy="155" r="10" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2.5" />
            <circle cx="310" cy="60" r="16" fill="#F59E0B" opacity="0.22" className="delivery-pulse" />
            <circle cx="310" cy="60" r="10" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
            <text x="310" y="42" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#D97706">REQ B (+55)</text>

            {/* Gliding EV Courier Dot */}
            <circle r="7" fill="#3977E8" stroke="#FFFFFF" strokeWidth="2">
              <animateMotion
                dur="3.6s"
                repeatCount="indefinite"
                path="M 50 155 L 165 155 L 310 155 L 310 60"
              />
            </circle>
          </svg>
        </div>
      </section>

      {/* Problem & Real-World Mapping */}
      <section className="overview-grid">
        <div className="info-card">
          <div className="info-icon blue">
            <MapPin size={20} />
          </div>
          <h3>The Problem Being Solved</h3>
          <p>
            Urban last-mile EV fleets face tight delivery deadlines (SLAs), limited battery range,
            and unpredictable road disruptions. Naive first-come-first-served routing wastes energy
            and causes missed deadlines.
          </p>
        </div>

        <div className="info-card">
          <div className="info-icon green">
            <BatteryCharging size={20} />
          </div>
          <h3>EV Battery & En-Route Logic</h3>
          <p>
            Each road consumes battery (2%/min, 1.5× in traffic). The EV automatically delivers
            any pending requests located along its active path if their SLA is met, and detours to
            green <strong>⚡ Charging Stations</strong> (+50%) when charge is low.
          </p>
        </div>

        <div className="info-card">
          <div className="info-icon amber">
            <Globe2 size={20} />
          </div>
          <h3>Sustainability Impact (SDG 11)</h3>
          <p>
            By computing shortest paths and optimal multi-stop tours, the system minimizes total
            distance traveled, reduces urban congestion, and maximizes deliveries per charge cycle.
          </p>
        </div>
      </section>

      {/* Algorithm Pipeline Architecture */}
      <section className="card">
        <div className="card-header">
          <h2>
            <Layers size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            How the System Pipeline Works Together
          </h2>
        </div>

        <div className="pipeline-grid">
          <div className="pipeline-step">
            <span className="pipe-num">1</span>
            <h4>Merge Sort</h4>
            <span className="pipe-tag">Divide & Conquer</span>
            <p>Sorts incoming delivery requests by earliest SLA deadline (O(n log n)).</p>
          </div>
          <div className="pipeline-step">
            <span className="pipe-num">2</span>
            <h4>Floyd-Warshall</h4>
            <span className="pipe-tag">All-Pairs Shortest Path</span>
            <p>Precomputes shortest time & battery between all 20 nodes (O(V³)), updating live on road events.</p>
          </div>
          <div className="pipeline-step">
            <span className="pipe-num">3</span>
            <h4>0/1 Knapsack (DP)</h4>
            <span className="pipe-tag">Dynamic Programming</span>
            <p>Computes the maximum deliverable value within the remaining Fleet Window T (O(n·T)).</p>
          </div>
          <div className="pipeline-step">
            <span className="pipe-num">4</span>
            <h4>Backtracking</h4>
            <span className="pipe-tag">Tour Optimizer</span>
            <p>Selects the exact multi-stop sequence (C → B) that meets every individual deadline & battery limit.</p>
          </div>
        </div>
      </section>

      {/* Key System Metrics Explained */}
      <section className="card">
        <div className="card-header">
          <h2>
            <Cpu size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            Key Dashboard Metrics
          </h2>
        </div>
        <div className="metrics-explain-grid">
          <div className="explain-item">
            <Clock size={16} className="stat-icon primary" />
            <div>
              <strong>Fleet Window (75m):</strong> Total operational time remaining for the dispatch cycle.
            </div>
          </div>
          <div className="explain-item">
            <ShieldCheck size={16} className="stat-icon green" />
            <div>
              <strong>SLA On-Time (%):</strong> Reliability score—drops by 15% whenever a request misses its deadline.
            </div>
          </div>
          <div className="explain-item">
            <Zap size={16} className="stat-icon amber" />
            <div>
              <strong>Distance-Based Value:</strong> Incoming requests are priced at 10 + 3 × travel_time with a 1.6× SLA buffer.
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
