# Reviews and reviewer photos

## The 11 portraits from the review-wall zip are not used

They are stock photos of people who never used KivoEdit. The zip's own README says so and says to replace them before
the reviews are shown as real. Putting them on reviews or in the "Trusted by" rows would make those sections fake
testimonials (the FTC's fake-review rule, EU and Indian consumer law, and Pixabay's terms all forbid it). The site
shows real reviewers' photos only.

## You don't edit code to add a photo

Each review keeps its own photo link in the database (`reviews.avatar_url`). The review cards
(`components/marketing/Reviews.tsx`) and the "Trusted by" rows (`components/marketing/TrustedBy.tsx`) read it from
there, so there is no list of image links in the code. You add photos on the admin page.

## One-time setup

Put your email in `ADMIN_EMAILS` in `.env` (and in the server's environment), then restart the app. That opens
`/app/admin/reviews` for you. Several emails can go in, separated by commas.

## Reviews written in the app

After someone downloads a finished video, KivoEdit asks them for a review. They can show their Google photo or upload
their own. You can also send people the link `/review`. Approve them on `/app/admin/reviews`; they appear after that.

## A real review someone sent you, with a photo hosted on ImgBB

1. Ask the person if you may show their review and their photo on the website.
2. Upload the photo they sent you at imgbb.com. Leave the auto-delete option on "Don't autodelete".
3. Copy the **Direct link**: it starts with `https://i.ibb.co/` and ends in `.jpg` or `.png`. Don't use the page
   link (`https://ibb.co/...`), which is a web page, not an image.
4. Open `/app/admin/reviews` and fill in **Add a real review you received**: their name, what they make, where you
   got it (WhatsApp, email, a post...), the stars and their exact words. Paste the direct link into
   **Their photo URL**, and the link to the original post if there is one.
5. Tick the box (it confirms these are their real words and they agreed), then press **Add review**. It goes live
   straight away.

## What shows up where

- **Review cards:** every approved review, newest first, with the person's photo (initials if there is no photo or
  the link stops working).
- **"Trusted by" rows** (hero, reviews header, under the $1 card): appear once 3 reviewers have photos. The star
  average appears once there are 10 reviews.
- Approve every genuine review, good or bad. Hide only spam, abuse or personal details.

## ImgBB notes

- Anyone with the link can see an ImgBB image, so only upload photos the person agreed to share.
- If an image is deleted on ImgBB, its card quietly falls back to the person's initials.
