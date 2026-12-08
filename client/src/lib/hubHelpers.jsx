export const SOCIAL_PLATFORMS = [
  { key: "instagram", label: "Instagram", placeholder: "instagram.com/yourhandle", hosts: ["instagram.com", "www.instagram.com"] },
  { key: "facebook", label: "Facebook", placeholder: "facebook.com/yourpage", hosts: ["facebook.com", "www.facebook.com", "fb.com"] },
  { key: "youtube", label: "YouTube", placeholder: "youtube.com/@yourchannel", hosts: ["youtube.com", "www.youtube.com", "youtu.be"] },
  { key: "whatsapp", label: "WhatsApp", placeholder: "+91 98765 43210 or wa.me/919876543210", hosts: ["wa.me", "api.whatsapp.com"] },
  { key: "x", label: "X", placeholder: "x.com/yourhandle", hosts: ["x.com", "www.x.com", "twitter.com", "www.twitter.com"] },
  { key: "website", label: "Website", placeholder: "yourrestaurant.com", hosts: null },
];

export function getContrastText(hex) {
  const clean = /^#[0-9a-f]{6}$/i.test(hex || "") ? hex : "#C2410C";
  const value = clean.slice(1);
  const channels = [0, 2, 4].map((index) => parseInt(value.slice(index, index + 2), 16) / 255);
  const luminance = channels
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4))
    .reduce((sum, c, idx) => sum + c * [0.2126, 0.7152, 0.0722][idx], 0);
  return luminance > 0.179 ? "#1F2937" : "#FFFFFF";
}

export function validateHubUrl(rawValue, platform) {
  const trimmed = (rawValue || "").trim();
  if (!trimmed) return { valid: true, normalized: "" };
  if (platform === "whatsapp" && /^\+?[\d\s().-]+$/.test(trimmed)) {
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length < 7 || digits.length > 15) return { valid: false, error: "Enter a valid phone number (7–15 digits)." };
    return { valid: true, normalized: `https://wa.me/${digits}` };
  }
  if (trimmed.length > 300 || (/^[a-z][a-z\d+.-]*:/i.test(trimmed) && !/^https:\/\//i.test(trimmed))) {
    return { valid: false, error: "URL must use HTTPS and be 300 characters or fewer." };
  }
  const candidate = /^https:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  let parsed;
  try { parsed = new URL(candidate); } catch { return { valid: false, error: "Enter a valid HTTPS URL." }; }
  if (parsed.protocol !== "https:" || parsed.username || parsed.password || !parsed.hostname) {
    return { valid: false, error: "Enter a valid HTTPS URL." };
  }
  const host = parsed.hostname.toLowerCase();
  const privateHost = host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || /^(\[.*\]|\d{1,3}(\.\d{1,3}){3})$/.test(host) || host === "::1";
  if (platform === "google") {
    if (!["search.google.com", "g.page", "maps.app.goo.gl", "www.google.com", "google.com", "goo.gl"].includes(host)) {
      return { valid: false, error: "Use a Google review link from an approved Google domain." };
    }
    return { valid: true, normalized: parsed.href };
  }
  if (platform === "website") {
    const hostParts = host.split(".");
    const privateRanges = /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/;
    if (privateHost || privateRanges.test(host) || hostParts.length < 2 || hostParts.some((part) => !part)) {
      return { valid: false, error: "Website URL cannot point to a private or IP address." };
    }
    return { valid: true, normalized: parsed.href };
  }
  const config = SOCIAL_PLATFORMS.find((p) => p.key === platform);
  if (config?.hosts && !config.hosts.includes(host)) {
    return { valid: false, error: `Use an approved ${config.label} URL.` };
  }
  return { valid: true, normalized: parsed.href };
}

export function PlatformIcon({ platform, size = 20 }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "1.9", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": "true" };
  switch (platform) {
    case "instagram":
      return (
        <svg {...common}>
          <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
          <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
          <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
        </svg>
      );
    case "facebook":
      return (
        <svg {...common}>
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
    case "youtube":
      return (
        <svg {...common}>
          <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
          <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
        </svg>
      );
    case "whatsapp":
      return (
        <svg {...common}>
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
        </svg>
      );
    case "x":
      return (
        <svg {...common}>
          <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
          <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
        </svg>
      );
    default:
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <line x1="2" y1="12" x2="22" y2="12" />
          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
        </svg>
      );
  }
}
