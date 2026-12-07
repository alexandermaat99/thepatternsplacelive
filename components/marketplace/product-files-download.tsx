'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Download, File, Loader2 } from 'lucide-react';
import { useAuth } from '@/contexts/auth-context';
import { displayFileName } from '@/lib/purchase-files';

function purchaseDownloadUrl(productId: string, fileIndex: number) {
  return `/api/purchases/download?product=${productId}&file=${fileIndex}`;
}


/**
 * One download button. The server checks the purchase and watermarks PDFs,
 * which can take a few seconds, so show that something is happening.
 */
export function PurchaseFileButton({
  productId,
  fileIndex,
  filePath,
}: {
  productId: string;
  fileIndex: number;
  filePath: string;
}) {
  const [preparing, setPreparing] = useState(false);
  const fileName = displayFileName(filePath, fileIndex);
  return (
    <a
      href={purchaseDownloadUrl(productId, fileIndex)}
      onClick={() => {
        setPreparing(true);
        // The file arrives as a download, so the page never "finishes"
        // loading; clear the spinner after a while.
        window.setTimeout(() => setPreparing(false), 8000);
      }}
      className="flex items-center justify-between gap-3 rounded-lg border p-3 text-sm transition-colors hover:bg-muted/50"
    >
      <span className="flex min-w-0 items-center gap-2">
        <File className="h-4 w-4 flex-shrink-0 text-muted-foreground" />
        <span className="truncate font-medium">{fileName}</span>
      </span>
      <span className="flex flex-shrink-0 items-center gap-1.5 text-primary">
        {preparing ? (
          <>
            <Loader2 className="h-4 w-4 animate-spin" /> Preparing…
          </>
        ) : (
          <>
            <Download className="h-4 w-4" /> Download
          </>
        )}
      </span>
    </a>
  );
}

/** "Your files" on a pattern page, shown only to someone who bought it. */
export function ProductFilesDownload({
  productId,
  files = [],
}: {
  productId: string;
  files?: string[] | null;
}) {
  const { user } = useAuth();
  const [hasPurchased, setHasPurchased] = useState(false);

  useEffect(() => {
    if (!user || !files?.length) return;
    let cancelled = false;
    createClient()
      .from('orders')
      .select('id')
      .eq('product_id', productId)
      .eq('buyer_id', user.id)
      .eq('status', 'completed')
      .limit(1)
      .maybeSingle()
      .then(({ data, error }) => {
        if (!cancelled) setHasPurchased(!!data && !error);
      });
    return () => {
      cancelled = true;
    };
  }, [user, productId, files?.length]);

  if (!user || !hasPurchased || !files?.length) return null;

  return (
    <section
      id="your-files"
      className="scroll-mt-20 space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 dark:border-emerald-900 dark:bg-emerald-950/30"
    >
      <h2 className="text-sm font-semibold">You own this pattern</h2>
      <div className="space-y-2">
        {files.map((filePath, i) => (
          <PurchaseFileButton
            key={filePath}
            productId={productId}
            fileIndex={i}
            filePath={filePath}
          />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">
        Download again anytime from{' '}
        <Link href="/dashboard/purchases" className="underline hover:text-foreground">
          My Purchases
        </Link>
        .
      </p>
    </section>
  );
}
