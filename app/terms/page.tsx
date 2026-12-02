import { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Navigation } from '@/components/navigation';
import { COMPANY_INFO } from '@/lib/company-info';

export const metadata: Metadata = {
  title: 'Terms of Service',
  description: `Terms of Service for ${COMPANY_INFO.name} marketplace.`,
  alternates: {
    canonical: `${COMPANY_INFO.urls.website}/terms`,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-image-preview': 'large',
      'max-snippet': -1,
      'max-video-preview': -1,
    },
  },
};

export default function TermsOfServicePage() {
  return (
    <>
      <Navigation showMarketplaceLinks={true} />
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-6">
          <Link href="/marketplace">
            <Button variant="ghost" className="flex items-center gap-2">
              <ArrowLeft className="h-4 w-4" />
              Back to Marketplace
            </Button>
          </Link>
        </div>

        <h1 className="text-3xl font-bold mb-2">Terms of Service</h1>
        <p className="text-muted-foreground mb-8">
          Last updated:{' '}
          {new Date().toLocaleDateString('en-US', {
            month: 'long',
            day: 'numeric',
            year: 'numeric',
          })}
        </p>

        <div className="prose prose-neutral dark:prose-invert max-w-none space-y-8">
          <section>
            <h2 className="text-xl font-semibold mb-3">1. Acceptance of Terms</h2>
            <p className="text-muted-foreground leading-relaxed">
              By accessing or using {COMPANY_INFO.name} ("the Service"), you agree to be bound by
              these Terms of Service. If you do not agree to these terms, please do not use our
              Service. We reserve the right to modify these terms at any time, and your continued
              use of the Service constitutes acceptance of any changes.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">2. Description of Service</h2>
            <p className="text-muted-foreground leading-relaxed">
              {COMPANY_INFO.name} is an online marketplace that connects pattern creators (sellers)
              with buyers interested in purchasing digital sewing, knitting, crochet, and other
              crafting patterns. We provide the platform for these transactions but are not directly
              involved in the creation of the patterns or the transactions between buyers and
              sellers.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">3. Account Registration</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              To use certain features of our Service, you must create an account. You agree to:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Provide accurate, current, and complete information</li>
              <li>Maintain and promptly update your account information</li>
              <li>Keep your password secure and confidential</li>
              <li>Accept responsibility for all activities under your account</li>
              <li>Notify us immediately of any unauthorized use</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">4. Seller Terms</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              If you sell patterns on our platform, you agree to:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Only sell patterns you have the legal right to sell</li>
              <li>Provide accurate descriptions of your patterns</li>
              <li>Deliver digital files promptly after purchase</li>
              <li>Respond to buyer inquiries in a timely manner</li>
              <li>Comply with all applicable laws and regulations</li>
              <li>Connect a valid Stripe account for payment processing</li>
            </ul>

            <h3 className="text-lg font-semibold mt-6 mb-3">What may not be listed</h3>
            <p className="text-muted-foreground leading-relaxed mb-4">
              {COMPANY_INFO.name} is a marketplace for human-made digital patterns. Patterns must be
              your own original work, or public domain or openly licensed as described below. The
              following are not allowed:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>
                <strong>AI-generated patterns:</strong> patterns created in whole or in part using
                generative artificial intelligence, including AI-generated instructions, charts,
                designs, or images of the finished item
              </li>
              <li>
                <strong>Services:</strong> services of any kind, such as custom or commissioned
                pattern design, sewing, knitting, or crocheting for hire, alterations, lessons, or
                consultations. Only digital pattern files may be listed for sale
              </li>
            </ul>

            <h3 className="text-lg font-semibold mt-6 mb-3">
              Public domain and openly licensed patterns
            </h3>
            <p className="text-muted-foreground leading-relaxed mb-4">
              You may list a pattern you didn&apos;t create if it is in the public domain or released
              under a license that allows redistribution and commercial use (for example, CC BY or
              CC BY-SA). Patterns under &quot;non-commercial&quot; (NC) or &quot;no
              derivatives&quot; (ND) licenses, and free patterns that are still under copyright, may
              not be listed without the copyright holder&apos;s written permission. If you list one,
              you must:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>
                Credit the original designer or publisher, the source, and the license (or
                public-domain status) in the listing, with a link to the original where available
              </li>
              <li>Not present the pattern as your own original design</li>
              <li>
                Offer it for free, unless you have substantially adapted it (for example, redrafted
                or regraded it, or rewritten the instructions) and its license allows you to sell
                your adaptation
              </li>
              <li>Follow any other conditions of the license, such as share-alike requirements</li>
            </ul>
            <p className="text-muted-foreground leading-relaxed mt-4">
              You are responsible for confirming a pattern&apos;s copyright and license status
              before listing it.
            </p>

            <h3 className="text-lg font-semibold mt-6 mb-3">Listing review and removal</h3>
            <p className="text-muted-foreground leading-relaxed">
              We reserve the right, at our sole discretion and without prior notice, to review,
              hide, or remove any listing, or to restrict or suspend a seller&apos;s account, for any
              reason, including if we believe a listing violates these terms or our policies. We are
              not liable for any loss of sales or other damages resulting from a listing being
              hidden or removed.
            </p>
            <p className="text-muted-foreground leading-relaxed mt-4">
              If a listing is flagged (for example, as possibly AI-generated or not yours to sell),
              we may place it in review and ask you for proof, such as photos of a sample made from
              the pattern or work-in-progress files. While a listing is in review it is hidden from
              shoppers; past buyers keep access. If you don&apos;t respond within 14 days, or the
              proof doesn&apos;t satisfy us, the listing may stay hidden or be removed.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">5. Buyer Terms</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              If you purchase patterns on our platform, you agree to:
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Use purchased patterns for personal use only unless otherwise stated</li>
              <li>Not redistribute, resell, or share purchased patterns</li>
              <li>Not claim purchased patterns as your own work</li>
              <li>Provide accurate payment information</li>
              <li>Contact sellers directly for pattern-related questions</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">6. Intellectual Property</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              <strong>Platform Content:</strong> The Service and its original content, features, and
              functionality are owned by {COMPANY_INFO.name} and are protected by copyright,
              trademark, and other intellectual property laws.
            </p>
            <p className="text-muted-foreground leading-relaxed">
              <strong>User Content:</strong> Sellers retain ownership of their patterns. By
              uploading content, you grant us a non-exclusive license to display and distribute your
              content through our platform.
            </p>
            <p id="no-ai-training" className="text-muted-foreground leading-relaxed mt-4 scroll-mt-24">
              <strong>No AI training:</strong> We will never sell, license, or share sellers&apos;
              patterns, pattern files, photos, listing content, or reviews with any third party for
              the purpose of training artificial intelligence or machine-learning models, and we
              will not use them to train AI models ourselves. The license above covers displaying and
              delivering your content to shoppers only. If {COMPANY_INFO.name} is ever sold or
              merged, this commitment continues to apply to your content. Learn more on our{' '}
              <Link href="/ai-promise" className="underline underline-offset-4">
                AI promise
              </Link>{' '}
              page.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">7. Payments and Fees</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">
              All payments are processed through Stripe. By using our payment services, you also
              agree to Stripe's terms of service. Prices are listed in USD unless otherwise
              specified.
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>All sales are final unless otherwise stated by the seller</li>
              <li>Platform fees may apply to transactions</li>
              <li>Sellers are responsible for any applicable taxes</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">8. Prohibited Activities</h2>
            <p className="text-muted-foreground leading-relaxed mb-4">You agree not to:</p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1">
              <li>Violate any laws or regulations</li>
              <li>Infringe on intellectual property rights</li>
              <li>Upload malicious content or viruses</li>
              <li>Harass, abuse, or harm other users</li>
              <li>Use the Service for fraudulent purposes</li>
              <li>Attempt to gain unauthorized access to our systems</li>
              <li>Scrape or collect data without permission</li>
              <li>Interfere with the proper functioning of the Service</li>
            </ul>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">9. Disclaimers</h2>
            <p className="text-muted-foreground leading-relaxed">
              THE SERVICE IS PROVIDED "AS IS" AND "AS AVAILABLE" WITHOUT WARRANTIES OF ANY KIND. WE
              DO NOT GUARANTEE THE ACCURACY, COMPLETENESS, OR QUALITY OF ANY PATTERNS SOLD ON OUR
              PLATFORM. WE ARE NOT RESPONSIBLE FOR DISPUTES BETWEEN BUYERS AND SELLERS.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">10. Limitation of Liability</h2>
            <p className="text-muted-foreground leading-relaxed">
              TO THE MAXIMUM EXTENT PERMITTED BY LAW, {COMPANY_INFO.name.toUpperCase()} SHALL NOT BE
              LIABLE FOR ANY INDIRECT, INCIDENTAL, SPECIAL, CONSEQUENTIAL, OR PUNITIVE DAMAGES, OR
              ANY LOSS OF PROFITS OR REVENUES, WHETHER INCURRED DIRECTLY OR INDIRECTLY.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">11. Indemnification</h2>
            <p className="text-muted-foreground leading-relaxed">
              You agree to indemnify and hold harmless {COMPANY_INFO.name} and its officers,
              directors, employees, and agents from any claims, damages, losses, liabilities, and
              expenses arising from your use of the Service or violation of these Terms.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">12. Termination</h2>
            <p className="text-muted-foreground leading-relaxed">
              We may terminate or suspend your account and access to the Service immediately,
              without prior notice, for any reason, including breach of these Terms. Upon
              termination, your right to use the Service will immediately cease.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">13. Governing Law</h2>
            <p className="text-muted-foreground leading-relaxed">
              These Terms shall be governed by and construed in accordance with the laws of{' '}
              {COMPANY_INFO.legal.jurisdiction}, without regard to its conflict of law provisions.
            </p>
          </section>

          <section>
            <h2 className="text-xl font-semibold mb-3">14. Contact Us</h2>
            <p className="text-muted-foreground leading-relaxed">
              If you have questions about these Terms of Service, please contact us at:
            </p>
            <p className="text-muted-foreground mt-2">
              <strong>{COMPANY_INFO.name}</strong>
              <br />
              Email: {COMPANY_INFO.email.legal}
            </p>
          </section>
        </div>
      </div>
    </>
  );
}
