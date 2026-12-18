# Running ads for the Scrappy Tote Bag

Listing: [Scrappy Tote Bag with Pockets](https://www.thepatternsplace.com/marketplace/product/4d78fd27-33fe-4514-80fe-b8030216fd61) by @karakitsunui (Founding Designer). $5 PDF pattern, beginner, "Sewn sample" badge.

At $5 a pattern, the ad won't pay for itself in sales. It keeps the promise to founding designers ("we'll run ads for your new patterns") and gives you proof to show the next designers you reach out to. **Plan to spend about $50–70.**

## 1. Before you start (10 minutes)

- [ ] **Message the designer.** Say you're running an ad for their tote, ask if you can use their listing photos, and get their Instagram handle so you can tag them. They'll probably share it, which is free reach.
- [ ] **Ask them to add yardage to the listing** ("Fabric needed" on their edit screen). That turns on "Buy fabric for this pattern" on the tote's page, so ad visitors can add deadstock fabric to their order in one click.
- [ ] **Check you have:**
  - a Facebook Page and an Instagram professional account, linked together;
  - a Meta ad account with a payment card (business.facebook.com → Settings).

## 2. Your ad link

Use this exact link, so Google Analytics can show what the ad brought in:

```
https://www.thepatternsplace.com/marketplace/product/4d78fd27-33fe-4514-80fe-b8030216fd61?utm_source=meta&utm_medium=paid_social&utm_campaign=scrappy-tote
```

For Pinterest, change `utm_source=meta` to `utm_source=pinterest`.

## 3. Create the ad in Meta Ads Manager

Go to [adsmanager.facebook.com](https://adsmanager.facebook.com).

1. **Create → Campaign objective: Traffic.** Don't pick "Sales"; that needs a Meta Pixel, which the site doesn't have yet.
2. **Ad set:**
   - Conversion location: **Website**. Optimize for **Landing page views**.
   - Budget: **daily, $8–10, for 7 days**, with an end date so it can't keep running.
   - Location: **United States**. Ages: **25–65+**.
   - Audience: Advantage+ is fine. To steer it, add interests like *Sewing, Quilting, Patchwork, Fabric, Sewing patterns*.
   - Placements: **Advantage+**, covering Instagram and Facebook feed, Reels and Stories.
3. **Ad:**
   - Format: **Carousel** with the 4 listing photos, or a single image of the finished tote.
   - Website URL: the link from step 2.
   - Call to action: **Shop now**.
   - Primary text (feel free to edit):

     > A fully lined tote with boxed corners and interior pockets, and a perfect way to use up those 5" precut packs and scraps. Beginner friendly. Instant PDF download, $5, by indie designer @[their handle].

   - Headline: **Scrappy Tote Bag Pattern ($5)**
4. **Publish.** Meta usually approves ads within a few hours to a day.

**Quicker option:** post the tote on Instagram first, tagging the designer, then tap **Boost post** with the same link, audience and budget. It's less control, but it takes about two minutes.

## 4. Optional: Pinterest

People search Pinterest for "tote bag pattern" and "scrap fabric projects", so it suits sewing patterns better than most platforms. In Pinterest Ads, promote a Pin of the tote using the Pinterest version of the link, at about **$5/day**.

## 5. Measuring it

- **Google Analytics → Reports → Acquisition → Traffic acquisition.** Add a "Session campaign" filter for `scrappy-tote` to see visits and what those visitors did.
- **Sales:** check the tote's orders in the admin.
- **What good looks like at this budget:** a few hundred visits, a handful of sales, and the designer sharing it.
- **Save proof:** screenshot the ad and its results for future designer outreach ("we ran ads for our founding designers").

## Later: tracking sales inside Meta

To have Meta report sales directly, and to use the "Sales" objective, the site needs a Meta Pixel. It can be added through the existing Google Tag Manager setup. That requires a Pixel ID and an update to the cookie banner. It isn't needed for this first test.
