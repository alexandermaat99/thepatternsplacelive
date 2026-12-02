import { Resend } from 'resend';
import { createServiceRoleClient } from '@/lib/supabase/service-role';
import { COMPANY_INFO } from '@/lib/company-info';
import { REVIEW_RESPONSE_DAYS } from '@/lib/listing-reviews';

async function sellerEmail(sellerId: string): Promise<string | null> {
  const { data } = await createServiceRoleClient().auth.admin.getUserById(sellerId);
  return data?.user?.email ?? null;
}

async function send(to: string, subject: string, text: string) {
  if (!process.env.RESEND_API_KEY) return;
  const resend = new Resend(process.env.RESEND_API_KEY);
  const fromEmail = process.env.RESEND_FROM_EMAIL || 'noreply@thepatternsplace.com';
  const fromName = process.env.RESEND_FROM_NAME || COMPANY_INFO.name;
  const { error } = await resend.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to,
    replyTo: COMPANY_INFO.email.support,
    subject,
    text,
  });
  if (error) console.error('Listing review email failed:', error);
}

const listingUrl = (productId: string) => `${COMPANY_INFO.urls.website}/marketplace/product/${productId}`;

export async function emailReviewRequested(p: { sellerId: string; productId: string; title: string; message: string }) {
  const to = await sellerEmail(p.sellerId);
  if (!to) return;
  await send(
    to,
    `Action needed: your listing "${p.title}" is in review`,
    `Hi!\n\n${p.message}\n\nWhile it's in review, "${p.title}" is hidden from shoppers. Anyone who already bought it still has access, and your past sales aren't affected.\n\nUpload your photos here (sign in first if asked):\n${listingUrl(p.productId)}\n\nPlease respond within ${REVIEW_RESPONSE_DAYS} days. A person on our team will look at what you send, usually within 2 days.\n\nQuestions? Just reply to this email.\n\n${COMPANY_INFO.name}`
  );
}

export async function emailReviewApproved(p: { sellerId: string; productId: string; title: string; verified: boolean; note?: string | null }) {
  const to = await sellerEmail(p.sellerId);
  if (!to) return;
  await send(
    to,
    `Good news: "${p.title}" is back up`,
    `Hi!\n\nThanks for sending that over. "${p.title}" is visible to shoppers again.${p.verified ? ' It now has a "Verified sample" badge, so shoppers can see a person on our team checked a real sample.' : ''}${p.note ? `\n\n${p.note}` : ''}\n\nSorry again for the hassle, and thanks for being part of ${COMPANY_INFO.name}.\n\n${listingUrl(p.productId)}\n\n${COMPANY_INFO.name}`
  );
}

export async function emailReviewRemoved(p: { sellerId: string; title: string; note?: string | null }) {
  const to = await sellerEmail(p.sellerId);
  if (!to) return;
  await send(
    to,
    `Update on your listing "${p.title}"`,
    `Hi,\n\nAfter reviewing "${p.title}", we weren't able to confirm it meets our listing rules, so it will stay off the marketplace.${p.note ? `\n\n${p.note}` : ''}\n\nAnyone who already bought it keeps access. If you think we got this wrong, just reply to this email and we'll take another look.\n\n${COMPANY_INFO.name}`
  );
}
