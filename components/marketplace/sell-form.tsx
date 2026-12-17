'use client';

import { useState, useEffect, useRef } from 'react';
import { EmbroideryDetailsInput } from '@/components/marketplace/embroidery-details-input';
import {
  emptyEmbroideryDetails,
  normalizeEmbroideryDetails,
  sortFormats,
  type EmbroideryDetails,
} from '@/lib/embroidery';
import { LISTING_COPY } from '@/lib/listing-copy';
import { useRouter } from 'next/navigation';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { createClient } from '@/lib/supabase/client';
import { StripeConnectButton } from '@/components/marketplace/stripe-connect-button';
import { MultiImageUpload } from '@/components/marketplace/multi-image-upload';
import { DigitalFileUpload } from '@/components/marketplace/digital-file-upload';
import { FabricRequirementsInput } from '@/components/marketplace/fabric-requirements-input';
import { ListingPreview } from '@/components/marketplace/listing-preview';
import { SewnSampleInput } from '@/components/marketplace/sewn-sample';
import { sendAiImageFlags, type AiImageFlag } from '@/lib/listing-flags';
import { normalizeFabricRequirements, type FabricRequirements } from '@/lib/fabric-requirements';
import {
  CraftPicker,
  YarnRequirementsInput,
} from '@/components/marketplace/yarn-requirements-input';
import {
  normalizeYarnRequirements,
  usesFabric,
  usesYarn,
  type Craft,
  type YarnRequirements,
} from '@/lib/yarn-requirements';
import { CategoryInput, linkCategoriesToProduct } from '@/components/marketplace/category-input';
import { ArrowLeft, Info, Award } from 'lucide-react';
import Link from 'next/link';
import type { UserProfile, StripeAccountStatus } from '@/lib/auth-helpers';
import { DIFFICULTY_LEVELS } from '@/lib/constants';
import { COMPANY_INFO, calculateEtsyFees, sellerHasFeeWaiver } from '@/lib/company-info';
import { FeesInfoModal } from '@/components/marketplace/fees-info-modal';
import { PATTERN_POINTS } from '@/lib/pattern-points';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/contexts/toast-context';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

interface SellFormProps {
  user: any;
  profile: UserProfile | null;
  stripeStatus: StripeAccountStatus;
  canSell: boolean;
}

interface FieldErrors {
  title?: string;
  description?: string;
  price?: string;
  difficulty?: string;
  images?: string;
  files?: string;
}

