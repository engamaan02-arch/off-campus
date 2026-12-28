"""Explainable cross-college cohort matching engine for OffCampus."""

from __future__ import annotations

from collections import Counter
from datetime import datetime, timedelta, timezone
from typing import Dict, List, Set, Tuple

CAFE_SUGGESTIONS = {
    ("quiet_corner", "150-300"): [
        ("Vaishali Annex Study Table", "FC Road, Deccan"),
        ("Cafe Goodluck Corner Booth", "Fergusson College Road"),
        ("Irani Cafe — Morning Window", "Koregaon Park"),
    ],
    ("quiet_corner", "300-500"): [
        ("Blue Tokai Coffee Roasters", "Koregaon Park, Lane 6"),
        ("The Third Wave Reading Bar", "Baner High Street"),
        ("Subko Courtyard Room", "Kalyani Nagar"),
    ],
    ("quiet_corner", "500+"): [
        ("Chafa Cafe & Studio", "Koregaon Park"),
        ("Grey Soul Roastery", "Koregaon Park"),
    ],
    ("lively_cafe", "150-300"): [
        ("Durga Cafe Courtyard", "Kothrud"),
        ("Wadeshwar Social Table", "Law College Road"),
        ("Yewale Chai Addaa", "Viman Nagar"),
    ],
    ("lively_cafe", "300-500"): [
        ("Pagdandi Books Chai Cafe", "Baner"),
        ("Sante Spa Garden Table", "Koregaon Park"),
        ("Aeka Coffee House", "Prabhat Road"),
    ],
    ("lively_cafe", "500+"): [
        ("One O Eight Lifestyle Cafe", "Koregaon Park"),
        ("Zen Cafe Terrace", "Koregaon Park"),
    ],
}

ICEBREAKERS = [
    "If you had to defend one wildly unpopular college cafeteria opinion, what would it be?",
    "What's the best thing you built, watched, or read in the last two weeks?",
    "Your ideal Sunday morning in Pune — quiet filter coffee or spontaneous hill drive?",
    "Drop one song that immediately puts you in a good mood for a cafe hang.",
    "Which tiny skill outside your degree do you secretly want to get good at this year?",
]

GROUP_NAMES = [
    "Morning Pour-Over Circle",
    "FC Road Evening Table",
    "Cross-Campus Espresso Club",
    "Baner Sketch & Chai Crew",
    "Koregaon Park Courtyard",
    "Deccan Filter Coffee Guild",
    "Viman Nagar Matcha Table",
    "Late-Afternoon Cold Brew",
]

STYLE_LABELS = {
    "deep_talks": "deep talks",
    "banter_memes": "banter & memes",
    "quiet_coworking": "quiet co-working",
}

TIMING_LABELS = {
    "morning_coffee": "morning coffee",
    "evening_chai": "evening chai",
}

VIBE_LABELS = {
    "quiet_corner": "quiet corner",
    "lively_cafe": "lively cafe",
}


def _norm_set(values) -> Set[str]:
    if not values:
        return set()
    return {str(v).strip().lower() for v in values if str(v).strip()}


def _split_csv(value) -> Set[str]:
    if not value:
        return set()
    if isinstance(value, (list, tuple, set)):
        return _norm_set(value)
    return {part.strip().lower() for part in str(value).split(",") if part.strip()}


def _gender_compatible(a: dict, b: dict) -> Tuple[bool, float]:
    pref_a = a.get("preferred_match_mix") or "open_to_all"
    pref_b = b.get("preferred_match_mix") or "open_to_all"
    ga = a.get("gender") or ""
    gb = b.get("gender") or ""

    if pref_a == "same_gender" and ga and gb and ga != gb and ga != "prefer_not_to_say" and gb != "prefer_not_to_say":
        return False, -25.0
    if pref_b == "same_gender" and ga and gb and ga != gb and ga != "prefer_not_to_say" and gb != "prefer_not_to_say":
        return False, -25.0

    if pref_a == "mixed_cohort" and pref_b == "mixed_cohort" and ga and gb and ga != gb:
        return True, 2.0
    return True, 0.0


