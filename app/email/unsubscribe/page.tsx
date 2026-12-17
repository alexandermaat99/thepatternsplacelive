import { UnsubscribeConfirm } from '@/components/unsubscribe-confirm';
import { Navigation } from '@/components/navigation';

export const metadata = { title: 'Email preferences', robots: { index: false, follow: false } };

/**
 * Asks before unsubscribing (a button, not on page load), so email link
 * scanners that open every link don't unsubscribe people by accident.
 */
export default async function UnsubscribePage({ searchParams }: { searchParams: Promise<{ e?: string; t?: string }> }) {
  const { e = '', t = '' } = await searchParams;
  return (
    <>
      <Navigation showMarketplaceLinks={true} />
      <div className="container mx-auto max-w-md px-4 py-16">
        <UnsubscribeConfirm email={e} token={t} />
      </div>
    </>
  );
}
