import { Link } from 'react-router-dom';

export function LandingPage() {
  return (
    <div>
      <section className="hero-section">
        <span className="badge badge-accepted" style={{ marginBottom: '0.75rem' }}>
          DAA Strategy Simulation
        </span>
        <h1 className="hero-title">Clockwork Courier: The City Never Waits</h1>
        <p className="hero-subtitle">
          Navigate the weighted road network of Chronopolis, accept high-value
          delivery contracts before their deadlines expire, and balance limited
          shift time and battery using real algorithmic insights.
        </p>
        <div className="controls-bar">
          <Link to="/setup" className="btn btn-primary">
            Start Game
          </Link>
          <Link to="/insights" className="btn btn-secondary">
            Explore Algorithms
          </Link>
        </div>
      </section>

      <section className="grid-3" aria-label="How to Play">
        <article className="card">
          <h2 className="card-title">1. Plan Your Shift</h2>
          <p className="muted" style={{ margin: 0 }}>
            Choose a difficulty preset in Game Setup to configure your shift
            time and battery budget across Chronopolis Sector 01.
          </p>
        </article>

        <article className="card">
          <h2 className="card-title">2. Balance Time &amp; Battery</h2>
          <p className="muted" style={{ margin: 0 }}>
            Every road has a travel-time and battery cost. Blocked roads force
            detours, so compare rewards against deadlines before accepting.
          </p>
        </article>

        <article className="card">
          <h2 className="card-title">3. Compare Algorithms</h2>
          <p className="muted" style={{ margin: 0 }}>
            Inspect how Merge Sort, Greedy heuristics, Dynamic Programming,
            Backtracking, and Dijkstra evaluate the same city state.
          </p>
        </article>
      </section>
    </div>
  );
}
