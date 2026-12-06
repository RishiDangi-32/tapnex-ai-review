import { CONFIG } from './config.js';
import { getCategoryDisplayName, normalizeKeywordKey } from '../shared/constants';

export const TOPICS = [
  {
    id: 'food_quality',
    en: 'Food quality',
    hi: 'खाने की क्वालिटी',
    aliases: ['भोजन की गुणवत्ता', 'food quality'],
    phrases: {
      good: {
        en: ['fresh and thoughtfully prepared food', 'consistent and high food quality'],
        hi: ['ताज़ा और बढ़िया तरीके से तैयार किया गया खाना', 'खाने की लाजवाब क्वालिटी'],
      },
      average: {
        en: ['mostly decent food quality', 'food quality that was alright overall'],
        hi: ['खाने की क्वालिटी ठीक-ठाक थी', 'कुल मिलाकर ठीक गुणवत्ता वाला खाना'],
      },
      not_good: {
        en: ['food quality fell short of expectations', 'dishes did not taste as fresh as hoped'],
        hi: ['खाने की क्वालिटी उम्मीद के मुताबिक नहीं थी', 'व्यंजन उतने ताज़ा नहीं लगे'],
      },
    },
  },
  {
    id: 'taste',
    en: 'Taste',
    hi: 'स्वाद',
    aliases: ['स्वाद', 'taste'],
    phrases: {
      good: {
        en: ['rich, authentic flavors in every bite', 'delicious taste across the dishes we ordered'],
        hi: ['हर व्यंजन में भरपूर और बेहतरीन स्वाद', 'बेहद स्वादिष्ट और संतुलित मसाले'],
      },
      average: {
        en: ['pleasant enough flavors though nothing extraordinary', 'an okay taste overall'],
        hi: ['स्वाद ठीक था पर कुछ खास नहीं लगा', 'सामान्य लेकिन पसंद आने वाला स्वाद'],
      },
      not_good: {
        en: ['flavors felt flat and underwhelming', 'the taste missed the mark for us'],
        hi: ['स्वाद काफी फीका और उम्मीद से कम लगा', 'खाने के स्वाद में सुधार की ज़रूरत लगी'],
      },
    },
  },
  {
    id: 'service',
    en: 'Service',
    hi: 'सर्विस',
    aliases: ['सेवा', 'service', 'service quality', 'सेवा की गुणवत्ता', 'service speed', 'सेवा की गति'],
    phrases: {
      good: {
        en: ['prompt and attentive service', 'smooth and reliable service throughout'],
        hi: ['तेज़ और ध्यान रखने वाली सर्विस', 'आरामदायक और समय पर मिलने वाली सेवा'],
      },
      average: {
        en: ['service was steady though a bit slow at times', 'reasonably helpful service'],
        hi: ['सर्विस ठीक थी लेकिन कभी-कभी थोड़ी धीमी लगी', 'सामान्य और संतोषजनक सेवा'],
      },
      not_good: {
        en: ['slow and uncoordinated service', 'service needed better attentiveness'],
        hi: ['काफी धीमी और अव्यवस्थित सर्विस', 'सेवा में तालमेल और फुर्ती की कमी थी'],
      },
    },
  },
  {
    id: 'staff',
    en: 'Staff behaviour',
    hi: 'स्टाफ का व्यवहार',
    aliases: ['staff behaviour', 'स्टाफ का व्यवहार', 'staff assistance', 'स्टाफ की मदद', 'staff communication', 'स्टाफ का संवाद'],
    phrases: {
      good: {
        en: ['warm, courteous, and welcoming staff', 'polite team members who checked in kindly'],
        hi: ['स्टाफ का बेहद विनम्र और दोस्ताना व्यवहार', 'मिलनसार और मददगार टीम'],
      },
      average: {
        en: ['staff were polite enough during a busy hour', 'generally courteous staff'],
        hi: ['भीड़ के बीच भी स्टाफ का व्यवहार ठीक रहा', 'सामान्य और शालीन स्टाफ व्यवहार'],
      },
      not_good: {
        en: ['staff felt unresponsive to requests', 'a warmer attitude from the staff would help'],
        hi: ['स्टाफ का व्यवहार थोड़ा रूखा लगा', 'ग्राहकों की बात पर स्टाफ ने कम ध्यान दिया'],
      },
    },
  },
  {
    id: 'cleanliness',
    en: 'Cleanliness',
    hi: 'साफ-सफाई',
    aliases: ['साफ-सफाई', 'cleanliness', 'hygiene', 'स्वच्छता', 'hygiene & cleanliness', 'स्वच्छता और साफ-सफाई', 'store cleanliness', 'दुकान की साफ-सफाई'],
    phrases: {
      good: {
        en: ['spotless surroundings and neat presentation', 'clean, hygienic, and well-maintained space'],
        hi: ['साफ-सुथरा और स्वच्छ वातावरण', 'बहुत अच्छी साफ-सफाई और हाइजीन'],
      },
      average: {
        en: ['acceptable cleanliness across the space', 'area was mostly tidy and clean'],
        hi: ['जगह कुल मिलाकर साफ थी', 'सफाई सामान्य स्तर की थी'],
      },
      not_good: {
        en: ['cleanliness around the area needed attention', 'space could have been kept cleaner'],
        hi: ['आसपास साफ-सफाई पर ध्यान देने की ज़रूरत थी', 'सफाई व्यवस्था उम्मीद से कमज़ोर थी'],
      },
    },
  },
  {
    id: 'waiting_time',
    en: 'Waiting time',
    hi: 'इंतजार का समय',
    aliases: ['प्रतीक्षा समय', 'waiting time', 'timeliness', 'समय पर सेवा'],
    phrases: {
      good: {
        en: ['minimal waiting time and timely attention', 'everything moved quickly without unnecessary delay'],
        hi: ['कम इंतजार और समय पर मिलने वाली सेवा', 'बिना ज्यादा इंतजार किए काम जल्दी हो गया'],
      },
      average: {
        en: ['a moderate waiting time', 'waiting time took a little patience'],
        hi: ['थोड़ा इंतजार करना पड़ा', 'इंतजार का समय मध्यम और सहने लायक था'],
      },
      not_good: {
        en: ['noticeably long waiting time', 'we had to wait far longer than expected'],
        hi: ['उम्मीद से काफी ज्यादा इंतजार करना पड़ा', 'काफी देरी हुई'],
      },
    },
  },
  {
    id: 'portion_size',
    en: 'Portion size',
    hi: 'खाने की मात्रा',
    aliases: ['भोजन की मात्रा', 'portion size'],
    phrases: {
      good: {
        en: ['generous and satisfying portion sizes', 'hearty servings that easily filled us up'],
        hi: ['भरपूर और संतुष्ट करने वाली खाने की मात्रा', 'अच्छी पोर्शन साइज़ जो पेट भरने के लिए काफी थी'],
      },
      average: {
        en: ['standard portion sizes', 'portions were adequate for the price'],
        hi: ['खाने की मात्रा सामान्य थी', 'पोर्शन साइज़ ठीक-ठाक थी'],
      },
      not_good: {
        en: ['smaller portion sizes than expected', 'portions felt quite modest for a full meal'],
        hi: ['उम्मीद के मुकाबले खाने की मात्रा कम थी', 'पोर्शन साइज़ थोड़ी छोटी लगी'],
      },
    },
  },
  {
    id: 'pricing',
    en: 'Pricing',
    hi: 'कीमत',
    aliases: ['कीमत', 'pricing', 'value for money', 'पैसे की कीमत', 'pricing transparency', 'कीमत में पारदर्शिता'],
    phrases: {
      good: {
        en: ['fair pricing and strong value for money', 'reasonable rates for the quality provided'],
        hi: ['सही कीमत और पैसे की पूरी वसूली', 'क्वालिटी के हिसाब से वाजिब दाम'],
      },
      average: {
        en: ['pricing felt fair, slightly on the premium side', 'moderate pricing overall'],
        hi: ['कीमतें सामान्य से थोड़ी ज्यादा लेकिन ठीक थीं', 'कुल मिलाकर औसत कीमतें'],
      },
      not_good: {
        en: ['felt overpriced for the overall experience', 'value for money was disappointing'],
        hi: ['अनुभव के हिसाब से कीमतें काफी ज्यादा लगीं', 'दाम के मुताबिक वैल्यू कम महसूस हुई'],
      },
    },
  },
  {
    id: 'packaging',
    en: 'Packaging',
    hi: 'पैकेजिंग',
    aliases: ['पैकेजिंग', 'packaging'],
    phrases: {
      good: {
        en: ['neat, sturdy, and spill-proof packaging', 'well-sealed packaging that kept everything intact'],
        hi: ['मजबूत, साफ और सुरक्षित पैकेजिंग', 'बेहतरीन पैकेजिंग जिससे सब सुरक्षित रहा'],
      },
      average: {
        en: ['simple, workable packaging', 'packaging held up okay during transit'],
        hi: ['साधारण लेकिन ठीक-ठाक पैकेजिंग', 'पैकेजिंग कामचलाऊ और सही रही'],
      },
      not_good: {
        en: ['flimsy packaging with minor leaks', 'packaging needed better sealing'],
        hi: ['कमज़ोर पैकेजिंग जिससे थोड़ी दिक्कत हुई', 'पैकेजिंग को और सुरक्षित बनाने की ज़रूरत थी'],
      },
    },
  },
  {
    id: 'delivery',
    en: 'Delivery experience',
    hi: 'डिलीवरी अनुभव',
    aliases: ['डिलीवरी अनुभव', 'delivery experience'],
    phrases: {
      good: {
        en: ['fast and punctual delivery experience', 'smooth, on-time delivery'],
        hi: ['तेज़ और समय पर मिलने वाली डिलीवरी', 'बिना किसी परेशानी के बढ़िया डिलीवरी'],
      },
      average: {
        en: ['delivery took slightly longer than estimated', 'an average delivery experience'],
        hi: ['डिलीवरी तय समय से थोड़ी देर से पहुंची', 'डिलीवरी अनुभव सामान्य रहा'],
      },
      not_good: {
        en: ['delayed delivery and communication gaps', 'delivery took much too long to arrive'],
        hi: ['डिलीवरी काफी देर से हुई', 'डिलीवरी का अनुभव निराशाजनक रहा'],
      },
    },
  },
  {
    id: 'communication',
    en: 'Communication',
    hi: 'बातचीत और जानकारी',
    aliases: ['communication', 'बातचीत और जानकारी', 'संवाद', 'संवाद और जानकारी'],
    phrases: {
      good: {
        en: ['clear and helpful communication throughout', 'transparent explanations with zero confusion'],
        hi: ['स्पष्ट और मददगार बातचीत', 'हर बात की साफ और सटीक जानकारी'],
      },
      average: {
        en: ['communication was decent though it could be clearer', 'generally clear updates'],
        hi: ['जानकारी ठीक मिली हालांकि और स्पष्ट हो सकती थी', 'सामान्य संवाद रहा'],
      },
      not_good: {
        en: ['communication gaps caused confusion', 'clearer updates would have helped'],
        hi: ['सही जानकारी और संवाद की कमी महसूस हुई', 'स्पष्ट अपडेट न मिलने से परेशानी हुई'],
      },
    },
  },
  {
    id: 'convenience',
    en: 'Convenience',
    hi: 'सुविधा',
    aliases: ['convenience', 'सुविधा', 'overall experience', 'कुल अनुभव', 'ambience', 'माहौल', 'hospitality', 'मेहमाननवाजी'],
    phrases: {
      good: {
        en: ['a smooth and convenient experience', 'pleasant atmosphere and thoughtful care'],
        hi: ['सुगम और सुविधाजनक अनुभव', 'आरामदायक माहौल और बढ़िया इंतज़ाम'],
      },
      average: {
        en: ['convenient enough overall', 'comfortable experience with room for polish'],
        hi: ['कुल मिलाकर सुविधा ठीक रही', 'सामान्य लेकिन संतोषजनक व्यवस्था'],
      },
      not_good: {
        en: ['convenience and comfort fell short', 'overall flow felt a bit disorganized'],
        hi: ['सुविधा और व्यवस्था उम्मीद के मुताबिक नहीं रही', 'माहौल व इंतज़ाम में सुधार की ज़रूरत थी'],
      },
    },
  },
];

