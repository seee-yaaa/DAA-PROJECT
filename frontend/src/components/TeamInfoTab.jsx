import React from 'react';
import { BadgeCheck, Hash, Sparkles, Users } from 'lucide-react';

const TEAM_MEMBERS = [
  {
    name: 'Kolli Sai Siddu',
    initials: 'KSS',
    rollNo: '658',
    usn: '01FE25BCS418',
    tone: 'blue',
  },
  {
    name: 'Prathamesh Patil',
    initials: 'PP',
    rollNo: '620',
    usn: '01FE25BCS343',
    tone: 'orange',
  },
  {
    name: 'Siya Shekhawat',
    initials: 'SS',
    rollNo: '653',
    usn: '01FE25BCS413',
    tone: 'green',
  },
];

export default function TeamInfoTab() {
  return (
    <div className="tab-page">
      <section className="hero-card ds-hero">
        <div className="hero-badge">
          <Users size={12} style={{ verticalAlign: '-1px', marginRight: 5 }} />
          Team Void · Clockwork Courier
        </div>
        <h2>Team Void</h2>
        <p className="hero-lead" style={{ marginBottom: 0 }}>
          Meet the members of Team Void behind the Clockwork Courier Smart City Dispatch &amp; Route Optimization System.
        </p>
      </section>

      <section className="team-grid">
        {TEAM_MEMBERS.map((member) => (
          <article key={member.usn} className="team-card">
            <div className={`team-card-banner ${member.tone}`} />
            <div className="team-card-body">
              <div className={`team-avatar ${member.tone}`}>{member.initials}</div>
              <h3 className="team-name">{member.name}</h3>
              <span className={`team-role-pill ${member.tone}`}>
                <Sparkles size={12} /> Team Void
              </span>

              <div className="team-info-grid">
                <div className="team-info-box">
                  <span className="team-meta-label">
                    <Hash size={12} /> Roll No
                  </span>
                  <strong className="team-meta-value">{member.rollNo}</strong>
                </div>

                <div className="team-info-box">
                  <span className="team-meta-label">
                    <BadgeCheck size={12} /> USN
                  </span>
                  <strong className="team-meta-value">{member.usn}</strong>
                </div>
              </div>
            </div>
          </article>
        ))}
      </section>
    </div>
  );
}
