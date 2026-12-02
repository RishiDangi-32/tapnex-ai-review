import type { SupportedLanguage } from '../../shared/constants';

export type QuickExperience = 'good' | 'average' | 'not_good';

export const QUICK_EXPERIENCE_OPTIONS: ReadonlyArray<{
  id: QuickExperience;
  label: string;
}> = [
  { id: 'good', label: 'Good' },
  { id: 'average', label: 'Average' },
  { id: 'not_good', label: 'Not good' },
];

export const QUICK_EXPERIENCE_OPTIONS_HI: ReadonlyArray<{
  id: QuickExperience;
  label: string;
}> = [
  { id: 'good', label: 'अच्छा' },
  { id: 'average', label: 'ठीक-ठाक' },
  { id: 'not_good', label: 'अच्छा नहीं' },
];

export function getQuickExperienceOptions(language: SupportedLanguage = 'en') {
  return language === 'hi' ? QUICK_EXPERIENCE_OPTIONS_HI : QUICK_EXPERIENCE_OPTIONS;
}

function formatTopicForSentence(topic: string, language: SupportedLanguage): string {
  const trimmed = topic.trim();
  if (!trimmed) return '';
  if (language === 'hi') {
    return trimmed;
  }
  // Preserve uppercase acronyms (e.g. "AC", "WiFi", "VIP") while lowercasing standard title-case phrases
  if (/^[A-Z0-9]{2,5}$/.test(trimmed)) {
    return trimmed;
  }
  return trimmed.charAt(0).toLowerCase() + trimmed.slice(1);
}

export function formatTopicList(
  topics: string[],
  language: SupportedLanguage = 'en'
): string {
  const cleaned = topics
    .map((topic) => formatTopicForSentence(topic, language))
    .filter(Boolean);

  if (cleaned.length === 0) return '';
  if (cleaned.length === 1) return cleaned[0];
  if (language === 'hi') {
    if (cleaned.length === 2) return `${cleaned[0]} और ${cleaned[1]}`;
    return `${cleaned.slice(0, -1).join(', ')} और ${cleaned[cleaned.length - 1]}`;
  }
  if (cleaned.length === 2) return `${cleaned[0]} and ${cleaned[1]}`;
  return `${cleaned.slice(0, -1).join(', ')}, and ${cleaned[cleaned.length - 1]}`;
}

export function buildQuickReviewDraft(params: {
  businessName: string;
  experience: QuickExperience;
  selectedTopics: string[];
  variantIndex?: number;
  language?: SupportedLanguage;
}): { draft: string; variantCount: number; needsOptionalDetailHint: boolean } {
  const language: SupportedLanguage = params.language ?? 'en';
  const name = params.businessName.trim() || (language === 'hi' ? 'इस जगह' : 'this business');
  const topicPhrase = formatTopicList(params.selectedTopics, language);
  const hasTopics = topicPhrase.length > 0;

  let templates: string[];

  if (language === 'hi') {
    if (params.experience === 'good') {
      templates = hasTopics
        ? [
            `${name} में मेरा अनुभव अच्छा रहा, खासकर ${topicPhrase} के मामले में।`,
            `कुल मिलाकर ${name} में अनुभव अच्छा था, जिसमें ${topicPhrase} भी शामिल हैं।`,
            `मैंने ${name} विजिट किया और ${topicPhrase} को लेकर मेरा अनुभव अच्छा रहा।`,
          ]
        : [
            `${name} में मेरा अनुभव अच्छा रहा।`,
            `कुल मिलाकर ${name} में मेरा अनुभव अच्छा था।`,
            `मैंने ${name} विजिट किया और यहाँ का अनुभव अच्छा रहा।`,
          ];
    } else if (params.experience === 'average') {
      templates = hasTopics
        ? [
            `${name} में मेरा अनुभव ठीक-ठाक रहा, खासकर ${topicPhrase} के मामले में।`,
            `मैंने ${name} विजिट किया और ${topicPhrase} को लेकर अनुभव सामान्य रहा।`,
            `कुल मिलाकर ${name} में ${topicPhrase} के साथ मेरा अनुभव ठीक-ठाक था।`,
          ]
        : [
            `${name} में मेरा अनुभव ठीक-ठाक रहा।`,
            `मैंने ${name} विजिट किया और कुल अनुभव सामान्य था।`,
            `कुल मिलाकर ${name} में मेरा अनुभव ठीक-ठाक था।`,
          ];
    } else {
      templates = hasTopics
        ? [
            `${name} में मेरा अनुभव अच्छा नहीं रहा, खासकर ${topicPhrase} के मामले में।`,
            `${name} में ${topicPhrase} को लेकर मेरा अनुभव संतोषजनक नहीं था।`,
            `कुल मिलाकर ${name} की मेरी विजिट अच्छी नहीं रही, विशेष रूप से ${topicPhrase} के कारण।`,
          ]
        : [
            `${name} में मेरा अनुभव अच्छा नहीं रहा।`,
            `${name} की मेरी विजिट का अनुभव अच्छा नहीं था।`,
            `कुल मिलाकर ${name} में मेरा अनुभव संतोषजनक नहीं रहा।`,
          ];
    }
  } else if (params.experience === 'good') {
    templates = hasTopics
      ? [
          `Had a good experience at ${name}, especially regarding the ${topicPhrase}.`,
          `Overall, my experience at ${name} was good, including the ${topicPhrase}.`,
          `I visited ${name} and had a good experience with the ${topicPhrase}.`,
        ]
      : [
          `Had a good experience at ${name}.`,
          `Overall, my experience at ${name} was good.`,
          `I visited ${name} and had a good overall experience.`,
        ];
  } else if (params.experience === 'average') {
    templates = hasTopics
      ? [
          `My experience at ${name} was average overall, particularly regarding the ${topicPhrase}.`,
          `I visited ${name} and found the overall experience to be average, including the ${topicPhrase}.`,
          `Had an average experience at ${name} with the ${topicPhrase}.`,
        ]
      : [
          `My experience at ${name} was average overall.`,
          `I visited ${name} and found the experience to be average.`,
          `Had an average overall experience at ${name}.`,
        ];
  } else {
    templates = hasTopics
      ? [
          `My experience at ${name} was not good, particularly regarding the ${topicPhrase}.`,
          `I did not have a good experience at ${name} with the ${topicPhrase}.`,
          `Overall, my visit to ${name} was not good, especially concerning the ${topicPhrase}.`,
        ]
      : [
          `My experience at ${name} was not good.`,
          `I did not have a good experience during my visit to ${name}.`,
          `Overall, my experience at ${name} was not good.`,
        ];
  }

  const index = Math.abs(params.variantIndex ?? 0) % templates.length;
  return {
    draft: templates[index],
    variantCount: templates.length,
    needsOptionalDetailHint: !hasTopics,
  };
}