const TOPIC_ALIAS_MAP = new Map();
TOPICS.forEach((topic) => {
  TOPIC_ALIAS_MAP.set(normalizeKeywordKey(topic.en), topic);
  TOPIC_ALIAS_MAP.set(normalizeKeywordKey(topic.hi), topic);
  (topic.aliases || []).forEach((alias) => {
    TOPIC_ALIAS_MAP.set(normalizeKeywordKey(alias), topic);
  });
});

function buildDynamicTopicPhrase(topicLabel, mood, lang, idx) {
  const matched = TOPIC_ALIAS_MAP.get(normalizeKeywordKey(topicLabel));
  if (matched) {
    const pool = matched.phrases[mood][lang];
    return pool[idx % pool.length];
  }

  const label = topicLabel.trim();
  if (lang === 'hi') {
    if (mood === 'good') {
      const opts = [`शानदार ${label}`, `${label} का बेहतरीन स्तर`];
      return opts[idx % opts.length];
    }
    if (mood === 'average') {
      const opts = [`${label} ठीक-ठाक रहा`, `सामान्य ${label}`];
      return opts[idx % opts.length];
    }
    const opts = [`${label} उम्मीद के मुताबिक नहीं था`, `${label} में सुधार की ज़रूरत`];
    return opts[idx % opts.length];
  }

  if (mood === 'good') {
    const opts = [`the great ${label.toLowerCase()}`, `impressive ${label.toLowerCase()}`];
    return opts[idx % opts.length];
  }
  if (mood === 'average') {
    const opts = [`okay ${label.toLowerCase()}`, `decent ${label.toLowerCase()} with room to improve`];
    return opts[idx % opts.length];
  }
  const opts = [`disappointing ${label.toLowerCase()}`, `${label.toLowerCase()} needing improvement`];
  return opts[idx % opts.length];
}

