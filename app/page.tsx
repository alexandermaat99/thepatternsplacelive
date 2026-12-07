import type { Metadata } from 'next';
import { Suspense } from 'react';
import { SectionSkeleton } from '@/components/home/section-skeleton';
import { COMPANY_INFO } from '@/lib/company-info';
import { Navigation } from '@/components/navigation';
import { PlatformBanner } from '@/components/platform-banner';
import { FoundingDesignersSpotlight } from '@/components/marketplace/founding-designers-spotlight';
import { HomeFabricRow } from '@/components/home/home-fabric-row';
import { HomeNewPatterns } from '@/components/home/home-new-patterns';
import { HomeHowItWorks, HomeSellCta } from '@/components/home/home-how-and-sell';
import { WhyDifferent } from '@/components/home/why-different';

// The homepage title is the most important one on the site. Lead with what
// people search for, then the brand.
// Pre-built and refreshed at most once a minute, so visitors get it instantly
// (no server wake-up on the first visit). Sections use public data only.
export const revalidate = 60;

const HOME_TITLE = `Indie Sewing & Knitting Patterns | ${COMPANY_INFO.name}`;

export const metadata: Metadata = {
  title: { absolute: HOME_TITLE },
  description:
    'Human-made sewing and knitting patterns from independent designers, never used to train AI. Instant PDF downloads, plus curated deadstock fabric to sew them.',
  openGraph: {
    title: HOME_TITLE,
    description: 'Discover modern sewing and crafting patterns from independent designers.',
    url: `${COMPANY_INFO.urls.website}/`,
    type: 'website',
    images: [
      {
        url: `${COMPANY_INFO.urls.website}/opengraph-image.png?v=2`,
        width: 1200,
        height: 630,
        alt: COMPANY_INFO.name,
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: HOME_TITLE,
    description: 'Discover modern sewing and crafting patterns from independent designers.',
    images: [`${COMPANY_INFO.urls.website}/twitter-image.png?v=2`],
  },
  alternates: {
    canonical: `${COMPANY_INFO.urls.website}/`,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
};

export default function Home() {
  return (
    <div className="bg-background">
      <Navigation showMarketplaceLinks={true} />
      <PlatformBanner />
      {/* Hero */}
      <section className="border-b bg-gradient-to-b from-background via-background to-muted/40">
        <div className="container mx-auto max-w-7xl px-4 pb-14 pt-8 sm:py-20 lg:py-24">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)] lg:items-center">
            <div className="space-y-6">
              {/* One line on phones: shorter first word and slightly smaller text */}
              {/* Same "woven label" look as the tag on the Why it's different card */}
              <div className="inline-flex whitespace-nowrap rounded-md bg-rose-400 p-1 text-[11px] font-medium text-white shadow-sm sm:text-xs">
                <span className="rounded-sm border border-dashed border-white/70 px-2 py-0.5">
                  <span className="sm:hidden">Indie</span>
                  <span className="hidden sm:inline">Independent</span>
                  &nbsp;designers · Human-made · Never used to train AI
                </span>
              </div>
              <div className="space-y-4">
                <h1 className="text-4xl font-bold tracking-tight sm:text-5xl lg:text-6xl">
                  Indie sewing patterns,{' '}
                  <span className="bg-gradient-to-r from-rose-400 via-rose-300 to-rose-500 bg-clip-text text-transparent">
                    straight from the designers
                  </span>
                </h1>
                <p className="max-w-xl text-base text-muted-foreground sm:text-lg">
                  Sewing and knitting patterns from independent designers, and curated deadstock
                  fabric to sew them in. AI-generated patterns aren&apos;t allowed, and designers&apos;
                  work is{' '}
                  <a href="/ai-promise" className="font-medium text-foreground underline underline-offset-4">
                    never sold or used to train AI
                  </a>
                  .
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a
                  href="/marketplace"
                  className="inline-flex items-center justify-center rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary/90"
                >
                  Browse patterns
                </a>
                <a
                  href="/marketplace/sell"
                  className="inline-flex items-center justify-center rounded-md border border-input bg-background px-5 py-2.5 text-sm font-semibold text-foreground shadow-sm transition hover:bg-muted"
                >
                  Sell your patterns
                </a>
              </div>
              <div className="flex flex-wrap items-center gap-x-6 gap-y-3 text-xs text-muted-foreground sm:text-sm">
                <span>Instant PDF downloads</span>
                <span className="h-1 w-1 rounded-full bg-muted-foreground/60" />
                <span>Curated deadstock fabric</span>
                <span className="h-1 w-1 rounded-full bg-muted-foreground/60" />
                <span>No AI training, ever</span>
              </div>
            </div>

            <div className="relative hidden lg:block">
              <WhyDifferent />
            </div>
          </div>
        </div>
      </section>

      {/* Each section hides itself when it has nothing to show, so the page grows with the catalog. */}
      {/* Streamed: the hero shows right away while these load from the database. */}
      <Suspense fallback={<SectionSkeleton />}>
        <HomeNewPatterns />
      </Suspense>
      <Suspense fallback={null}>
        <FoundingDesignersSpotlight />
      </Suspense>
      <Suspense fallback={<SectionSkeleton />}>
        <HomeFabricRow />
      </Suspense>
      <HomeHowItWorks />
      <HomeSellCta />
    </div>
  );
}
