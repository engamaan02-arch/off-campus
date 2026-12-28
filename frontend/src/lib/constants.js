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

export const EDITORIAL_IMAGES = {
  heroCafe: '/images/hero-cafe-table.jpg',
  campusCourtyard: '/images/campus-courtyard.jpg',
  communityStudy: '/images/community-study.jpg',
  eventGathering: '/images/event-gathering.jpg',
  opportunitiesStudio: '/images/opportunities-studio.jpg',
};

export const CAMPUS_DIRECTORY = [
  {
    id: 'coep',
    name: 'COEP Technological University',
    short: 'COEP',
    area: 'Shivajinagar',
    vibe: 'Heritage riverside campus · makers & builders',
    tone: 'coral',
    image: '/images/campus-courtyard.jpg',
    clubs: ['Robotics & AI', 'Indie Film Circle', 'Pour-over Club'],
    spotlight: 'Known for its iconic sandstone main building and students who love deep-talk cafes near JM Road.',
  },
  {
    id: 'sid',
    name: 'Symbiosis Institute of Design',
    short: 'SID',
    area: 'Viman Nagar',
    vibe: 'Visual storytelling · zines & espresso',
    tone: 'pink',
    image: '/images/community-study.jpg',
    clubs: ['Typography Guild', 'Analog Photo Walk', 'UX Sketchers'],
    spotlight: 'Creative cohorts who turn Sunday afternoons into moodboard swaps and quiet cafe critiques.',
  },
  {
    id: 'pict',
    name: 'PICT Pune',
    short: 'PICT',
    area: 'Dhankawadi',
    vibe: 'Builders · late-night chess & cold brew',
    tone: 'cyan',
    image: '/images/hero-cafe-table.jpg',
    clubs: ['Open Source Table', 'Chess & Chai', 'Indie Founders'],
    spotlight: 'Curious engineers eager to step outside coding labs and meet designers, writers, and musicians.',
  },
  {
    id: 'fergusson',
    name: 'Fergusson College',
    short: 'FC',
    area: 'FC Road',
    vibe: 'Books · heritage trees & evening banter',
    tone: 'olive',
    image: '/images/event-gathering.jpg',
    clubs: ['Book Exchange', 'Philosophy Corner', 'Acoustic Evenings'],
    spotlight: 'Steps away from Pune’s classic bookshops and warm terrace cafes made for unhurried conversations.',
  },
  {
    id: 'vit',
    name: 'VIT Pune',
    short: 'VIT',
    area: 'Bibwewadi',
    vibe: 'Startups · cinema & weekend treks',
    tone: 'apricot',
    image: '/images/campus-courtyard.jpg',
    clubs: ['Startup Stories', 'Cinema Club', 'Morning Runners'],
    spotlight: 'Energetic cross-branch students balancing product ideas with sunlit morning coffee meetups.',
  },
  {
    id: 'cummins',
    name: 'Cummins College of Engineering',
    short: 'Cummins',
    area: 'Karve Nagar',
    vibe: 'Thoughtful builders · matcha & music',
    tone: 'pink',
    image: '/images/community-study.jpg',
    clubs: ['Women in Tech', 'Indie Playlists', 'Journaling Circle'],
    spotlight: 'Warm, welcoming cohorts mixing tech curiosity with indie music, literature, and design.',
  },
];

export const COMMUNITY_CIRCLES = [
  {
    id: 'builders-ai',
    name: 'Builders & AI Table',
    category: 'Tech & Startups',
    tone: 'cyan',
    image: '/images/community-study.jpg',
    description: 'Students shipping side projects, exploring AI tools, and swapping honest startup feedback over pour-overs.',
    cadence: 'Every Saturday · 10:30 AM',
    tags: ['coding/AI', 'startups', 'design'],
    membersPreview: ['Ananya K.', 'Rohan N.', 'Kabir P.', 'Meera D.'],
    discussions: [
      { author: 'Rohan N.', college: 'PICT', text: 'What is one tiny tool you built this semester that actually stuck?', time: '2h ago' },
      { author: 'Ananya K.', college: 'COEP', text: 'A local syllabus summarizer—happy to demo at Blue Tokai this weekend.', time: '1h ago' },
    ],
  },
  {
    id: 'indie-cinema-books',
    name: 'Cinema, Books & Chai',
    category: 'Culture & Arts',
    tone: 'pink',
    image: '/images/event-gathering.jpg',
    description: 'Unpretentious conversations about indie films, literary fiction, vinyl records, and underrated Pune bookshops.',
    cadence: 'Sundays · 5:00 PM',
    tags: ['books', 'cinema', 'music/indie'],
    membersPreview: ['Tara M.', 'Isha R.', 'Aarav S.', 'Zoya S.'],
    discussions: [
      { author: 'Tara M.', college: 'SID', text: 'Rewatched Past Lives last night—still thinking about the final scene.', time: '4h ago' },
      { author: 'Isha R.', college: 'VIT', text: 'Bringing two spare paperbacks to swap at Pagdandi!', time: '3h ago' },
    ],
  },
  {
    id: 'design-photo',
    name: 'Design & Analog Walks',
    category: 'Creative',
    tone: 'coral',
    image: '/images/campus-courtyard.jpg',
    description: 'Early-morning photowalks, sketchbook jams, and visual critique tables across KP, Camp, and Deccan.',
    cadence: 'Alternating Saturdays · 8:30 AM',
    tags: ['design', 'photography', 'music/indie'],
    membersPreview: ['Tara M.', 'Diya V.', 'Siddharth L.', 'Nisha G.'],
    discussions: [
      { author: 'Diya V.', college: 'SID', text: 'Golden hour shadows near Fergusson amphitheater are unreal right now.', time: '5h ago' },
    ],
  },
  {
    id: 'chess-fitness',
    name: 'Slow Mornings & Chess',
    category: 'Wellness & Play',
    tone: 'olive',
    image: '/images/hero-cafe-table.jpg',
    description: 'Casual blitz boards, post-run cold brews, and screen-free Sunday mornings with students across campuses.',
    cadence: 'Every Sunday · 9:00 AM',
    tags: ['chess', 'fitness', 'cricket'],
    membersPreview: ['Kunal B.', 'Rohan N.', 'Pranav J.', 'Aanya S.'],
    discussions: [
      { author: 'Kunal B.', college: 'BMCC', text: 'Anyone up for 5-min blitz games at Koregaon Park this Sunday?', time: '1d ago' },
    ],
  },
];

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