function joinList(items, lang, mood) {
  if (items.length === 0) return '';
  if (items.length === 1) return items[0];
  const conj = lang === 'hi' ? ' और ' : mood === 'not_good' ? ' and ' : ' along with ';
  return `${items.slice(0, -1).join(', ')}${conj}${items[items.length - 1]}`;
}

export function getTranslations(lang, params = {}) {
  const name = (params.businessName || CONFIG.businessName).trim() || CONFIG.businessName;
  const category = params.category || 'Restaurant';
  const categoryLabel = getCategoryDisplayName(category, lang);
  const brandName = params.brandName || 'TAPNEXX';
  const tagline = params.tagline || 'One Tap. Endless Possibilities.';
  const isFoodPlace = category === 'Restaurant' || category === 'Cafe';

  if (lang === 'hi') {
    return {
      category: categoryLabel,
      verifiedTitle: 'सत्यापित व्यवसाय',
      partnerTag: `${brandName} सत्यापित पार्टनर`,
      uploadHint: 'प्रोफ़ाइल फ़ोटो बदलने के लिए टैप या ड्रॉप करें',
      resetPhoto: 'प्रोफ़ाइल फ़ोटो हटाएं',
      addHeaderPhoto: 'हेडर फ़ोटो जोड़ें',
      changeHeaderPhoto: 'हेडर फ़ोटो बदलें',
      removeHeaderPhoto: 'हेडर फ़ोटो हटाएं',
      previewBanner: 'एडमिन प्रिव्यू · विज़िट काउंट नहीं होंगे',
      returnToDetails: 'बिज़नेस विवरण पर लौटें',
      heroWord1: 'अपना अनुभव',
      heroWord2: 'साझा करें',
      heroSub: `आपकी ईमानदार प्रतिक्रिया ${name} को हर दिन और बेहतर सेवा देने में मदद करती है।`,
      tabQuick: 'क्विक रिव्यू',
      tabWrite: 'अपना अनुभव लिखें',
      quickMoodTitle: 'आपका अनुभव कैसा रहा?',
      quickMoodHint: 'विषय चुनने और ड्राफ्ट बनाने के लिए अपना अनुभव चुनें।',
      moods: { good: 'अच्छा', average: 'ठीक-ठाक', not_good: 'अच्छा नहीं' },
      quickTopicsTitle: 'क्या खास रहा? (वैकल्पिक)',
      quickTopicsHintLocked: 'विषय चुनने के लिए पहले ऊपर अनुभव चुनें।',
      quickTopicsHintUnlocked: 'रिव्यू में शामिल करने के लिए अपने पसंदीदा बिंदु चुनें।',
      reword: 'अलग लिखें',
      previewPlaceholder: 'तुरंत रिव्यू देखने के लिए ऊपर अच्छा, ठीक-ठाक या अच्छा नहीं चुनें...',
      quickCta: 'क्विक रिव्यू बनाएं',
      quickError: 'आगे बढ़ने से पहले कृपया अच्छा, ठीक-ठाक या अच्छा नहीं चुनें।',
      writeRatingTitle: 'अपने अनुभव को रेटिंग दें',
      starPrompt: 'रेटिंग देने के लिए स्टार चुनें (1 से 5)',
      starLabels: {
        1: '1 / 5 · बहुत खराब',
        2: '2 / 5 · सुधार की ज़रूरत',
        3: '3 / 5 · ठीक-ठाक',
        4: '4 / 5 · अच्छा',
        5: '5 / 5 · बेहतरीन!',
      },
      writeStartersTitle: 'शुरुआत करने में मदद चाहिए?',
      writeStartersHint: 'बॉक्स में जोड़ने के लिए किसी भी चिप पर टैप करें।',
      starters: isFoodPlace
        ? [
            `आज ${name} विज़िट किया और मुझे बहुत पसंद आया कि `,
            'खाना ताज़ा और स्वादिष्ट था, खासतौर पर ',
            'यहाँ की सर्विस और स्टाफ का व्यवहार ',
            'एक खास बात जो मुझे अच्छी लगी वह थी ',
            'एक सुझाव जिस पर सुधार किया जा सकता है वह है ',
          ]
        : [
            `आज ${name} विज़िट किया और मेरा अनुभव बहुत अच्छा रहा क्योंकि `,
            'यहाँ की क्वालिटी और व्यवस्था काफी बढ़िया थी, खासकर ',
            'यहाँ की सर्विस और स्टाफ का व्यवहार ',
            'एक खास बात जो मुझे अच्छी लगी वह थी ',
            'एक सुझाव जिस पर सुधार किया जा सकता है वह है ',
          ],
      writeLabel: 'अपनी विजिट के बारे में बताएं',
      writePlaceholder: `${name} में आपको क्या पसंद आया या क्या बेहतर हो सकता है, यहाँ लिखें...`,
      polishWithAi: 'AI से बेहतर लिखें',
      polishingWithAi: 'रिव्यू बेहतर बना रहे हैं...',
      aiPolishError: 'AI अभी उपलब्ध नहीं है — आप सीधे अपना टेक्स्ट इस्तेमाल कर सकते हैं।',
      qualityPrompts: {
        needBoth: 'स्टार चुनें और कम से कम 10 अक्षर लिखें',
        needRating: 'सबमिट करने के लिए ऊपर स्टार रेटिंग चुनें',
        needChars: (n) => `सबमिट करने के लिए ${n} और अक्षर लिखें`,
        brief: 'संक्षिप्त · पोस्ट करने के लिए तैयार',
        helpful: 'उपयोगी · अन्य ग्राहकों के लिए बढ़िया जानकारी',
        detailed: 'विस्तृत · बेहद उपयोगी रिव्यू!',
      },
      writeCta: 'कॉपी करें और Google पर खोलें',
      progressQuick: {
        1: 'चरण 1 · बताएं आपका अनुभव कैसा रहा',
        2: 'चरण 2 · बिंदु चुनें या अलग शब्दों में लिखें',
        3: 'पूर्ण · रिव्यू Google के लिए कॉपी हो गया',
      },
      progressWrite: {
        1: 'चरण 1 · स्टार चुनें और 10+ अक्षर लिखें',
        2: 'चरण 2 · कॉपी कर के Google खोलने के लिए तैयार',
        3: 'पूर्ण · रिव्यू Google के लिए कॉपी हो गया',
      },
      tyTitle: 'अनुभव साझा करने के लिए धन्यवाद!',
      tySub: 'आपका रिव्यू क्लिपबोर्ड पर कॉपी हो गया है। अब Google Reviews में पेस्ट कर के पोस्ट करें!',
      tySubNoClipboard: 'ज़रूरत हो तो नीचे "फिर से कॉपी करें" दबाएं और Google Reviews में पेस्ट करें!',
      tyOpening: 'Google Reviews लगभग 1.4 सेकंड में खुल रहा है...',
      tyOpened: 'Google Reviews खुल गया है — अब पेस्ट कर के पोस्ट करें!',
      tyBadge: 'क्लिपबोर्ड पर कॉपी हुआ',
      copyAgain: 'फिर से कॉपी करें',
      copiedBtnFlash: 'कॉपी हो गया!',
      openGoogle: 'Google खोलें',
      startOver: 'फिर से शुरू करें',
      connectTitle: 'हमसे जुड़ें',
      connectSub: `${name} के नए अपडेट्स और संपर्क के लिए जुड़ें।`,
      directionsTitle: 'दिशा-निर्देश (Directions)',
      directionsSub: `${name} तक आसानी से पहुंचने के लिए Google Maps में रास्ता खोलें।`,
      directionsBtn: 'Google Maps में रास्ता देखें',
      instagramLabel: 'Instagram',
      footer: `${brandName} · ${tagline}`,
      notFoundTitle: 'रिव्यू लिंक नहीं मिला',
      notFoundDesc: `यह ${brandName} लिंक किसी सक्रिय बिज़नेस से जुड़ा नहीं है। कृपया QR कोड या NFC कार्ड जांचें।`,
      errorTitle: 'पेज लोड नहीं हो सका',
      tryAgain: 'फिर प्रयास करें',
      unavailableTitle: 'रिव्यू पेज अभी उपलब्ध नहीं है',
      unavailableDesc: `यह रिव्यू लिंक अस्थायी रूप से रोका गया है। कृपया सीधे ${name} से संपर्क करें।`,
      toasts: {
        reviewCopied: 'रिव्यू क्लिपबोर्ड पर कॉपी हो गया!',
        reviewSubmittedNoCopy: 'शेयर करने के लिए तैयार! ज़रूरत हो तो "फिर से कॉपी करें" दबाएं।',
        copiedAgain: 'रिव्यू फिर से कॉपी हो गया!',
        photoSaved: 'प्रोफ़ाइल फ़ोटो अपडेट और सेव हो गया!',
        photoRemoved: 'प्रोफ़ाइल फ़ोटो हटा दिया गया',
        headerSaved: 'हेडर कवर फ़ोटो अपडेट और सेव हो गया!',
        headerRemoved: 'हेडर कवर फ़ोटो हटा दिया गया',
        photoInvalid: 'कृपया एक मान्य इमेज फ़ाइल चुनें।',
        aiPolished: 'AI से रिव्यू बेहतर बना दिया गया!',
      },
    };
  }

  return {
    category: categoryLabel,
    verifiedTitle: 'Verified Business',
    partnerTag: `${brandName} Verified Partner`,
    uploadHint: 'Drop or tap photo to update',
    resetPhoto: 'Remove custom photo',
    addHeaderPhoto: 'Add Header Pic',
    changeHeaderPhoto: 'Change Header',
    removeHeaderPhoto: 'Remove header pic',
    previewBanner: 'Admin Preview · Visits not counted',
    returnToDetails: 'Return to Business Details',
    heroWord1: 'Share Your',
    heroWord2: 'Experience',
    heroSub: `Your honest feedback helps ${name} serve every guest even better.`,
    tabQuick: 'Quick Review',
    tabWrite: 'Write My Own Experience',
    quickMoodTitle: 'How was your experience?',
    quickMoodHint: 'Pick a mood to unlock topics and generate your draft.',
    moods: { good: 'Good', average: 'Average', not_good: 'Not good' },
    quickTopicsTitle: 'What stood out? (Optional)',
    quickTopicsHintLocked: 'Choose a mood above first to pick topics.',
    quickTopicsHintUnlocked: 'Tap any highlights to weave them into your review.',
    reword: 'Reword',
    previewPlaceholder: 'Select Good, Average, or Not good above to preview your personalized review...',
    quickCta: 'Create Quick Review',
    quickError: 'Please choose Good, Average, or Not good before continuing.',
    writeRatingTitle: 'Rate your experience',
    starPrompt: 'Tap a star to rate (1 to 5)',
    starLabels: {
      1: '1 / 5 · Poor',
      2: '2 / 5 · Needs improvement',
      3: '3 / 5 · Okay',
      4: '4 / 5 · Good',
      5: '5 / 5 · Loved it!',
    },
    writeStartersTitle: 'Need a starter phrase?',
    writeStartersHint: 'Tap any chip to add it into your review box.',
    starters: isFoodPlace
      ? [
          `Visited ${name} and really enjoyed `,
          'The food was fresh, flavorful, and ',
          'The service and staff behaviour were ',
          'One thing that stood out was ',
          'I would suggest improving ',
        ]
      : [
          `Visited ${name} and had a great experience because `,
          'The overall quality and attention to detail were ',
          'The service and staff behaviour were ',
          'One thing that stood out was ',
          'I would suggest improving ',
        ],
    writeLabel: 'Tell us about your visit',
    writePlaceholder: `Write what you liked or what could be better at ${name}...`,
    polishWithAi: 'Polish with AI',
    polishingWithAi: 'Polishing review...',
    aiPolishError: 'Could not polish right now — you can still submit your own words directly.',
    qualityPrompts: {
      needBoth: 'Select a star rating & write at least 10 characters',
      needRating: 'Select a star rating above to enable submit',
      needChars: (n) => `Add ${n} more character${n === 1 ? '' : 's'} to enable submit`,
      brief: 'Brief · Clear enough to post',
      helpful: 'Helpful · Good detail for fellow customers',
      detailed: 'Detailed · Super helpful review!',
    },
    writeCta: 'Copy & Continue to Google',
    progressQuick: {
      1: 'Step 1 · Choose how your visit went',
      2: 'Step 2 · Customize highlights or reword',
      3: 'Done · Review copied for Google',
    },
    progressWrite: {
      1: 'Step 1 · Pick a star rating & write 10+ chars',
      2: 'Step 2 · Ready to copy & open Google',
      3: 'Done · Review copied for Google',
    },
    tyTitle: 'Thank you for sharing!',
    tySub: 'Your review has been copied to your clipboard. Just paste it into Google Reviews and submit!',
    tySubNoClipboard: 'Tap "Copy again" below if needed, then paste your review into Google Reviews!',
    tyOpening: 'Opening Google Reviews in ~1.4s...',
    tyOpened: 'Google Reviews opened — paste & post anytime!',
    tyBadge: 'Copied to clipboard',
    copyAgain: 'Copy again',
    copiedBtnFlash: 'Copied!',
    openGoogle: 'Open Google',
    startOver: 'Start over',
    connectTitle: 'Connect With Us',
    connectSub: `Stay connected with ${name} for updates & offers.`,
    directionsTitle: 'Directions',
    directionsSub: `Visit ${name} in person — open route & location in Google Maps.`,
    directionsBtn: 'Get Directions',
    instagramLabel: 'Instagram',
    footer: `${brandName} · ${tagline}`,
    notFoundTitle: 'Review Link Not Found',
    notFoundDesc: `This ${brandName} link is not associated with an active business. Please check the QR code or NFC card and try again.`,
    errorTitle: 'Unable to Load Page',
    tryAgain: 'Try Again',
    unavailableTitle: 'Review Page Currently Unavailable',
    unavailableDesc: `This review assistance link is temporarily paused. Please reach out to ${name} directly if you would like to share feedback.`,
    toasts: {
      reviewCopied: 'Review copied to clipboard!',
      reviewSubmittedNoCopy: 'Ready to share! Tap "Copy again" if needed.',
      copiedAgain: 'Review copied to clipboard!',
      photoSaved: 'Profile photo updated & saved!',
      photoRemoved: 'Profile photo removed',
      headerSaved: 'Header cover photo updated & saved!',
      headerRemoved: 'Header cover photo removed',
      photoInvalid: 'Please select a valid image file.',
      aiPolished: 'Draft polished with AI!',
    },
  };
}

