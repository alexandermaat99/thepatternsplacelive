import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Download, EyeOff, FileText, ShieldCheck, Tag, Users } from 'lucide-react';
import { FoundingDesignersSpotlight } from '@/components/marketplace/founding-designers-spotlight';
import { COMPANY_INFO } from '@/lib/company-info';

const SIGN_UP_URL = '/auth/sign-up?redirect=/marketplace/sell';
const LOG_IN_URL = '/auth/login?redirect=/marketplace/sell';

const STEPS = [
  {
    title: 'Create a free account',
    body: 'Sign up in under a minute. There is no cost to open a shop or list a pattern.',
  },
  {
    title: 'Upload your pattern',
    body: 'Add your PDF files, photos, a description and a price, or list it for free. Save it as a draft until it’s ready. Buyers get your files right away, by email and in their account.',
  },
  {
    title: 'Get paid',
    body: 'Set up payouts once through Stripe, our payments partner, and your earnings are sent straight to your bank account.',
  },
];

const TOOLS = [
  { icon: Tag, title: 'Your own discount codes', body: 'Run a sale or thank your followers. Share a link and the code applies itself.' },
  { icon: FileText, title: 'Drafts', body: 'Save a listing before it’s finished. Only you can see it until you publish.' },
  { icon: EyeOff, title: 'Hide anytime', body: 'Taking a break or updating a pattern? Hide it with one tap and bring it back later.' },
  { icon: Download, title: 'Re-downloads for buyers', body: 'Buyers can always download their files again, watermarked with their email.' },
  { icon: Users, title: 'Tell buyers about updates', body: 'Fixed something? Email everyone who bought it that there’s a new version.' },
];

/** Public "sell with us" page shown at /marketplace/sell to logged-out visitors. */
export function SellLanding() {
  return (
    <div className="container mx-auto px-4 py-10 max-w-3xl space-y-10">
      <section className="text-center space-y-4">
        <h1 className="text-3xl sm:text-4xl font-bold">Sell your patterns</h1>
        <p className="text-lg text-muted-foreground">
          {COMPANY_INFO.name} is a marketplace for independent creators selling digital sewing,
          knitting, crochet, and other crafting patterns. List your designs as instant downloads and
          keep doing what you love.
        </p>
        <p className="inline-flex items-center gap-2 rounded-full border border-brand-line bg-brand-soft px-4 py-1.5 text-sm font-medium text-brand-deep dark:border-rose-900 dark:bg-rose-950 dark:text-rose-100">
          <ShieldCheck className="h-4 w-4" /> Your patterns are never sold or used to train AI
        </p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center pt-2">
          <Button asChild size="lg">
            <Link href={SIGN_UP_URL}>Start selling</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href={LOG_IN_URL}>Log in</Link>
          </Button>
        </div>
      </section>

      <section className="space-y-3 rounded-2xl border bg-gradient-to-br from-brand-soft via-background to-background p-6 dark:from-rose-950/30">
        <h2 className="text-2xl font-semibold">Your work is never used to train AI</h2>
        <p className="text-muted-foreground">
          We will never sell, license or share your patterns, files, photos or listings for AI
          training, and we don&apos;t train AI on them ourselves. It&apos;s written into our{' '}
          <Link href="/terms#no-ai-training" className="underline underline-offset-4">
            Terms of Service
          </Link>
          . Your PDFs are stored privately and only go to buyers, and our site asks AI training
          crawlers to stay out.
        </p>
        <Link href="/ai-promise" className="inline-block text-sm font-medium underline underline-offset-4">
          Read our AI promise
        </Link>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">How it works</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {STEPS.map((step, i) => (
            <Card key={step.title}>
              <CardContent className="pt-6 space-y-2">
                <p className="text-sm font-medium text-muted-foreground">Step {i + 1}</p>
                <h3 className="font-semibold">{step.title}</h3>
                <p className="text-sm text-muted-foreground">{step.body}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section className="space-y-4">
        <h2 className="text-2xl font-semibold">Tools for your shop</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {TOOLS.map(t => (
            <div key={t.title} className="flex items-start gap-3 rounded-xl border p-4">
              <t.icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-brand-ink" aria-hidden="true" />
              <div>
                <h3 className="font-semibold">{t.title}</h3>
                <p className="text-sm text-muted-foreground">{t.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <FoundingDesignersSpotlight />

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">Fees</h2>
        <p className="text-muted-foreground">
          Listing is free, and there are never ad fees. Your first{' '}
          {COMPANY_INFO.fees.freeSalesCount}{' '}sales have no platform fee, so you only pay payment
          processing. After that it&apos;s a flat{' '}
          {COMPANY_INFO.fees.transactionFeePercent * 100}% platform fee plus processing. Free
          patterns don&apos;t need payout setup at all.{' '}
          <Link href="/fees" className="underline underline-offset-4">
            See the full fee breakdown
          </Link>
          .
        </p>
      </section>

      <section className="space-y-3">
        <h2 className="text-2xl font-semibold">What you can sell</h2>
        <p className="text-muted-foreground">
          Human-made digital patterns that you have the right to sell: your own designs, or public
          domain and openly licensed patterns with the original designer credited. AI-generated
          patterns and services, such as commissions or sewing for hire, aren&apos;t allowed. Read
          our{' '}
          <Link href="/terms" className="underline underline-offset-4">
            Terms of Service
          </Link>{' '}
          and{' '}
          <Link href="/marketplace/watermarking-info" className="underline underline-offset-4">
            how file delivery and watermarking work
          </Link>
          .
        </p>
        <p className="text-muted-foreground">
          How we keep it human-made: a person reviews listings that shoppers report, and photos whose
          file data says they were made with AI. Nothing is removed automatically. If your photos
          show a garment sewn from the pattern, tick &quot;Sewn sample&quot; when you list it and
          shoppers will see a badge.
        </p>
      </section>

      <section className="text-center">
        <Button asChild size="lg">
          <Link href={SIGN_UP_URL}>Create your free account</Link>
        </Button>
      </section>
    </div>
  );
}
