import Link from 'next/link';
import {
  Activity,
  BarChart3,
  Barcode,
  BookOpen,
  EyeOff,
  Flag,
  Megaphone,
  MessageSquare,
  ReceiptText,
  Ruler,
  Settings,
  Shield,
  Truck,
  type LucideIcon,
} from 'lucide-react';

export const metadata = { title: 'Admin', robots: { index: false } };

type Tool = { href: string; label: string; description: string; icon: LucideIcon };

const SECTIONS: { title: string; tools: Tool[] }[] = [
  {
    title: 'Sales',
    tools: [
      { href: '/admin/sales', label: 'Sales', description: 'Pattern sales and page views by designer', icon: BarChart3 },
      { href: '/admin/activity', label: 'Activity', description: 'Checkouts, sales, listings and new accounts as they happen', icon: Activity },
    ],
  },
  {
    title: 'Listings & shoppers',
    tools: [
      { href: '/admin/listing-reports', label: 'Listing reports', description: 'Reports, AI flags and listing reviews', icon: Flag },
      { href: '/admin/hidden-listings', label: 'Hidden listings', description: 'Listings an admin has hidden from shoppers', icon: EyeOff },
      { href: '/admin/feedback', label: 'Feedback', description: 'Messages from the feedback bubble', icon: MessageSquare },
    ],
  },
  {
    title: 'Fabric',
    tools: [
      { href: '/admin/fabric', label: 'Fabric inventory', description: 'Fabric listings, stock and prices', icon: Ruler },
      { href: '/admin/fabric-orders', label: 'Fabric orders', description: 'Cut, ship and hand off orders', icon: Truck },
      { href: '/admin/in-person-purchases', label: 'In-person purchases', description: 'In-person sales, revenue and profit', icon: ReceiptText },
      { href: '/admin/barcodes', label: 'Barcode generator', description: 'Make barcode labels for fabric', icon: Barcode },
      { href: '/admin/fabric-settings', label: 'Fabric settings', description: 'Shipping, pickup and pattern points', icon: Settings },
    ],
  },
  {
    title: 'Designers',
    tools: [
      { href: '/admin/outreach', label: 'Designer outreach', description: 'Founding Designer candidates and messages', icon: Megaphone },
      { href: '/admin/open-patterns', label: 'Open patterns', description: 'Public-domain and openly licensed patterns to list', icon: BookOpen },
    ],
  },
];

/** Admin home: every admin tool in one place (the profile menu links here). */
export default function AdminHomePage() {
  return (
    <div className="mx-auto max-w-4xl space-y-8">
      <h1 className="flex items-center gap-2 text-3xl font-bold">
        <Shield className="h-7 w-7" />
        Admin
      </h1>
      {SECTIONS.map(section => (
        <section key={section.title} className="space-y-3">
          <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{section.title}</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            {section.tools.map(tool => (
              <Link
                key={tool.href}
                href={tool.href}
                className="flex items-start gap-3 rounded-xl border p-4 transition-colors hover:bg-muted/50"
              >
                <tool.icon className="mt-0.5 h-5 w-5 flex-shrink-0 text-muted-foreground" />
                <span>
                  <span className="block font-medium">{tool.label}</span>
                  <span className="block text-sm text-muted-foreground">{tool.description}</span>
                </span>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
