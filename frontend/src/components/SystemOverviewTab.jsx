import React from 'react';
import {
  ArrowRight,
  BatteryCharging,
  Check,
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
          <div className="hero-badge">Sustainable Cities &amp; Communities (United Nations Goal 11)</div>
          <h2>Clockwork Courier: Smart City Courier Dispatch System</h2>
          <ul className="hero-bullets">
            <li>
              <Check size={15} className="bullet-icon" />
              <span>Dispatches electric couriers across a <strong>30-intersection city network</strong></span>
            </li>
            <li>
              <Check size={15} className="bullet-icon" />
              <span>Adapts live to <strong>road blockages &amp; 2× traffic</strong></span>
            </li>
            <li>
              <Check size={15} className="bullet-icon" />
              <span>Optimizes <strong>battery, delivery value &amp; deadlines</strong></span>
            </li>
          </ul>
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
            <path d="M 225 0 L 225 220" stroke="#B9DDEB" strokeWidth="26" />
            <line x1="50" y1="60" x2="310" y2="60" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="50" y1="155" x2="310" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="50" y1="60" x2="50" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="165" y1="60" x2="165" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />
            <line x1="310" y1="60" x2="310" y2="155" stroke="#D5D9DC" strokeWidth="10" strokeLinecap="round" />

            <line x1="165" y1="60" x2="310" y2="60" stroke="#FCA5A5" strokeWidth="6" strokeDasharray="6 6" />
            <circle cx="238" cy="60" r="10" fill="#EF4444" />
            <text x="238" y="64" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">✕</text>

            <path
              d="M 50 155 L 165 155 L 310 155 L 310 60"
              fill="none"
              stroke="#3977E8"
              strokeWidth="4"
              strokeDasharray="8 6"
              className="route-flow"
            />

            <circle cx="50" cy="155" r="12" fill="#3977E8" stroke="#FFFFFF" strokeWidth="2.5" />
            <text x="50" y="182" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#263238">DEPOT</text>

            <circle cx="165" cy="155" r="11" fill="#FFFFFF" stroke="#10B981" strokeWidth="2.5" />
            <text x="165" y="159" textAnchor="middle" fontSize="10">⚡</text>
            <text x="165" y="182" textAnchor="middle" fontSize="9" fontWeight="600" fill="#263238">CHARGER</text>

            <circle cx="310" cy="155" r="10" fill="#FFFFFF" stroke="#F59E0B" strokeWidth="2.5" />
            <circle cx="310" cy="60" r="16" fill="#F59E0B" opacity="0.22" className="delivery-pulse" />
            <circle cx="310" cy="60" r="10" fill="#F59E0B" stroke="#FFFFFF" strokeWidth="2" />
            <text x="310" y="42" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#D97706">ORDER B (+55)</text>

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

      {/* Scannable Feature Cards */}
      <section className="overview-grid">
        <div className="info-card">
          <div className="info-icon blue">
            <MapPin size={20} />
          </div>
          <h3>Core Problem</h3>
          <ul className="clean-list">
            <li>Tight customer <strong>delivery deadlines</strong></li>
            <li>Limited <strong>battery range</strong></li>
            <li>Sudden <strong>road blocks &amp; traffic</strong></li>
          </ul>
        </div>

        <div className="info-card">
          <div className="info-icon green">
            <BatteryCharging size={20} />
          </div>
          <h3>Smart Courier Logic</h3>
          <ul className="clean-list">
            <li><strong>2% / min</strong> battery drain (<code>1.5×</code> in traffic)</li>
            <li><strong>Along-the-way delivery</strong> on active route</li>
            <li><strong>+50% ⚡ recharge</strong> at charging hubs</li>
          </ul>
        </div>

        <div className="info-card">
          <div className="info-icon amber">
            <Globe2 size={20} />
          </div>
          <h3>Sustainability Impact</h3>
          <ul className="clean-list">
            <li>Shorter, energy-efficient delivery routes</li>
            <li>Fewer missed deadlines &amp; detours</li>
            <li>Zero-emission urban logistics</li>
          </ul>
        </div>
      </section>

      {/* Algorithm Pipeline Architecture */}
      <section className="card">
        <div className="card-header">
          <h2>
            <Layers size={16} style={{ verticalAlign: '-3px', marginRight: 6 }} />
            4-Stage Optimization Pipeline
          </h2>
        </div>

        <div className="pipeline-grid">
          <div className="pipeline-step">
            <span className="pipe-num">1</span>
            <h4>Merge Sort</h4>
            <span className="pipe-tag">O(n log n)</span>
            <p>Orders active requests by earliest delivery deadline.</p>
          </div>
          <div className="pipeline-step">
            <span className="pipe-num">2</span>
            <h4>Floyd-Warshall</h4>
            <span className="pipe-tag">O(V³) · O(1) lookup</span>
            <p>Precomputes all-pairs shortest routes &amp; battery costs.</p>
          </div>
          <div className="pipeline-step">
            <span className="pipe-num">3</span>
            <h4>0/1 Knapsack</h4>
            <span className="pipe-tag">O(n · T)</span>
            <p>Selects the highest-value orders that fit the Fleet Window.</p>
          </div>
          <div className="pipeline-step">
            <span className="pipe-num">4</span>
            <h4>Backtracking</h4>
            <span className="pipe-tag">Pruned Tour</span>
            <p>Sequences the Knapsack-selected orders into a deadline-safe route.</p>
          </div>
        </div>
      </section>

      {/* Key System Metrics */}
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
              <strong>Fleet Window</strong>
              <span className="explain-sub">75m total cycle capacity (T)</span>
            </div>
          </div>
          <div className="explain-item">
            <ShieldCheck size={16} className="stat-icon green" />
            <div>
              <strong>On-Time Rate</strong>
              <span className="explain-sub">Starts 100% · -15% per missed deadline</span>
            </div>
          </div>
          <div className="explain-item">
            <Zap size={16} className="stat-icon amber" />
            <div>
              <strong>Request Pricing</strong>
              <span className="explain-sub">Value = 10 + 3×time · Deadline = 1.6×time</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
