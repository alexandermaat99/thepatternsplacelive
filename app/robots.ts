import { MetadataRoute } from 'next';
import { COMPANY_INFO } from '@/lib/company-info';

/**
 * Crawlers that collect pages to TRAIN AI models. We promise designers their
 * work won't be used for AI training (see /ai-promise), so these are asked
 * to stay out entirely. AI *search* bots that send shoppers here (ChatGPT
 * search: OAI-SearchBot / ChatGPT-User; Claude-SearchBot; PerplexityBot) and
 * regular search engines are still allowed.
 */
const AI_TRAINING_CRAWLERS = [
  'GPTBot', // OpenAI training
  'Google-Extended', // Gemini training (doesn't affect Google Search)
  'Applebot-Extended', // Apple AI training (doesn't affect Apple search)
  'CCBot', // Common Crawl, used by most AI training sets
  'ClaudeBot', // Anthropic training
  'anthropic-ai',
  'meta-externalagent', // Meta AI training
  'FacebookBot',
  'Bytespider', // ByteDance
  'cohere-ai',
  'cohere-training-data-crawler',
  'Diffbot',
  'Omgilibot',
  'Timpibot',
  'ImagesiftBot',
  'img2dataset',
];

export default function robots(): MetadataRoute.Robots {
  const baseUrl = COMPANY_INFO.urls.website;

  return {
    rules: [
      { userAgent: AI_TRAINING_CRAWLERS, disallow: '/' },
      {
        userAgent: '*',
        allow: '/',
        // No trailing slashes: '/dashboard/' would not block '/dashboard' itself.
        disallow: [
          '/api/',
          '/dashboard',
          '/cart',
          '/checkout',
          '/auth/',
          '/protected',
          '/test-',
          '/marketplace/success',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
