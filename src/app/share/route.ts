import { shareText, shareTitle, site, siteName } from "@/lib/share";

// WhatsApp gives up on a link that redirects or answers slowly. next.config.ts sends link previews here:
// a small fixed page that needs no sign-in and no database.
export const dynamic = "force-static";

export function GET() {
  const og = { type: "website", site_name: siteName, url: `${site}/`, title: shareTitle, description: shareText, image: `${site}/opengraph-image.jpg`, "image:secure_url": `${site}/opengraph-image.jpg`, "image:type": "image/jpeg", "image:width": "1200", "image:height": "630", "image:alt": shareTitle };
  const tags = Object.entries(og).map(([k, v]) => `<meta property="og:${k}" content="${v}">`).join("\n");
  return new Response(`<!DOCTYPE html>
<html lang="en" prefix="og: https://ogp.me/ns#"><head><meta charset="utf-8"><title>${shareTitle}</title>
<meta name="description" content="${shareText}">
${tags}
<meta name="twitter:card" content="summary_large_image">
<meta name="robots" content="noindex">
</head><body><h1>${shareTitle}</h1><p>${shareText}</p><p><a href="/login">Open</a></p></body></html>`, { headers: { "Content-Type": "text/html; charset=utf-8" } });
}
