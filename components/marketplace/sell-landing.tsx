import Link from 'next/link';
import {
  ArrowRight,
  BadgeDollarSign,
  ChevronDown,
  Download,
  EyeOff,
  FileText,
  ShieldCheck,
  Sparkles,
  Tag,
  Upload,
  UserPlus,
  Wallet,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { ProductCard } from '@/components/marketplace/product-card';
import { createPublicClient } from '@/lib/supabase/public';
import { COMPANY_INFO, calculateEtsyFees } from '@/lib/company-info';

const SIGN_UP_URL = '/auth/sign-up?redirect=/marketplace/sell';
const LOG_IN_URL = '/auth/login?redirect=/marketplace/sell';

const keep = (cents: number, waived: boolean) => ((cents - calculateEtsyFees(cents, waived).totalFee) / 100).toFixed(2);

const BENEFITS = [
  { icon: ShieldCheck, title: 'Never used to train AI', body: 'Promised in our Terms. Always.' },
  { icon: Sparkles, title: 'Human-made only', body: 'Your work sits next to real designers.' },
  { icon: BadgeDollarSign, title: 'Free to list', body: 'No listing fees, ever.' },
];

const STEPS = [
  { icon: UserPlus, title: 'Create your shop', body: 'Free, in a minute' },
  { icon: Upload, title: 'Upload your files', body: 'PDFs or embroidery zips' },
  { icon: Wallet, title: 'Get paid', body: 'Straight to your bank' },
];

const TOOLS = [
  { icon: Tag, title: 'Discount codes' },
  { icon: FileText, title: 'Drafts' },
  { icon: EyeOff, title: 'Hide anytime' },
  { icon: Download, title: 'Buyer re-downloads' },
];

const FAQ = [
  {
    q: 'What can I sell?',
    a: 'Human-made sewing, knitting and crochet patterns and machine embroidery designs that you have the right to sell: your own designs, or public domain and openly licensed patterns with the designer credited. AI-generated designs and services (commissions, sewing for hire) aren’t allowed.',
  },
  {
    q: 'How do buyers get my files?',
    a: 'Right away, by email and in their account. PDFs are watermarked with the buyer’s email to discourage sharing. Embroidery designs and other .zip files are safety-checked when you upload them and sent as a download link.',
    link: { href: '/marketplace/watermarking-info', label: 'How watermarking works' },
  },
  {
    q: 'How do I get paid?',
    a: 'Set up payouts once through Stripe and each sale goes to your bank account. Free patterns don’t need payout setup.',
  },
  {
    q: 'How do you keep it human-made?',
    a: 'A person reviews listings shoppers report and photos whose file data says they were made with AI. Nothing is removed automatically.',
    link: { href: '/ai-promise', label: 'Read our AI promise' },
  },
];

/** Public "sell with us" page shown at /marketplace/sell to logged-out visitors. */
export async function SellLanding() {
  const { data: products } = await createPublicClient()
    .from('products')
    .select(
      'id, title, description, price, currency, image_url, images, category, difficulty, is_free, sewn_sample, sample_verified, created_at, profiles:user_id (full_name, username, avatar_url, founding_designer)'
    )
    .eq('is_active', true)
    .order('created_at', { ascending: false })
    .limit(2);

  const tenDollars = 1000;
  const keepEarly = keep(tenDollars, true);
  const keepAfter = keep(tenDollars, false);

  return (
    <div>
      {/* Hero */}
      <section className="border-b bg-gradient-to-b from-brand-soft/60 via-background to-background">
        <div className="container mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-2 lg:py-20">
          <div className="space-y-6">
            <Pill variant="soft" size="md">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" /> Never sold or used to train AI
            </Pill>
            <h1 className="text-4xl font-bold leading-tight tracking-tight sm:text-5xl">
              Sell your patterns.{' '}
              <span className="bg-gradient-to-r from-rose-400 via-rose-300 to-rose-500 bg-clip-text text-transparent">
                Keep them yours.
              </span>
            </h1>
            <p className="max-w-md text-lg text-muted-foreground">
              A marketplace just for indie sewing, knitting, crochet and embroidery designers.
            </p>
            <div className="flex flex-col gap-3 sm:flex-row">
              <Button asChild size="lg">
                <Link href={SIGN_UP_URL}>
                  Start selling <ArrowRight className="ml-1 h-4 w-4" />
                </Link>
              </Button>
              <Button asChild size="lg" variant="outline">
                <Link href={LOG_IN_URL}>Log in</Link>
              </Button>
            </div>
          </div>

          {/* Real listings from the site, with a sale notification */}
          {products && products.length > 0 && (
            <div className="relative mx-auto w-full max-w-md sm:pb-10">
              <div className="grid grid-cols-2 gap-4">
                {products.map((product, i) => (
                  <ProductCard key={product.id} product={product as never} priority={i === 0} hideFavorite />
                ))}
              </div>
              <div className="mx-auto mt-4 flex w-max items-center gap-3 rounded-xl border bg-background px-4 py-3 shadow-lg sm:absolute sm:-bottom-14 sm:left-1/2 sm:mt-0 sm:-translate-x-1/2">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
                  <Wallet className="h-4 w-4" aria-hidden="true" />
                </span>
                <span className="text-sm">
                  <span className="block font-semibold">New sale!</span>
                  <span className="text-muted-foreground">You earned ${keepEarly}</span>
                </span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Why here */}
      <section className="container mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-4 sm:grid-cols-3">
          {BENEFITS.map(b => (
            <div key={b.title} className="flex items-start gap-4 rounded-xl border p-5 sm:block sm:p-6">
              <span className="flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand-ink sm:mb-4">
                <b.icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <div>
                <h2 className="text-lg font-semibold">{b.title}</h2>
                <p className="mt-1 text-sm text-muted-foreground">{b.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="border-y bg-muted/30">
        <div className="container mx-auto max-w-6xl px-4 py-14">
          <h2 className="mb-8 text-center text-2xl font-bold sm:text-3xl">Up and running in minutes</h2>
          <ol className="grid gap-6 sm:grid-cols-3">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex flex-col items-center text-center">
                <span className="relative mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-background shadow-sm ring-1 ring-border">
                  <s.icon className="h-6 w-6 text-brand-ink" aria-hidden="true" />
                  <span className="absolute -right-1 -top-1 flex h-6 w-6 items-center justify-center rounded-full bg-foreground text-xs font-semibold text-background">
                    {i + 1}
                  </span>
                </span>
                <span className="font-semibold">{s.title}</span>
                <span className="text-sm text-muted-foreground">{s.body}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Fees, as numbers */}
      <section className="container mx-auto max-w-6xl px-4 py-14">
        <div className="grid items-center gap-8 lg:grid-cols-2">
          <div>
            <h2 className="text-2xl font-bold sm:text-3xl">Simple, fair fees</h2>
            <p className="mt-2 text-muted-foreground">On a $10 pattern, you keep:</p>
            <Link href="/fees" className="mt-3 inline-block text-sm font-medium underline underline-offset-4">
              See the full breakdown
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-xl border bg-brand-soft/60 p-6">
              <p className="text-4xl font-bold">${keepEarly}</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Your first {COMPANY_INFO.fees.freeSalesCount} sales
              </p>
            </div>
            <div className="rounded-xl border p-6">
              <p className="text-4xl font-bold">${keepAfter}</p>
              <p className="mt-1 text-sm text-muted-foreground">Every sale after that</p>
            </div>
          </div>
        </div>
      </section>

      {/* Tools */}
      <section className="border-t">
        <div className="container mx-auto max-w-6xl px-4 py-14">
          <h2 className="mb-6 text-center text-2xl font-bold sm:text-3xl">Tools to run your shop</h2>
          <div className="mx-auto flex max-w-3xl flex-wrap justify-center gap-3">
            {TOOLS.map(t => (
              <span key={t.title} className="inline-flex items-center gap-2 rounded-full border px-4 py-2 text-sm font-medium">
                <t.icon className="h-4 w-4 text-brand-ink" aria-hidden="true" />
                {t.title}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* FAQ: details tucked away */}
      <section className="container mx-auto max-w-3xl px-4 py-14">
        <h2 className="mb-6 text-center text-2xl font-bold sm:text-3xl">Questions</h2>
        <div className="divide-y rounded-xl border">
          {FAQ.map(item => (
            <details key={item.q} className="group px-5 py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-medium">
                {item.q}
                <ChevronDown className="h-4 w-4 flex-shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden="true" />
              </summary>
              <p className="mt-2 text-sm text-muted-foreground">
                {item.a}{' '}
                {item.link && (
                  <Link href={item.link.href} className="underline underline-offset-4">
                    {item.link.label}
                  </Link>
                )}
              </p>
            </details>
          ))}
        </div>
      </section>

      {/* Final call to action */}
      <section className="border-t bg-brand-soft/60">
        <div className="container mx-auto flex max-w-6xl flex-col items-center gap-4 px-4 py-14 text-center">
          <h2 className="text-2xl font-bold sm:text-3xl">Ready to open your shop?</h2>
          <Button asChild size="lg">
            <Link href={SIGN_UP_URL}>
              Create your free account <ArrowRight className="ml-1 h-4 w-4" />
            </Link>
          </Button>
        </div>
      </section>
    </div>
  );
}