export function SellForm({ user, profile, stripeStatus, canSell }: SellFormProps) {
  const router = useRouter();
  const { showToast } = useToast();
  const [isLoading, setIsLoading] = useState(false);
  const [showFeesModal, setShowFeesModal] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const shouldScrollRef = useRef<string | null>(null);
  // When user hasn't connected Stripe, default to free pattern so they can list without Stripe
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    details: '',
    price: '',
    category: '',
    difficulty: '' as string,
    images: [] as string[],
    files: [] as string[],
    is_free: !canSell,
  });
  const [fabricRequirements, setFabricRequirements] = useState<FabricRequirements | null>(null);
  const [craft, setCraft] = useState<Craft>('sewing');
  const [yarnRequirements, setYarnRequirements] = useState<YarnRequirements | null>(null);
  const [sewnSample, setSewnSample] = useState(false);
  const [aiImageFlags, setAiImageFlags] = useState<AiImageFlag[]>([]);
  const [embroideryDetails, setEmbroideryDetails] = useState<EmbroideryDetails>(emptyEmbroideryDetails);
  const [detectedFormats, setDetectedFormats] = useState<string[]>([]);
  const [filesBusy, setFilesBusy] = useState(false);

  // ---- Leaving before publishing: offer to save a draft ----
  const isDirty = !!(
    formData.title.trim() ||
    formData.description.trim() ||
    formData.details.trim() ||
    formData.price.trim() ||
    formData.category.trim() ||
    formData.difficulty ||
    formData.images.length ||
    formData.files.length ||
    sewnSample ||
    fabricRequirements ||
    yarnRequirements
  );
  const isDirtyRef = useRef(isDirty);
  isDirtyRef.current = isDirty;
  /** Set once the listing is saved/published or the designer chose to discard. */
  const leavingRef = useRef(false);
  /** An extra history entry, so the browser's back button lands here first. */
  const guardArmedRef = useRef(false);
  const [showLeaveDialog, setShowLeaveDialog] = useState(false);
  const saveDraftButtonRef = useRef<HTMLButtonElement>(null);

  const armGuard = () => {
    if (guardArmedRef.current) return;
    window.history.pushState(window.history.state, '', window.location.href);
    guardArmedRef.current = true;
  };

  useEffect(() => {
    if (isDirty) armGuard();
  }, [isDirty]);

  useEffect(() => {
    const onPopState = () => {
      if (!guardArmedRef.current || leavingRef.current) return;
      // Browser back used up the extra entry: ask before really leaving.
      guardArmedRef.current = false;
      if (isDirtyRef.current) setShowLeaveDialog(true);
    };
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      // Reload / close tab: the browser shows its own "leave site?" prompt.
      if (isDirtyRef.current && !leavingRef.current) e.preventDefault();
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('beforeunload', onBeforeUnload);
    };
  }, []);

  /** After saving, replace this page in history so Back doesn't reopen an empty form. */
  const leaveTo = (href: string) => router.replace(href);

  const goBack = () => {
    if (isDirty) setShowLeaveDialog(true);
    else router.back();
  };

  const keepEditing = () => {
    setShowLeaveDialog(false);
    armGuard();
  };

  const discardAndLeave = () => {
    leavingRef.current = true;
    setShowLeaveDialog(false);
    const here = window.location.href;
    // Skip our extra entry too if it's still there.
    window.history.go(guardArmedRef.current ? -2 : -1);
    // Opened directly (nothing to go back to): go to My Products instead.
    window.setTimeout(() => {
      if (window.location.href === here) router.push('/dashboard/my-products');
    }, 400);
  };

  const saveDraftAndLeave = () => {
    setShowLeaveDialog(false);
    if (!formData.title.trim()) armGuard(); // staying to add a title
    void submitListing(true);
  };

  // Scroll to error field when fieldErrors change
  useEffect(() => {
    if (shouldScrollRef.current) {
      const fieldId = shouldScrollRef.current;
      shouldScrollRef.current = null;

      // Wait for DOM to update
      setTimeout(() => {
        const element = document.getElementById(fieldId);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 100);
    }
  }, [fieldErrors]);

  const validateForm = (): boolean => {
    const errors: FieldErrors = {};

    // Validate title
    if (!formData.title || formData.title.trim() === '') {
      errors.title = 'Product title is required';
    }

    // Validate description
    if (!formData.description || formData.description.trim() === '') {
      errors.description = 'Description is required';
    } else if (formData.description.trim().length < 10) {
      errors.description = 'Description must be at least 10 characters';
    }

    // Validate price (if not free)
    if (!formData.is_free) {
      if (!formData.price || formData.price.trim() === '') {
        errors.price = 'Please enter a price';
      } else {
        const price = parseFloat(formData.price);
        if (isNaN(price)) {
          errors.price = 'Please enter a valid price';
        } else if (price < 0) {
          errors.price = 'Price cannot be negative';
        } else if (price === 0) {
          errors.price =
            'Price cannot be $0.00. If you want to list a free pattern, please toggle the "Free Pattern" switch above.';
        } else if (price < 1.0) {
          errors.price = 'Price must be at least $1.00 for paid patterns';
        }
      }
    }

    // Validate difficulty
    if (!formData.difficulty || formData.difficulty.trim() === '') {
      errors.difficulty = 'Please select a difficulty level';
    }

    // Validate images
    if (!formData.images || formData.images.length === 0) {
      errors.images = 'Please upload at least one image';
    }

    // Validate files
    if (!formData.files || formData.files.length === 0) {
      errors.files = 'Please upload at least one file';
    }

    // Set errors immediately
    if (Object.keys(errors).length > 0) {
      const firstErrorField = Object.keys(errors)[0];
      shouldScrollRef.current = firstErrorField;
      setFieldErrors(errors);
      console.log('Validation errors set:', errors);
      return false;
    }

    // Clear errors if validation passes
    setFieldErrors({});
    return true;
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void submitListing(false);
  };

  /**
   * Publish (asDraft = false): everything required, goes live.
   * Save as draft: only a title needed; private until published from My Products.
   */
  const submitListing = async (asDraft: boolean) => {
    setError(null);
    // Don't clear fieldErrors here - let validateForm set them

    try {
      if (!user) {
        throw new Error('You must be logged in to list a product');
      }

      if (asDraft && !formData.title.trim()) {
        shouldScrollRef.current = 'title';
        setFieldErrors({ title: 'Give your draft a title so you can find it later' });
        return;
      }

      // Validate all fields
      if (!asDraft && !validateForm()) {
        setIsLoading(false);
        showToast('Please fix the errors in the form', 'error');
        return;
      }

      if (filesBusy) {
        showToast('Wait for your files to finish uploading and checking.', 'error');
        return;
      }

      setIsLoading(true);

      // Validate price (additional check for consistency)
      if (!asDraft && !formData.is_free) {
        const price = parseFloat(formData.price);
        if (!formData.price || formData.price.trim() === '') {
          setFieldErrors({ price: 'Please enter a price' });
          setIsLoading(false);
          return;
        }
        if (isNaN(price)) {
          setFieldErrors({ price: 'Please enter a valid price' });
          setIsLoading(false);
          return;
        }
        if (price < 0) {
          setFieldErrors({ price: 'Price cannot be negative' });
          setIsLoading(false);
          return;
        }
        if (price === 0) {
          setFieldErrors({
            price:
              'Price cannot be $0.00. If you want to list a free pattern, please toggle the "Free Pattern" switch above.',
          });
          setIsLoading(false);
          return;
        }
        if (price < 1.0) {
          setFieldErrors({ price: 'Price must be at least $1.00 for paid patterns' });
          setIsLoading(false);
          return;
        }
      }

      const parsedPrice = parseFloat(formData.price);
      const price = formData.is_free
        ? 0
        : asDraft
          ? Number.isFinite(parsedPrice) && parsedPrice >= 0
            ? parsedPrice
            : 0
          : parsedPrice;

      const isFree = formData.is_free;

      // Additional validation (should already be caught by validateForm, but double-check)
      if (!asDraft && (!formData.files || formData.files.length === 0)) {
        setFieldErrors({ files: 'Please upload at least one file for your product' });
        setIsLoading(false);
        return;
      }

      const supabase = createClient();
      const fabric = usesFabric(craft) ? normalizeFabricRequirements(fabricRequirements) : null;
      const yarn = usesYarn(craft) ? normalizeYarnRequirements(yarnRequirements) : null;
      const embroidery = craft === 'embroidery' ? normalizeEmbroideryDetails(embroideryDetails) : null;
      // Only sent when used, so listing still works before
      // sql/add-craft-and-yarn-requirements.sql has been run.
      const craftFields = {
        ...(craft !== 'sewing' && { craft }),
        ...(yarn && { yarn_requirements: yarn }),
        ...(embroidery && { embroidery_details: embroidery }),
      };
      const listing = {
          title: formData.title.trim(),
          description: formData.description,
          details: formData.details || null,
          price: price,
          currency: 'USD',
          category: formData.category, // Keep for backward compatibility
          difficulty: formData.difficulty || null,
          images: formData.images.length > 0 ? formData.images : [],
          image_url: formData.images[0] || null,
          files: formData.files.length > 0 ? formData.files : [],
          user_id: user.id,
          is_active: !asDraft,
          is_free: isFree,
          ...(fabric && { fabric_requirements: fabric }),
          ...(sewnSample && { sewn_sample: true }),
      };
      let { data: product, error } = await supabase
        .from('products')
        .insert({ ...listing, ...craftFields })
        .select()
        .single();
      if (error?.code === 'PGRST204' && Object.keys(craftFields).length > 0 && craft !== 'embroidery') {
        // The craft/yarn columns don't exist yet: list it without them.
        console.warn('Craft/yarn columns missing; run sql/add-craft-and-yarn-requirements.sql');
        ({ data: product, error } = await supabase
          .from('products')
          .insert(listing)
          .select()
          .single());
      }

      if (error) throw error;

      if (product) sendAiImageFlags(product.id, aiImageFlags, formData.images);

      // Link categories to the product (comma-separated input)
      // Also automatically add "free" category if product is free
      if (product) {
        try {
          let categoriesToLink = formData.category || '';

          // If product is free, add "free" category if not already present
          if (isFree) {
            const categoryList = categoriesToLink
              .split(',')
              .map(c => c.trim().toLowerCase())
              .filter(c => c.length > 0);

            if (!categoryList.includes('free')) {
              categoriesToLink = categoriesToLink ? `${categoriesToLink}, free` : 'free';
            }
          }

          if (categoriesToLink) {
            await linkCategoriesToProduct(product.id, categoriesToLink);
            console.log('Categories linked successfully');
          }
        } catch (categoryError) {
          console.error('Error linking categories:', categoryError);
          const errorMessage =
            categoryError instanceof Error ? categoryError.message : 'Unknown error';
          alert(
            `Product created successfully, but there was an issue linking categories: ${errorMessage}. You can edit the product to add categories later.`
          );
          // Don't fail the whole operation if category linking fails
        }
      }

      leavingRef.current = true;
      if (asDraft) {
        showToast('Draft saved. Only you can see it. Publish it from My Products when it’s ready.', 'success');
        leaveTo('/dashboard/my-products');
        return;
      }

      // Award pattern points for listing (non-blocking) - call API route instead
      if (product && user) {
        try {
          // Call API route to award points server-side
          fetch('/api/pattern-points/award', {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ action: 'list', productId: product.id }),
          }).catch(error => {
            console.error('Error awarding pattern points for listing:', error);
            // Don't fail the operation if points fail
          });
        } catch (error) {
          console.error('Error awarding pattern points for listing:', error);
          // Don't fail the operation if points fail
        }
      }

      leaveTo('/marketplace');
    } catch (error) {
      console.error('Error creating product:', error);
      const errorMessage =
        error instanceof Error
          ? error.message
          : error && typeof error === 'object' && 'message' in error
            ? String(error.message)
            : 'Failed to create product. Please try again.';
      setError(errorMessage);
      showToast(errorMessage, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      <FeesInfoModal isOpen={showFeesModal} onClose={() => setShowFeesModal(false)} />
      <Dialog open={showLeaveDialog} onOpenChange={open => (open ? setShowLeaveDialog(true) : keepEditing())}>
        <DialogContent
          className="sm:max-w-md"
          // Focus the safe choice, so pressing Enter never throws work away.
          onOpenAutoFocus={e => {
            e.preventDefault();
            saveDraftButtonRef.current?.focus();
          }}
        >
          <DialogHeader>
            <DialogTitle>Save this listing as a draft?</DialogTitle>
            <DialogDescription>
              {formData.title.trim()
                ? 'Only you can see drafts. Finish and publish it from My Products anytime.'
                : 'Add a title first so you can find your draft later. Only you can see drafts.'}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="flex-col gap-2 sm:flex-row sm:gap-0 sm:space-x-2">
            <Button variant="ghost" onClick={discardAndLeave}>
              Discard
            </Button>
            <Button variant="outline" onClick={keepEditing}>
              Keep editing
            </Button>
            <Button ref={saveDraftButtonRef} onClick={saveDraftAndLeave} disabled={isLoading}>
              {formData.title.trim() ? 'Save draft' : 'Add a title'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <div className="container mx-auto px-4 py-8 max-w-6xl">
        <div className="mb-6">
          <Button variant="ghost" onClick={goBack} className="flex items-center gap-2">
            <ArrowLeft className="h-4 w-4" />
            Back
          </Button>
        </div>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle className="text-2xl">List Your Product</CardTitle>
              <Badge className="bg-brand-soft text-brand-deep border border-brand-line hover:bg-brand-soft">
                <Award className="h-3 w-3 mr-1" />
                Earn {PATTERN_POINTS.LIST_PRODUCT} Pattern Points
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mt-2">
              List your product to earn {PATTERN_POINTS.LIST_PRODUCT} pattern points! You'll also
              earn {PATTERN_POINTS.SELL_PRODUCT} points each time someone purchases your product.
            </p>
          </CardHeader>
          <CardContent>
            {error && (
              <div className="mb-4 p-3 bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 rounded-md">
                <p className="text-sm text-red-600 dark:text-red-400">{error}</p>
              </div>
            )}
            {!canSell && !formData.is_free ? (
              <div className="space-y-4">
                <p className="text-sm text-muted-foreground">
                  {!stripeStatus.isConnected
                    ? 'Set up payouts to sell paid patterns. It takes about 5 minutes. Free patterns can be listed right away.'
                    : 'Finish setting up payouts to sell paid patterns. Free patterns can be listed right away.'}
                </p>
                <StripeConnectButton label={stripeStatus.isConnected ? 'Finish payout setup' : 'Set up payouts'} />
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-6" noValidate>
                {!canSell && formData.is_free && (
                  <div className="rounded-lg border border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950/30 p-3 text-sm text-green-800 dark:text-green-200">
                    <strong>List a free pattern</strong> — no Stripe account needed. Buyers can download without payment. To list paid patterns later, set up payouts from your dashboard.
                  </div>
                )}
                <div>
                  <Label htmlFor="title">Product Title</Label>
                  <div
                    className={
                      fieldErrors.title
                        ? 'rounded-md border-2 border-red-500 focus-within:ring-2 focus-within:ring-red-500 focus-within:ring-offset-0'
                        : ''
                    }
                  >
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={e => {
                        setFormData({ ...formData, title: e.target.value });
                        if (fieldErrors.title) {
                          setFieldErrors({ ...fieldErrors, title: undefined });
                        }
                      }}
                      required
                      placeholder="Enter product title"
                      className={
                        fieldErrors.title
                          ? 'border-0 focus-visible:ring-0 focus-visible:ring-offset-0'
                          : ''
                      }
                    />
                  </div>
                  {fieldErrors.title && (
                    <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                      {fieldErrors.title}
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="description">
                    {LISTING_COPY.description.label}
                    <span className="text-muted-foreground text-sm font-normal ml-2">
                      ({formData.description.length}/500 characters)
                    </span>
                  </Label>
                  <p className="-mt-0.5 mb-2 text-xs text-muted-foreground">{LISTING_COPY.description.help}</p>
                  <div
                    className={
                      fieldErrors.description
                        ? 'rounded-md border-2 border-red-500 focus-within:ring-2 focus-within:ring-red-500 focus-within:ring-offset-0'
                        : ''
                    }
                  >
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                        const value = e.target.value;
                        if (value.length <= 500) {
                          setFormData({ ...formData, description: value });
                          if (fieldErrors.description) {
                            setFieldErrors({ ...fieldErrors, description: undefined });
                          }
                        }
                      }}
                      required
                      placeholder={LISTING_COPY.description.placeholder}
                      rows={4}
                      maxLength={500}
                      className={
                        fieldErrors.description
                          ? 'border-0 focus-visible:ring-0 focus-visible:ring-offset-0'
                          : ''
                      }
                    />
                  </div>
                  {fieldErrors.description && (
                    <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                      {fieldErrors.description}
                    </p>
                  )}
                  {!fieldErrors.description && formData.description.length > 450 && (
                    <p className="text-sm text-orange-600 mt-1">
                      Warning: Description is getting long ({formData.description.length}{' '}
                      characters).
                    </p>
                  )}
                </div>

                <div>
                  <Label htmlFor="details">
                    {LISTING_COPY.details.label}
                    <span className="text-muted-foreground text-sm font-normal ml-2">
                      ({formData.details.length}/10000 characters)
                    </span>
                  </Label>
                  <p className="-mt-0.5 mb-2 text-xs text-muted-foreground">{LISTING_COPY.details.help}</p>
                  <Textarea
                    id="details"
                    value={formData.details}
                    onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) => {
                      const value = e.target.value;
                      if (value.length <= 10000) {
                        setFormData({ ...formData, details: value });
                      }
                    }}
                    placeholder={craft === 'embroidery' ? LISTING_COPY.details.embroideryPlaceholder : LISTING_COPY.details.placeholder}
                    rows={4}
                    maxLength={10000}
                  />
                  {formData.details.length > 9000 && (
                    <p className="text-sm text-orange-600 mt-1">
                      Warning: Details is getting long ({formData.details.length} characters).
                    </p>
                  )}
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label htmlFor="price">Price (USD)</Label>
                    <div className="flex items-center space-x-2">
                      <Label
                        htmlFor="free-toggle"
                        className="text-sm text-muted-foreground cursor-pointer"
                      >
                        Free Pattern
                      </Label>
                      <Switch
                        id="free-toggle"
                        checked={formData.is_free}
                        disabled={!canSell}
                        onCheckedChange={checked => {
                          // Users without Stripe can only list free patterns
                          if (!canSell && !checked) return;
                          // When switching from free to paid, ensure price is at least 1.00
                          // When switching from paid to free, set price to 0
                          const newPrice = checked
                            ? '0'
                            : formData.price && parseFloat(formData.price) >= 1.0
                              ? formData.price
                              : '1.00';
                          setFormData({
                            ...formData,
                            is_free: checked,
                            price: newPrice,
                          });
                        }}
                      />
                    </div>
                  </div>
                  <div
                    className={
                      fieldErrors.price && !formData.is_free
                        ? 'rounded-md border-2 border-red-500 focus-within:ring-2 focus-within:ring-red-500 focus-within:ring-offset-0'
                        : ''
                    }
                  >
                    <Input
                      id="price"
                      type={formData.is_free ? 'text' : 'number'}
                      step="0.01"
                      min={formData.is_free ? undefined : '1.00'}
                      value={formData.is_free ? 'Free' : formData.price}
                      onChange={e => {
                        if (!formData.is_free) {
                          setFormData({ ...formData, price: e.target.value });
                          if (fieldErrors.price) {
                            setFieldErrors({ ...fieldErrors, price: undefined });
                          }
                        }
                      }}
                      required={!formData.is_free}
                      disabled={formData.is_free}
                      placeholder={formData.is_free ? 'Free' : '1.00'}
                      readOnly={formData.is_free}
                      className={
                        fieldErrors.price && !formData.is_free
                          ? 'border-0 focus-visible:ring-0 focus-visible:ring-offset-0'
                          : ''
                      }
                    />
                  </div>
                  {fieldErrors.price && (
                    <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                      {fieldErrors.price}
                    </p>
                  )}
                  {formData.is_free ? (
                    <div className="mt-2 text-xs text-muted-foreground">
                      <p className="text-green-600 font-medium">
                        This is a free pattern. Buyers will be able to download it without payment.
                        The "free" category will be added automatically.
                      </p>
                    </div>
                  ) : (
                    formData.price &&
                    !isNaN(parseFloat(formData.price)) &&
                    parseFloat(formData.price) >= 1.0 && (
                      <div className="mt-2 text-xs text-muted-foreground space-y-1">
                        <div className="flex justify-between">
                          <span>Customer pays:</span>
                          <span className="font-medium">
                            ${parseFloat(formData.price).toFixed(2)}
                          </span>
                        </div>
                        <div className="flex justify-between items-center">
                          <span className="flex items-center gap-1">
                            {(() => {
                              const waivePlatformFees = sellerHasFeeWaiver(profile);
                              return waivePlatformFees 
                                ? 'Payment Processing Fee (platform fee waived)'
                                : 'Fees (processing + platform fees)';
                            })()}
                            <button
                              type="button"
                              onClick={() => setShowFeesModal(true)}
                              className="text-muted-foreground hover:text-primary"
                            >
                              <Info className="h-3 w-3" />
                            </button>
                          </span>
                          <span className="font-medium text-orange-600">
                            -$
                            {formData.price && !isNaN(parseFloat(formData.price))
                              ? (() => {
                                  const waivePlatformFees = sellerHasFeeWaiver(profile);
                                  return (
                                    calculateEtsyFees(
                                      Math.round(parseFloat(formData.price) * 100),
                                      waivePlatformFees
                                    ).totalFee / 100
                                  ).toFixed(2);
                                })()
                              : '0.00'}
                          </span>
                        </div>
                        <div className="flex justify-between pt-1 border-t">
                          <span className="font-medium">You receive:</span>
                          <span className="font-bold text-green-600">
                            $
                            {formData.price && !isNaN(parseFloat(formData.price))
                              ? (() => {
                                  const waivePlatformFees = sellerHasFeeWaiver(profile);
                                  return (
                                    parseFloat(formData.price) -
                                    calculateEtsyFees(
                                      Math.round(parseFloat(formData.price) * 100),
                                      waivePlatformFees
                                    ).totalFee /
                                      100
                                  ).toFixed(2);
                                })()
                              : '0.00'}
                          </span>
                        </div>
                      </div>
                    )
                  )}
                </div>

                <CategoryInput
                  suggestFrom={{ title: formData.title, description: formData.description, details: formData.details, craft }}
                  value={formData.category}
                  onChange={value => setFormData({ ...formData, category: value })}
                />

                <div>
                  <div className="flex items-center gap-2">
                    <Label htmlFor="difficulty">Difficulty Level</Label>
                    <Link
                      href="/marketplace/difficulty-levels"
                      target="_blank"
                      className="text-muted-foreground hover:text-foreground transition-colors"
                      title="Learn about difficulty levels"
                    >
                      <Info className="h-4 w-4" />
                    </Link>
                  </div>
                  <select
                    id="difficulty"
                    value={formData.difficulty}
                    onChange={e => {
                      setFormData({ ...formData, difficulty: e.target.value });
                      if (fieldErrors.difficulty) {
                        setFieldErrors({ ...fieldErrors, difficulty: undefined });
                      }
                    }}
                    required
                    className={`flex h-9 w-full rounded-md bg-transparent px-3 py-1 text-base shadow-sm transition-colors placeholder:text-muted-foreground focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm ${
                      fieldErrors.difficulty
                        ? '!border-red-500 focus-visible:!ring-red-500 focus-visible:ring-2'
                        : 'border border-input focus-visible:ring-1 focus-visible:ring-ring'
                    }`}
                  >
                    <option value="" disabled>
                      Select difficulty level
                    </option>
                    {DIFFICULTY_LEVELS.map(level => (
                      <option key={level.value} value={level.value}>
                        {level.label}
                      </option>
                    ))}
                  </select>
                  {fieldErrors.difficulty && (
                    <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                      {fieldErrors.difficulty}
                    </p>
                  )}
                </div>

                <CraftPicker value={craft} onChange={setCraft} />

                {craft === 'embroidery' ? (
                  <EmbroideryDetailsInput
                    value={embroideryDetails}
                    onChange={setEmbroideryDetails}
                    detectedFormats={detectedFormats}
                  />
                ) : usesYarn(craft) ? (
                  <YarnRequirementsInput
                    craft={craft}
                    value={yarnRequirements}
                    onChange={setYarnRequirements}
                  />
                ) : (
                  <FabricRequirementsInput
                    value={fabricRequirements}
                    onChange={setFabricRequirements}
                  />
                )}

                {user && (
                  <>
                    <div>
                      <MultiImageUpload
                        value={formData.images}
                        onChange={urls => {
                          setFormData({ ...formData, images: urls });
                          if (fieldErrors.images) {
                            setFieldErrors({ ...fieldErrors, images: undefined });
                          }
                        }}
                        userId={user.id}
                        maxImages={10}
                        onAiLabel={flag => setAiImageFlags(prev => [...prev, flag])}
                      />
                      {fieldErrors.images && (
                        <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                          {fieldErrors.images}
                        </p>
                      )}
                    </div>

                    <SewnSampleInput checked={sewnSample} onChange={setSewnSample} craft={craft} />

                    <div>
                      <DigitalFileUpload
                        value={formData.files}
                        onChange={paths => {
                          setFormData({ ...formData, files: paths });
                          if (fieldErrors.files) {
                            setFieldErrors({ ...fieldErrors, files: undefined });
                          }
                        }}
                        userId={user.id}
                        maxFiles={10}
                        craft={craft}
                        onBusyChange={setFilesBusy}
                        onFormatsDetected={found => {
                          setDetectedFormats(prev => sortFormats([...prev, ...found]));
                          setEmbroideryDetails(prev => ({ ...prev, formats: sortFormats([...prev.formats, ...found]) }));
                        }}
                      />
                      {fieldErrors.files && (
                        <p className="text-sm text-red-600 dark:text-red-400 mt-1">
                          {fieldErrors.files}
                        </p>
                      )}
                    </div>
                  </>
                )}

                <div className="flex flex-col gap-2 sm:flex-row-reverse">
                  <Button type="submit" className="w-full sm:flex-1" disabled={isLoading}>
                    {isLoading ? 'Saving...' : 'Publish listing'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full sm:flex-1"
                    disabled={isLoading}
                    onClick={() => void submitListing(true)}
                  >
                    Save as draft
                  </Button>
                </div>
                <p className="text-center text-xs text-muted-foreground">
                  Not finished? Save a draft. Only you can see it until you publish.
                </p>
              </form>
            )}
          </CardContent>
        </Card>

        {/* Live preview: beside the form on desktop, below it on mobile */}
        <div className="lg:sticky lg:top-20">
          <ListingPreview
            title={formData.title}
            description={formData.description}
            price={formData.price}
            isFree={formData.is_free}
            images={formData.images}
            difficulty={formData.difficulty}
            categories={formData.category}
            username={profile?.username ?? null}
            fabricRequirements={fabricRequirements}
            craft={craft}
            yarnRequirements={yarnRequirements}
            embroideryDetails={embroideryDetails}
            sewnSample={sewnSample}
          />
        </div>
        </div>
      </div>
    </>
  );
}
