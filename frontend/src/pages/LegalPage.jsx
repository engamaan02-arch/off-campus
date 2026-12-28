import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ShieldCheck, Lock, Coffee } from 'lucide-react';

const DOCS = {
  privacy: {
    eyebrow: 'Privacy Policy',
    title: 'How we protect your identity & college ID.',
    icon: Lock,
    updated: 'December 2026',
    sections: [
      {
        heading: '1. What we collect',
        body: 'We collect your email, name, college, branch, graduation year, social preferences, and a college ID image or PDF strictly to verify student status and match you into small cross-college cafe cohorts.',
      },
      {
        heading: '2. Private college ID storage',
        body: 'Uploaded IDs are stored in a private storage bucket (not publicly accessible). Only authorized verification admins can preview your ID using short-lived signed URLs that expire automatically after 15 minutes.',
      },
      {
        heading: '3. What other students see',
        body: 'Other members in your matched group see your display name, college, branch, drink preference, bio, and attendance poll—never your college ID card, personal email, or private verification notes.',
      },
      {
        heading: '4. Data deletion & requests',
        body: 'You may leave any match group at any time or request deletion of your account and uploaded verification file by contacting your OffCampus community administrator.',
      },
    ],
  },
  terms: {
    eyebrow: 'Terms of Use',
    title: 'Simple ground rules for OffCampus.',
    icon: Coffee,
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Eligibility & authentic IDs',
        body: 'OffCampus is exclusively for genuine college students and approved cafe partners. Submitting altered, borrowed, or fake college IDs results in immediate account suspension.',
      },
      {
        heading: '2. Respectful RSVPs & no-shows',
        body: 'Because tables are curated for just 4–6 people, please cancel RSVPs early or update your cohort poll if plans change. Repeated unexplained no-shows may pause matching eligibility.',
      },
      {
        heading: '3. Cafe partner conduct',
        body: 'Event organizers and partner cafes must hold approved partner status before publishing events or viewing attendee rosters. Organizer access may be revoked for policy violations.',
      },
      {
        heading: '4. Independent venues',
        body: 'Meetups take place at independent public cafes. Students are responsible for their own food and beverage tabs and personal belongings.',
      },
    ],
  },
  safety: {
    eyebrow: 'Community Safety',
    title: 'Keeping every cafe table warm & safe.',
    icon: ShieldCheck,
    updated: 'December 2026',
    sections: [
      {
        heading: '1. Meet in public, well-lit cafes',
        body: 'Every OffCampus cohort is assigned to an established public cafe during busy morning or evening hours. Always let a friend know which cafe slot you are attending.',
      },
      {
        heading: '2. Zero tolerance for harassment',
        body: 'Unwanted advances, discrimination, spam, or intimidating behavior in chat or in person will result in immediate removal from cohorts and review by admins.',
      },
      {
        heading: '3. Built-in Report & Block controls',
        body: 'From any match group card, you can privately report or block a member. Blocking immediately prevents future cohort matches with that student and notifies our safety team.',
      },
      {
        heading: '4. Gender & comfort preferences',
        body: 'You control your matching comfort setting (open to all, same gender, or mixed cohort) from onboarding and your Profile tab at any time.',
      },
    ],
  },
};

export default function LegalPage({ type = 'privacy' }) {
  const doc = DOCS[type] || DOCS.privacy;
  const Icon = doc.icon;

  return (
    <div style={{ minHeight: '100vh', padding: '24px clamp(18px, 4vw, 48px) 64px' }}>
      <div style={{ maxWidth: 1180, margin: '0 auto' }}>
        <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 32 }}>
          <Link to="/" className="brand-mark" style={{ padding: 0 }}>
            <div className="brand-logo"><span className="brand-logo-dots" /></div>
            <span className="brand-name">Campus Connect</span>
          </Link>
          <Link to="/" className="btn btn-ghost btn-sm">
            <ArrowLeft size={14} /> Home
          </Link>
        </header>

        <div className="card" style={{ padding: 'clamp(24px, 4vw, 40px)', display: 'flex', flexDirection: 'column', gap: 22 }}>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <span className="eyebrow" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <Icon size={14} /> {doc.eyebrow}
            </span>
            <h1 style={{ fontSize: 'clamp(28px, 4vw, 40px)', lineHeight: 1.1 }}>{doc.title}</h1>
            <span className="mono muted" style={{ fontSize: 12 }}>Last updated: {doc.updated}</span>
          </div>

          <div className="divider" style={{ margin: 0 }} />

          <div style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>
            {doc.sections.map((s) => (
              <div key={s.heading} style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                <h3 style={{ fontSize: 19 }}>{s.heading}</h3>
                <p className="muted" style={{ fontSize: 14.5, lineHeight: 1.7 }}>{s.body}</p>
              </div>
            ))}
          </div>

          <div className="divider" style={{ margin: 0 }} />

          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, fontSize: 13.5 }}>
            <Link to="/privacy" className={`chip ${type === 'privacy' ? 'selected' : ''}`}>Privacy</Link>
            <Link to="/terms" className={`chip ${type === 'terms' ? 'selected' : ''}`}>Terms</Link>
            <Link to="/safety" className={`chip ${type === 'safety' ? 'selected' : ''}`}>Safety</Link>
          </div>
        </div>
      </div>
    </div>
  );
}
