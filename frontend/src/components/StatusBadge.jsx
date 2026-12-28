import React from 'react';
import { CheckCircle2, Clock3, ShieldAlert, XCircle, CircleDashed } from 'lucide-react';

const MAP = {
  approved: { cls: 'badge-sage', label: 'Verified', Icon: CheckCircle2 },
  confirmed: { cls: 'badge-sage', label: 'RSVP Confirmed', Icon: CheckCircle2 },
  going: { cls: 'badge-sage', label: 'Going', Icon: CheckCircle2 },
  checked_in: { cls: 'badge-cyan', label: 'Checked in', Icon: CheckCircle2 },
  resolved: { cls: 'badge-sage', label: 'Resolved', Icon: CheckCircle2 },
  open: { cls: 'badge-cyan', label: 'Open', Icon: CheckCircle2 },

  pending: { cls: 'badge-ochre', label: 'Pending Review', Icon: Clock3 },
  waitlisted: { cls: 'badge-ochre', label: 'Waitlisted', Icon: Clock3 },
  maybe: { cls: 'badge-ochre', label: 'Maybe', Icon: Clock3 },
  reviewing: { cls: 'badge-ochre', label: 'Reviewing', Icon: Clock3 },
  full: { cls: 'badge-pink', label: 'Full', Icon: Clock3 },

  rejected: { cls: 'badge-clay', label: 'Rejected', Icon: XCircle },
  cancelled: { cls: 'badge-clay', label: 'Cancelled', Icon: XCircle },
  cant_make_it: { cls: 'badge-clay', label: "Can't make it", Icon: XCircle },
  report_open: { cls: 'badge-clay', label: 'Open Report', Icon: ShieldAlert },

  unverified: { cls: 'badge-neutral', label: 'Unverified', Icon: CircleDashed },
  dismissed: { cls: 'badge-neutral', label: 'Dismissed', Icon: CircleDashed },
  closed: { cls: 'badge-neutral', label: 'Closed', Icon: CircleDashed },
  active: { cls: 'badge-sage', label: 'Active', Icon: CheckCircle2 },
  suspended: { cls: 'badge-clay', label: 'Suspended', Icon: XCircle },
  accepted: { cls: 'badge-sage', label: 'Accepted', Icon: CheckCircle2 },
  revoked: { cls: 'badge-clay', label: 'Revoked', Icon: XCircle },
  admin_provisioned: { cls: 'badge-espresso', label: 'Outreach', Icon: CheckCircle2 },
};

export default function StatusBadge({ status, label }) {
  const cfg = MAP[status] || { cls: 'badge-neutral', label: label || status || '—', Icon: null };
  const Icon = cfg.Icon;
  return (
    <span className={`badge ${cfg.cls}`}>
      {Icon && <Icon size={12.5} />}
      <span>{label || cfg.label}</span>
    </span>
  );
}
