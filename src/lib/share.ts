/** What people see when the link is shared. Used by the layout and by the page WhatsApp reads. */
const host = process.env.VERCEL_PROJECT_PRODUCTION_URL;
export const site = host ? `https://${host}` : "http://localhost:3210";
export const siteName = "Court Case Monitoring";
export const shareTitle = "Court Case Monitoring, Dabra Tehsil";
export const shareText = `${process.env.DEMO_MODE === "true" ? "Open the demonstration, no password needed. " : ""}See late court orders, coming hearings and pending replies in one place.`;