export const I18N = {
  en: getTranslations('en'),
  hi: getTranslations('hi'),
};

export function composeQuickReview(mood, selectedTopicLabels, lang, variant = 0, businessName = CONFIG.businessName) {
  if (!mood) return '';
  const name = businessName || CONFIG.businessName;
  const phrases = (selectedTopicLabels || [])
    .map((label, idx) => buildDynamicTopicPhrase(label, mood, lang, variant + idx))
    .filter(Boolean);

  const joined = joinList(phrases, lang, mood);

  if (lang === 'hi') {
    if (mood === 'good') {
      if (!joined) {
        const list = [
          `आज ${name} विज़िट करके बहुत अच्छा लगा। यहाँ का माहौल और मेहमाननवाज़ी दोनों शानदार थे और मैं फिर से आना पसंद करूँगा।`,
          `${name} में मेरा अनुभव बेहद बढ़िया रहा। गुणवत्ता और सेवा दोनों ने पूरा संतोष दिया।`,
          `${name} में शानदार समय बिताया! हर चीज़ व्यवस्थित और पसंद आने वाली थी, ज़रूर फिर विज़िट करूँगा।`,
        ];
        return list[variant % list.length];
      }
      const list = [
        `आज ${name} में बेहद शानदार अनुभव रहा — खासतौर पर ${joined} ने बहुत प्रभावित किया। कुल मिलाकर एक बेहतरीन विज़िट रही!`,
        `${name} में आकर बहुत अच्छा लगा। ${joined} वाकई काबिल-ए-तारीफ था, मैं सभी को यहाँ आने की सलाह दूँगा।`,
        `${name} की मेरी विज़िट यादगार रही, क्योंकि यहाँ ${joined} लाजवाब रहा। फिर से आने का इंतज़ार रहेगा!`,
      ];
      return list[variant % list.length];
    }

    if (mood === 'average') {
      if (!joined) {
        const list = [
          `${name} में मेरा अनुभव कुल मिलाकर ठीक-ठाक रहा। कुछ चीज़ें अच्छी थीं, हालांकि अनुभव को और बेहतर बनाया जा सकता है।`,
          `आज ${name} विज़िट किया और अनुभव सामान्य रहा। व्यवस्था संतोषजनक थी पर थोड़े सुधार की गुंजाइश है।`,
          `${name} में ठीक समय बिताया — अनुभव बुरा नहीं था, पर थोड़ा और बेहतर हो सकता था।`,
        ];
        return list[variant % list.length];
      }
      const list = [
        `${name} में मेरा अनुभव ठीक-ठाक रहा। ${joined} मिला-जुला रहा, हालांकि थोड़ा और ध्यान देने से अनुभव बेहतरीन हो सकता है।`,
        `आज ${name} गया था — कुल मिलाकर ठीक रहा, जहां ${joined} औसत और संतोषजनक लगा।`,
        `${name} में साधारण लेकिन ठीक विज़िट रही। ${joined} में हल्का सुधार होने पर अनुभव और अच्छा लगेगा।`,
      ];
      return list[variant % list.length];
    }

    if (!joined) {
      const list = [
        `${name} में मेरा आज का अनुभव उम्मीद के मुताबिक नहीं रहा। कुल मिलाकर सुधार की काफी गुंजाइश महसूस हुई।`,
        `इस बार ${name} की विज़िट से थोड़ी निराशा हुई। उम्मीद है आगे सेवा और गुणवत्ता पर बेहतर ध्यान दिया जाएगा।`,
        `${name} में अनुभव ठीक नहीं रहा — कुछ बुनियादी बातों को बेहतर किया जाए तो ग्राहकों को अच्छा लगेगा।`,
      ];
      return list[variant % list.length];
    }
    const list = [
      `${name} में आज का अनुभव निराशाजनक रहा, खासकर ${joined} उम्मीद पर खरा नहीं उतरा। उम्मीद है प्रबंधन इस पर ध्यान देगा।`,
      `इस बार ${name} विज़िट कर के अच्छा अनुभव नहीं मिला क्योंकि ${joined} में काफी कमी महसूस हुई।`,
      `${name} में मेरा अनुभव कुछ खास अच्छा नहीं रहा — ${joined} में सुधार की सख्त ज़रूरत लगी।`,
    ];
    return list[variant % list.length];
  }

  if (mood === 'good') {
    if (!joined) {
      const list = [
        `Had a wonderful experience at ${name}! Everything felt welcoming from start to finish, and I will happily come back again.`,
        `Really enjoyed my visit to ${name}. Thoughtful care and warm hospitality made for a memorable experience.`,
        `${name} delivered a fantastic experience overall — dependable quality and attentive service. Highly recommended!`,
      ];
      return list[variant % list.length];
    }
    const list = [
      `Had a wonderful visit to ${name}! I especially appreciated ${joined}. Would definitely recommend coming here.`,
      `Really enjoyed my time at ${name}, highlighted by ${joined}. Everything came together smoothly.`,
      `${name} exceeded expectations today — loved ${joined}. Gladly recommending this place to others!`,
    ];
    return list[variant % list.length];
  }

  if (mood === 'average') {
    if (!joined) {
      const list = [
        `My visit to ${name} was okay overall. A few things went nicely, though there is still room to make the experience stronger.`,
        `Stopped by ${name} recently and had a mixed, average experience. It was alright, just nothing that stood out strongly.`,
        `Had a decent but fairly ordinary visit at ${name}. With a little more consistency, it could easily be much better.`,
      ];
      return list[variant % list.length];
    }
    const list = [
      `Had an okay visit at ${name}. Overall I noticed ${joined}, so there is a bit of room for a smoother experience next time.`,
      `My experience at ${name} was fairly average, with ${joined}. A few small improvements would elevate the visit nicely.`,
      `Visited ${name} recently — an alright experience overall, though ${joined} left some room to improve.`,
    ];
    return list[variant % list.length];
  }

  if (!joined) {
    const list = [
      `My recent experience at ${name} fell short of what I expected. I hope the team looks into improving the overall consistency.`,
      `Unfortunately, my visit to ${name} was disappointing this time. A little more attention to guest experience would go a long way.`,
      `Did not have the best visit at ${name}. Several areas felt off today, and I hope things improve soon.`,
    ];
    return list[variant % list.length];
  }
  const list = [
    `Unfortunately, my visit to ${name} was disappointing because ${joined}. Sharing this honestly so the team can improve.`,
    `My experience at ${name} did not go as hoped — in particular, ${joined}. Hoping to see better attention to these details.`,
    `Left ${name} feeling underwhelmed this time since ${joined}. Some focus on fixing these issues would really help.`,
  ];
  return list[variant % list.length];
}
