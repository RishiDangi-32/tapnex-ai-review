export const CONFIG = {
  businessName: 'Vashtramm',
  googleReviewUrl: 'https://search.google.com/local/writereview?placeid=ChIJa3nDf-dXeTkRuotW7YX7w08',
  directionsUrl: 'https://maps.app.goo.gl/Kcu66DVikfdnnHzk6?g_st=ac',
  instagramUrl: 'https://www.instagram.com/vashtramm/',
  profilePhoto: '', // Optional URL to business logo photo; empty shows initial avatar fallback
  headerPhoto: '', // Optional URL to header cover banner; empty shows dark teal gradient cover
  allowPhotoUpload: true,
};

export const PALETTE = {
  ink: '#001219',
  brand: '#005f73',
  good: '#0a9396',
  mint: '#94d2bd',
  sand: '#e9d8a6',
  amber: '#ee9b00',
  ochre: '#ca6702',
  rust: '#bb3e03',
  bad: '#ae2012',
  ruby: '#9b2226',
  cream: '#f6f1e1',
  white: '#ffffff',
};

export const CONFETTI_COLORS = [
  PALETTE.brand,
  PALETTE.good,
  PALETTE.mint,
  PALETTE.sand,
  PALETTE.amber,
  PALETTE.ochre,
  PALETTE.rust,
  PALETTE.bad,
  PALETTE.ruby,
];

const slugKey = CONFIG.businessName.toLowerCase().replace(/[^a-z0-9]/g, '_') || 'business';
export const STORAGE_KEY_PHOTO = `tapnexx_review_photo_${slugKey}`;
export const STORAGE_KEY_HEADER_PHOTO = `tapnexx_review_header_${slugKey}`;
export const STORAGE_KEY_LANG = 'tapnexx_review_lang';
