export function logoVariant(url, size) {
  if (!url || typeof url !== "string") return "";
  const match = url.match(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.*)$/);
  if (!match) return url;
  return `${match[1]}f_auto,q_auto,w_${size},h_${size},c_fill/${match[2]}`;
}
