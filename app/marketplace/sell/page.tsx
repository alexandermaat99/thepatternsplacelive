import {
  getCurrentUserWithProfileServer,
  getStripeAccountStatusServer,
} from '@/lib/auth-helpers-server';
import { SellForm } from '@/components/marketplace/sell-form';
import { SellLanding } from '@/components/marketplace/sell-landing';
import { Metadata } from 'next';
import { COMPANY_INFO } from '@/lib/company-info';

export const metadata: Metadata = {
  title: 'Sell Sewing Patterns, Never Used to Train AI',
  description:
    "Sell your sewing, knitting and crochet patterns where they're never sold or used to train AI. Human-made only, free to list, no platform fees on your first 5 sales.",
  alternates: {
    canonical: `${COMPANY_INFO.urls.website}/marketplace/sell`,
  },
  openGraph: {
    title: `Sell Sewing Patterns, Never Used to Train AI | ${COMPANY_INFO.name}`,
    description:
      "Sell your sewing, knitting and crochet patterns where they're never sold or used to train AI. Human-made only and free to list.",
    url: `${COMPANY_INFO.urls.website}/marketplace/sell`,
    type: 'website',
    images: ['/opengraph-image.png?v=2'],
  },
  robots: {
    // Logged-out visitors (and search engines) see the sell landing page;
    // logged-in users get the listing form.
    index: true,
    follow: true,
  },
};

export default async function SellPage() {
  const authData = await getCurrentUserWithProfileServer();

  // Logged-out visitors (and search engines) get the "sell with us" landing page.
  if (!authData || !authData.user) {
    return <SellLanding />;
  }

  const { user, profile } = authData;

  // Fetch Stripe status in parallel (non-blocking, with timeout)
  const stripeStatusPromise = getStripeAccountStatusServer(profile?.stripe_account_id || null);

  // Use Promise.race to add a timeout so Stripe check doesn't block the page
  const stripeStatusTimeout = new Promise(
    resolve =>
      setTimeout(
        () =>
          resolve({
            isConnected: !!profile?.stripe_account_id,
            isOnboarded: false,
            accountId: profile?.stripe_account_id || null,
            status: 'unknown' as const,
          }),
        2000
      ) // 2 second timeout
  );

  const stripeStatus = (await Promise.race([stripeStatusPromise, stripeStatusTimeout])) as any;

  const canSell = stripeStatus.isOnboarded;

  return <SellForm user={user} profile={profile} stripeStatus={stripeStatus} canSell={canSell} />;
}