def pair_score(a: dict, b: dict, blocked_pairs: Set[Tuple[str, str]]) -> Tuple[float, List[str]]:
    uid_a, uid_b = str(a["id"]), str(b["id"])
    if (uid_a, uid_b) in blocked_pairs or (uid_b, uid_a) in blocked_pairs:
        return -999.0, []

    compatible, g_bonus = _gender_compatible(a, b)
    if not compatible:
        return -100.0, []

    score = 0.0 + g_bonus
    reasons: List[str] = []

    # Shared interests (max 30)
    ia = _norm_set(a.get("interests"))
    ib = _norm_set(b.get("interests"))
    shared_interests = sorted(ia & ib)
    if shared_interests:
        score += min(30.0, len(shared_interests) * 9.0)
        reasons.append(", ".join(shared_interests[:2]))

    # Cross-college diversity (max 20)
    ca = (a.get("college_name") or "").strip().lower()
    cb = (b.get("college_name") or "").strip().lower()
    wants_div = bool(a.get("cross_college_diversity", True)) or bool(b.get("cross_college_diversity", True))
    if ca and cb and ca != cb:
        score += 20.0 if wants_div else 8.0
    elif ca and cb and ca == cb and wants_div:
        score += 2.0

    # Conversation style (12)
    if a.get("conversation_style") and a.get("conversation_style") == b.get("conversation_style"):
        score += 12.0

    # Social scale proximity (max 10)
    sa = int(a.get("social_scale") or 3)
    sb = int(b.get("social_scale") or 3)
    score += max(0.0, 10.0 - abs(sa - sb) * 3.0)

    # Energy timing (8)
    if a.get("energy_timing") and a.get("energy_timing") == b.get("energy_timing"):
        score += 8.0

    # Languages overlap (max 6)
    la = _norm_set(a.get("languages"))
    lb = _norm_set(b.get("languages"))
    if la & lb:
        score += min(6.0, len(la & lb) * 3.0)

    # Cafe vibe, drink & budget (max 12)
    if a.get("cafe_vibe") and a.get("cafe_vibe") == b.get("cafe_vibe"):
        score += 5.0
    drinks_a = _split_csv(a.get("drink_preference"))
    drinks_b = _split_csv(b.get("drink_preference"))
    if drinks_a and drinks_b and (drinks_a & drinks_b):
        score += 3.0
    budgets_a = _split_csv(a.get("budget_band"))
    budgets_b = _split_csv(b.get("budget_band"))
    if budgets_a and budgets_b and (budgets_a & budgets_b or "any" in budgets_a or "any" in budgets_b):
        score += 4.0

    return round(min(100.0, score), 2), reasons


def _group_summary(members: List[dict]) -> Tuple[float, str, str, str, str]:
    n = len(members)
    pair_scores: List[float] = []
    for i in range(n):
        for j in range(i + 1, n):
            s, _ = pair_score(members[i], members[j], set())
            pair_scores.append(max(0.0, s))
    avg_score = round(sum(pair_scores) / len(pair_scores), 1) if pair_scores else 72.0

    colleges = {m.get("college_name", "").strip() for m in members if m.get("college_name", "").strip()}
    interest_counts = Counter()
    style_counts = Counter()
    timing_counts = Counter()
    vibe_counts = Counter()
    budget_counts = Counter()
    for m in members:
        for tag in _norm_set(m.get("interests")):
            interest_counts[tag] += 1
        if m.get("conversation_style"):
            style_counts[m["conversation_style"]] += 1
        if m.get("energy_timing"):
            timing_counts[m["energy_timing"]] += 1
        if m.get("cafe_vibe"):
            vibe_counts[m["cafe_vibe"]] += 1
        for b in _split_csv(m.get("budget_band")):
            if b in ("150-300", "300-500", "500+"):
                budget_counts[b] += 1

    top_interests = [k for k, v in interest_counts.most_common(3) if v >= 2]
    if not top_interests:
        top_interests = [k for k, _ in interest_counts.most_common(2)]

    top_style = style_counts.most_common(1)[0][0] if style_counts else "deep_talks"
    top_timing = timing_counts.most_common(1)[0][0] if timing_counts else "evening_chai"
    top_vibe = vibe_counts.most_common(1)[0][0] if vibe_counts else "quiet_corner"
    top_budget = budget_counts.most_common(1)[0][0] if budget_counts else "300-500"

    parts = []
    if len(colleges) >= 2:
        parts.append(f"{len(colleges)} colleges represented")
    if top_interests:
        parts.append(f"shared love for {' & '.join(top_interests[:2])}")
    parts.append(
        f"{TIMING_LABELS.get(top_timing, 'evening chai')} · {STYLE_LABELS.get(top_style, 'deep talks')} in a {VIBE_LABELS.get(top_vibe, 'quiet corner')}"
    )
    reason = " · ".join(parts)

    cafes = CAFE_SUGGESTIONS.get((top_vibe, top_budget)) or CAFE_SUGGESTIONS[("quiet_corner", "300-500")]
    cafe_name, cafe_area = cafes[len(colleges) % len(cafes)]
    cafe_suggestion = f"{cafe_name}, {cafe_area}"

    return min(98.0, avg_score), reason, cafe_suggestion, top_timing, top_vibe


