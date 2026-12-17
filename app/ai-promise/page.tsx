import type { Metadata } from 'next';
import Link from 'next/link';
import { Ban, Bot, Lock, ShieldCheck } from 'lucide-react';
import { Navigation } from '@/components/navigation';
import { Button } from '@/components/ui/button';
import { COMPANY_INFO } from '@/lib/company-info';

const URL = `${COMPANY_INFO.urls.website}/ai-promise`;
const TITLE = 'No AI Training: Human-Made Patterns';
const DESCRIPTION =
  "Your sewing, knitting and crochet patterns are never sold, shared or used to train AI. AI-generated patterns aren't allowed. A human-made pattern marketplace for independent designers.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} | ${COMPANY_INFO.name}` },
  description: DESCRIPTION,
  keywords: [
    'no AI training',
    'patterns not used for AI training',
    'AI-free sewing patterns',
    'human-made sewing patterns',
    'no AI generated patterns',
    'sell sewing patterns without AI',
    'indie pattern marketplace',
    'pattern designer marketplace',
  ],
  alternates: { canonical: URL },
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    url: URL,
    type: 'website',
    images: ['/opengraph-image.png?v=2'],
  },
  twitter: { card: 'summary_large_image', title: TITLE, description: DESCRIPTION },
};

const PROMISES = [
  {
    icon: ShieldCheck,
    title: 'We will never sell or share your work for AI training',
    body: "Not your pattern files, photos, descriptions or reviews. Not to AI companies, data brokers or anyone else, and we don't train AI on them ourselves. Your patterns are here to be sewn, not scraped.",
  },
  {
    icon: Ban,
    title: "AI-generated patterns aren't allowed",
    body: "Our rules only allow patterns made by people. There's no foolproof way to spot AI, but we review listings, check uploaded photos for AI labels, and look into every report from shoppers.",
  },
  {
    icon: Lock,
    title: 'Your pattern files stay private',
    body: "PDFs are stored privately and only sent to the people who buy them, with the buyer's email embedded in the file. They're never posted anywhere public.",
  },
  {
    icon: Bot,
    title: 'We tell AI crawlers to stay out',
    body: 'Our site asks known AI training crawlers (like GPTBot, Google-Extended, CCBot and ClaudeBot) not to collect our pages. Search engines can still find your listings, so shoppers can too.',
  },
];

const FAQ = [
  {
    q: 'Will my patterns be used to train AI?',
    a: "No. We never sell, license or share your patterns, photos, listings or reviews for AI training, and we don't use them to train AI ourselves. This is written into our Terms of Service.",
  },
  {
    q: 'Are AI-generated patterns allowed?',
    a: "No. Our rules only allow human-made patterns. There's no foolproof way to tell whether a pattern was made with AI, so we can't promise to catch everything, but we do our best: we review listings, look into every report, and take down listings we believe are AI-generated.",
  },
  {
    q: 'Can bots copy my listing from the public site?',
    a: "Listing photos and descriptions are public web pages so shoppers can find them. We ask AI training crawlers not to collect them, but some bots ignore those rules, so we can't stop every scraper. What we can promise is that we'll never hand your work over. Your pattern PDFs are never public.",
  },
  {
    q: 'Can I keep selling on other sites?',
    a: "Yes. You keep full ownership of your patterns and can sell them anywhere else too.",
  },
  {
    q: 'What if I see a listing that looks AI-generated?',
    a: 'Use "Report this listing" on the pattern\'s page. A person on our team reviews every report.',
  },
];

export default function AiPromisePage() {
  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: FAQ.map(item => ({
      '@type': 'Question',
      name: item.q,
      acceptedAnswer: { '@type': 'Answer', text: item.a },
    })),
  };

  return (
    <>
      <Navigation showMarketplaceLinks={true} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqJsonLd) }} />
      <div className="container mx-auto max-w-4xl px-4 py-10 sm:py-14">
        <article className="space-y-12">
          <header className="space-y-4 text-center">
            <p className="inline-flex items-center gap-1.5 rounded-full border bg-background px-3 py-1 text-xs font-medium">
              <ShieldCheck className="h-3.5 w-3.5 text-brand-ink" /> Our AI promise
            </p>
            <h1 className="text-3xl font-bold tracking-tight sm:text-5xl">
              Human-made patterns,{' '}
              <span className="bg-gradient-to-r from-rose-400 via-rose-300 to-rose-500 bg-clip-text text-transparent">
                never used to train AI
              </span>
            </h1>
            <p className="mx-auto max-w-2xl text-lg text-muted-foreground">
              Pattern designers put years of skill into their work. On {COMPANY_INFO.name}, that work
              is sold to people who want to sew it, and that&apos;s it.
            </p>
          </header>

          <section aria-label="Our promises" className="grid gap-4 sm:grid-cols-2">
            {PROMISES.map(p => (
              <div key={p.title} className="space-y-2 rounded-2xl border bg-background p-6 shadow-sm">
                <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-brand-soft text-brand-ink dark:bg-rose-950 dark:text-rose-300">
                  <p.icon className="h-5 w-5" />
                </div>
                <h2 className="font-semibold">{p.title}</h2>
                <p className="text-sm leading-relaxed text-muted-foreground">{p.body}</p>
              </div>
            ))}
          </section>

          <section className="rounded-3xl border bg-gradient-to-br from-brand-soft via-background to-background p-8 text-center dark:from-rose-950/30 sm:p-10">
            <h2 className="text-2xl font-bold">A home for designers who want their work protected</h2>
            <p className="mx-auto mt-3 max-w-2xl text-muted-foreground">
              Free to list, no listing or ad fees, and you keep the rights to everything you make.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button asChild size="lg">
                <Link href="/marketplace/sell">Sell your patterns</Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href="/marketplace">Browse human-made patterns</Link>
              </Button>
            </div>
          </section>

          <section className="space-y-4">
            <h2 className="text-2xl font-bold">Questions</h2>
            <div className="divide-y rounded-2xl border">
              {FAQ.map(item => (
                <div key={item.q} className="space-y-1 p-5">
                  <h3 className="font-semibold">{item.q}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">{item.a}</p>
                </div>
              ))}
            </div>
            <p className="text-sm text-muted-foreground">
              Read the full commitment in our{' '}
              <Link href="/terms#no-ai-training" className="underline underline-offset-4">
                Terms of Service
              </Link>{' '}
              and{' '}
              <Link href="/privacy" className="underline underline-offset-4">
                Privacy Policy
              </Link>
              .
            </p>
          </section>
        </article>
      </div>
    </>
  );
}
