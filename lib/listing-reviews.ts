/** Listing reviews: an admin asks a designer for proof that a listing is human-made. */

export type ListingReviewStatus = 'awaiting_seller' | 'submitted' | 'approved' | 'removed';

export type ListingReview = {
  id: string;
  product_id: string;
  status: ListingReviewStatus;
  reason: string;
  message: string;
  requested_at: string;
  respond_by: string;
  proof_images: string[];
  seller_note: string | null;
  submitted_at: string | null;
  resolved_at: string | null;
  resolution_note: string | null;
};

export const ACTIVE_REVIEW_STATUSES: ListingReviewStatus[] = ['awaiting_seller', 'submitted'];
export const REVIEW_RESPONSE_DAYS = 14;
export const MAX_PROOF_IMAGES = 8;

/** Reasons admins can pick when starting a review, with the note sent to the designer. */
export const REVIEW_TEMPLATES = [
  {
    reason: 'Looks AI-generated',
    message:
      "Your listing was flagged as possibly AI-generated. We know this sometimes catches real designers, and we're sorry for the hassle. To get it back up, please upload a photo or two of a sample you've made from this pattern, or work-in-progress photos (pattern pieces, muslins, drafts).",
  },
  {
    reason: 'Photo labeled AI-generated',
    message:
      "One of your listing photos has a label in its file data saying it was made or edited with AI. That can happen with some photo-editing apps, so this may be nothing! To get your listing back up, please upload a photo of a sample you've made from this pattern.",
  },
  {
    reason: 'Ownership question',
    message:
      "We received a question about whether this pattern is yours to sell. To get it back up, please upload something that shows it's your design, like drafting files, work-in-progress photos, or a sample you've made.",
  },
] as const;