def _member_reason(member: dict, group_members: List[dict]) -> str:
    others = [m for m in group_members if m["id"] != member["id"]]
    my_interests = _norm_set(member.get("interests"))
    overlap = Counter()
    other_colleges = set()
    for o in others:
        c = (o.get("college_name") or "").strip()
        if c and c.lower() != (member.get("college_name") or "").strip().lower():
            other_colleges.add(c)
        for tag in _norm_set(o.get("interests")) & my_interests:
            overlap[tag] += 1

    bits = []
    if other_colleges:
        bits.append(f"Connects you across {len(other_colleges)} other campus{'es' if len(other_colleges) > 1 else ''}")
    if overlap:
        top = [k for k, _ in overlap.most_common(2)]
        bits.append(f"shared interest in {' & '.join(top)}")
    style = STYLE_LABELS.get(member.get("conversation_style") or "", "")
    if style:
        bits.append(f"matches your {style} vibe")
    return " · ".join(bits) if bits else "Curated for balanced cross-campus energy"


def run_cohort_matching(
    candidates: List[dict],
    blocked_pairs: Set[Tuple[str, str]],
    existing_count: int = 0,
    city_area: str = "Pune",
    target_size: int = 4,
    cohort_label: str = "",
) -> List[dict]:
    """Group approved students into cross-college cohorts of 4–6 members."""
    pool = [dict(c) for c in candidates]
    if len(pool) < 2:
        return []

    target_size = 6 if int(target_size) >= 6 else 4
    city_code = "".join(ch for ch in city_area.upper() if ch.isalpha())[:3] or "PNQ"
    now_utc = datetime.now(timezone.utc)
    year = now_utc.year
    created_groups: List[dict] = []

    used_ids: Set[str] = set()
    group_idx = existing_count

    while True:
        remaining = [p for p in pool if str(p["id"]) not in used_ids]
        if len(remaining) < 2:
            break
        if len(remaining) < 4 and created_groups:
            # Attach leftover 1-3 compatible students to existing groups under size 6
            for student in remaining:
                best_g = None
                best_score = -999.0
                for g in created_groups:
                    if len(g["members"]) >= 6:
                        continue
                    scores = [pair_score(student, m, blocked_pairs)[0] for m in g["members"]]
                    if any(s < -50 for s in scores):
                        continue
                    avg = sum(scores) / len(scores)
                    if avg > best_score:
                        best_score = avg
                        best_g = g
                if best_g is not None:
                    best_g["members"].append(student)
                    used_ids.add(str(student["id"]))
            break

        # Prefer seeding with someone whose college has the most representation
        college_counts = Counter((p.get("college_name") or "").lower() for p in remaining)
        remaining.sort(key=lambda p: (-college_counts[(p.get("college_name") or "").lower()], str(p.get("id") or "")))
        seed = remaining[0]
        group = [seed]
        used_ids.add(str(seed["id"]))

        desired = min(target_size, len(remaining))
        while len(group) < desired:
            best_cand = None
            best_total = -999.0
            group_colleges = {(m.get("college_name") or "").strip().lower() for m in group}

            for cand in remaining:
                cid = str(cand["id"])
                if cid in used_ids:
                    continue
                scores = [pair_score(cand, m, blocked_pairs)[0] for m in group]
                if any(s < -50 for s in scores):
                    continue
                avg = sum(scores) / len(scores)
                cand_college = (cand.get("college_name") or "").strip().lower()
                # Small bonus for bringing a brand-new college to the table
                if cand_college and cand_college not in group_colleges:
                    avg += 7.5
                if avg > best_total:
                    best_total = avg
                    best_cand = cand

            if best_cand is None:
                break
            group.append(best_cand)
            used_ids.add(str(best_cand["id"]))

        created_groups.append({"members": group})

    # Finalize metadata for each group
    results: List[dict] = []
    for idx, item in enumerate(created_groups):
        group_idx += 1
        members = item["members"]
        avg_score, reason, cafe_suggestion, top_timing, _ = _group_summary(members)
        cohort_code = f"OC-{city_code}-{year}-{group_idx:02d}"
        base_name = cohort_label.strip() if cohort_label.strip() else GROUP_NAMES[(group_idx - 1) % len(GROUP_NAMES)]
        if cohort_label.strip() and len(created_groups) > 1:
            base_name = f"{cohort_label.strip()} #{idx + 1}"

        upcoming_day = (now_utc + timedelta(days=2 + (idx % 4))).strftime("%a, %d %b")
        meetup_slot = f"{upcoming_day} · {'9:30 AM' if top_timing == 'morning_coffee' else '5:30 PM'}"

        results.append(
            {
                "cohort_code": cohort_code,
                "name": base_name,
                "city_area": city_area,
                "cafe_suggestion": cafe_suggestion,
                "meetup_slot": meetup_slot,
                "icebreaker_prompt": ICEBREAKERS[(group_idx - 1) % len(ICEBREAKERS)],
                "compatibility_score": avg_score,
                "match_reason": reason,
                "status": "active",
                "member_details": [
                    {
                        "user_id": str(m["id"]),
                        "member_reason": _member_reason(m, members),
                    }
                    for m in members
                ],
            }
        )

    return results
