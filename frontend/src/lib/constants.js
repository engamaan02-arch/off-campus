export const INTEREST_OPTIONS = [
  'coding/AI',
  'startups',
  'design',
  'music/indie',
  'books',
  'cinema',
  'chess',
  'fitness',
  'cricket',
  'photography',
  'gaming',
];

export const LANGUAGE_OPTIONS = ['English', 'Hindi', 'Marathi', 'Tamil', 'Telugu', 'Malayalam', 'Kannada', 'Bengali', 'Gujarati'];

export const PUNE_COLLEGES = [
  'COEP Technological University',
  'PICT Pune',
  'VIT Pune',
  'Symbiosis Institute of Design',
  'Symbiosis Institute of Technology',
  'MIT-WPU',
  'Fergusson College',
  'Cummins College of Engineering',
  'BMCC Pune',
  'ILS Law College',
  'SPPU (Pune University)',
  'Vishwakarma University',
];

export const GENDER_OPTIONS = [
  { value: 'woman', label: 'Woman' },
  { value: 'man', label: 'Man' },
  { value: 'non_binary', label: 'Non-binary' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

export const MATCH_MIX_OPTIONS = [
  { value: 'open_to_all', label: 'Open to all', desc: 'Best vibe & interest overlap regardless of gender.' },
  { value: 'same_gender', label: 'Same gender', desc: 'Match me only with students of the same gender.' },
  { value: 'mixed_cohort', label: 'Mixed cohort', desc: 'Prioritize a balanced mix across genders.' },
];

export const CONVERSATION_STYLES = [
  { value: 'deep_talks', label: 'Deep talks', desc: 'Ideas, books, startups, and honest life chats.' },
  { value: 'banter_memes', label: 'Banter & memes', desc: 'Fast-paced laughs, pop culture, light energy.' },
  { value: 'quiet_coworking', label: 'Quiet co-working', desc: 'Laptops out, gentle focus, coffee breaks between.' },
];

export const ENERGY_TIMINGS = [
  { value: 'morning_coffee', label: 'Morning coffee', desc: '8:30–11:00 AM · slow pour-over & fresh air.' },
  { value: 'evening_chai', label: 'Evening chai / cafe', desc: '4:30–7:30 PM · golden hour conversations.' },
];

export const DRINK_OPTIONS = [
  { value: 'coffee', label: 'Coffee' },
  { value: 'tea', label: 'Tea / Chai' },
  { value: 'matcha', label: 'Matcha' },
  { value: 'cold_brew', label: 'Cold brew' },
];

export const BUDGET_OPTIONS = [
  { value: '150-300', label: '₹150 – ₹300' },
  { value: '300-500', label: '₹300 – ₹500' },
  { value: '500+', label: '₹500+' },
];

export const CAFE_VIBE_OPTIONS = [
  { value: 'quiet_corner', label: 'Quiet corner', desc: 'Bookshelves, wooden tables, unhurried audio.' },
  { value: 'lively_cafe', label: 'Lively cafe', desc: 'Warm buzz, courtyard seating, shared plates.' },
];

export const ICEBREAKER_PROMPTS = [
  "What's the best coffee or chai spot near your campus that outsiders miss?",
  'Share one book, film, or album you think everyone at this table should try.',
  'Are we a "split a cheesecake" group or a "just black coffee" group?',
  'Hot take: which Pune area has the best weekend walk + cafe combo?',
];

export const SOCIAL_SCALE_LABELS = {
  1: 'Reserved observer',
  2: 'Warm introvert',
  3: 'Balanced ambivert',
  4: 'Social spark',
  5: 'Full extrovert',
};

export const labelFor = (list, value) => list.find((item) => item.value === value)?.label || value || '—';

export function formatEventDate(iso) {
  if (!iso) return 'TBD';
  try {
    return new Date(iso).toLocaleString('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}

export function formatTimeShort(iso) {
  if (!iso) return '';
  try {
    return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '';
  }
}
