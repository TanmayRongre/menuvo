import { useEffect, useRef, useState } from "react";
import { ImagePlus, Trash2, X } from "lucide-react";
import { api } from "../../api/client.js";
import { getContrastText } from "../../lib/hubHelpers.jsx";
import { logoVariant } from "../../lib/logoVariant.js";

const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_SOURCE_BYTES = 10 * 1024 * 1024;
const MAX_OUTPUT_BYTES = 500 * 1024;
const CROP_BOX = 240;

export function LogoCard({ restaurant, onUpdated }) {
  const inputRef = useRef(null);
  const [cropSource, setCropSource] = useState(null);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef(null);
  const [uploading, setUploading] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    return () => {
      if (cropSource?.url) URL.revokeObjectURL(cropSource.url);
    };
  }, [cropSource]);

  function openCropper(file) {
    setError("");
    setSuccess("");
    if (!file) return;
    if (!ACCEPTED_TYPES.includes(file.type)) {
      setError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > MAX_SOURCE_BYTES) {
      setError("Image is too large. Choose an image under 10 MB.");
      return;
    }
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      setCropSource({ url, img, width: img.naturalWidth, height: img.naturalHeight });
      setZoom(1);
      setOffset({ x: 0, y: 0 });
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setError("Could not read that image file.");
    };
    img.src = url;
  }

  function closeCropper() {
    if (cropSource?.url) URL.revokeObjectURL(cropSource.url);
    setCropSource(null);
    dragRef.current = null;
  }

  const baseScale = cropSource ? Math.max(CROP_BOX / cropSource.width, CROP_BOX / cropSource.height) : 1;
  const effectiveScale = baseScale * zoom;

  function clampOffset(nextX, nextY, scale = effectiveScale) {
    if (!cropSource) return { x: 0, y: 0 };
    const maxX = Math.max(0, (cropSource.width * scale - CROP_BOX) / 2);
    const maxY = Math.max(0, (cropSource.height * scale - CROP_BOX) / 2);
    return {
      x: Math.max(-maxX, Math.min(maxX, nextX)),
      y: Math.max(-maxY, Math.min(maxY, nextY)),
    };
  }

  function onPointerDown(event) {
    if (!cropSource) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    dragRef.current = { x: event.clientX, y: event.clientY, startOffset: offset };
  }

  function onPointerMove(event) {
    if (!dragRef.current) return;
    const dx = event.clientX - dragRef.current.x;
    const dy = event.clientY - dragRef.current.y;
    setOffset(clampOffset(dragRef.current.startOffset.x + dx, dragRef.current.startOffset.y + dy));
  }

  function onPointerUp() {
    dragRef.current = null;
  }

  async function confirmCropAndUpload() {
    if (!cropSource) return;
    setUploading(true);
    setError("");
    setSuccess("");
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 512;
      canvas.height = 512;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("This browser cannot process images.");

      const ratio = 512 / CROP_BOX;
      const drawWidth = cropSource.width * effectiveScale * ratio;
      const drawHeight = cropSource.height * effectiveScale * ratio;
      const drawX = (512 - drawWidth) / 2 + offset.x * ratio;
      const drawY = (512 - drawHeight) / 2 + offset.y * ratio;

      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, 512, 512);
      ctx.drawImage(cropSource.img, drawX, drawY, drawWidth, drawHeight);

      let quality = 0.9;
      let blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      while (blob && blob.size > MAX_OUTPUT_BYTES && quality > 0.45) {
        quality -= 0.1;
        blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", quality));
      }
      if (!blob) throw new Error("Could not prepare logo image.");
      if (blob.size > 2 * 1024 * 1024) throw new Error("Cropped logo exceeds the 2 MB upload limit.");

      const form = new FormData();
      form.append("logo", blob, "logo.jpg");
      const { restaurant: updated } = await api("/api/restaurants/me/logo", { method: "POST", body: form });
      onUpdated(updated);
      closeCropper();
      setSuccess("Logo updated.");
    } catch (requestError) {
      if (requestError.status === 429) {
        setError("You’ve reached today’s logo upload limit (10 per day). Try again tomorrow.");
      } else if (requestError.status === 503) {
        setError("Logo upload is not configured on this server.");
      } else {
        setError(requestError.message || "Could not upload logo.");
      }
    } finally {
      setUploading(false);
    }
  }

  async function removeLogo() {
    setRemoving(true);
    setError("");
    setSuccess("");
    try {
      const { restaurant: updated } = await api("/api/restaurants/me/logo", { method: "DELETE" });
      onUpdated(updated);
      setConfirmRemove(false);
      setSuccess("Logo removed.");
    } catch (requestError) {
      if (requestError.status === 503) {
        setError("Logo upload is not configured on this server.");
      } else {
        setError(requestError.message || "Could not remove logo.");
      }
    } finally {
      setRemoving(false);
    }
  }

  const accent = /^#[0-9a-f]{6}$/i.test(restaurant?.brandColor || "") ? restaurant.brandColor : "#C2410C";
  const accentText = getContrastText(accent);
  const initial = (restaurant?.name || "M").trim().charAt(0).toUpperCase();
  const hasLogo = Boolean(restaurant?.logoUrl);

  return (
    <section className="card p-5 sm:p-6" aria-labelledby="logo-card-title">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
        {hasLogo ? (
          <img
            src={logoVariant(restaurant.logoUrl, 160)}
            width="64"
            height="64"
            alt={restaurant.name}
            className="h-16 w-16 shrink-0 rounded-full border border-ink-200 object-cover"
          />
        ) : (
          <span
            aria-hidden="true"
            className="grid h-16 w-16 shrink-0 place-items-center rounded-full font-display text-2xl font-bold"
            style={{ backgroundColor: accent, color: accentText }}
          >
            {initial}
          </span>
        )}

        <div className="min-w-0 flex-1">
          <p className="eyebrow">Brand image</p>
          <h2 id="logo-card-title" className="mt-1 font-display text-lg font-extrabold text-ink">
            Logo
          </h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Square JPG, PNG, or WebP up to 2 MB. Shown on your public menu and landing page.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              openCropper(event.target.files?.[0]);
              event.target.value = "";
            }}
          />
          <button
            type="button"
            disabled={uploading || removing}
            onClick={() => inputRef.current?.click()}
            className="button-secondary min-h-11 px-4 text-xs"
          >
            <ImagePlus size={16} aria-hidden="true" />
            {hasLogo ? "Change logo" : "Upload logo"}
          </button>

          {hasLogo && (
            confirmRemove ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={removing}
                  onClick={removeLogo}
                  className="inline-flex min-h-11 items-center justify-center rounded-xl bg-rose-700 px-3 text-xs font-bold text-white hover:bg-rose-800 disabled:opacity-55"
                >
                  {removing ? "Removing…" : "Confirm remove"}
                </button>
                <button
                  type="button"
                  disabled={removing}
                  onClick={() => setConfirmRemove(false)}
                  className="button-secondary min-h-11 px-3 text-xs"
                >
                  Cancel
                </button>
              </div>
            ) : (
              <button
                type="button"
                disabled={uploading || removing}
                onClick={() => setConfirmRemove(true)}
                className="button-secondary min-h-11 px-3 text-xs text-rose-700 hover:bg-rose-50"
              >
                <Trash2 size={15} aria-hidden="true" />
                Remove logo
              </button>
            )
          )}
        </div>
      </div>

      {cropSource && (
        <div className="mt-5 rounded-2xl border border-ink-200 bg-ink-50 p-4" role="dialog" aria-label="Crop logo">
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-bold text-ink">Adjust square crop</p>
            <button
              type="button"
              onClick={closeCropper}
              disabled={uploading}
              aria-label="Cancel crop"
              className="grid h-11 w-11 place-items-center rounded-xl text-stone-500 hover:bg-stone-200"
            >
              <X size={18} />
            </button>
          </div>

          <div className="mt-3 flex flex-col items-center gap-4">
            <div
              onPointerDown={onPointerDown}
              onPointerMove={onPointerMove}
              onPointerUp={onPointerUp}
              onPointerCancel={onPointerUp}
              className="relative cursor-grab touch-none overflow-hidden rounded-2xl border-2 border-brand-500 bg-white active:cursor-grabbing"
              style={{ width: CROP_BOX, height: CROP_BOX }}
            >
              <img
                src={cropSource.url}
                alt="Crop preview"
                draggable={false}
                className="pointer-events-none select-none max-w-none"
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  width: cropSource.width * effectiveScale,
                  height: cropSource.height * effectiveScale,
                  transform: `translate(calc(-50% + ${offset.x}px), calc(-50% + ${offset.y}px))`,
                }}
              />
            </div>

            <div className="flex w-full max-w-xs items-center gap-3">
              <label htmlFor="logo-zoom" className="text-xs font-bold text-ink-600">
                Zoom
              </label>
              <input
                id="logo-zoom"
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={zoom}
                onChange={(event) => {
                  const nextZoom = Number(event.target.value);
                  setZoom(nextZoom);
                  setOffset((current) => clampOffset(current.x, current.y, baseScale * nextZoom));
                }}
                className="h-2 flex-1 accent-brand-700"
              />
            </div>

            <div className="flex w-full max-w-xs gap-2">
              <button
                type="button"
                disabled={uploading}
                onClick={confirmCropAndUpload}
                className="button-primary flex-1"
              >
                {uploading ? "Uploading logo…" : "Save logo"}
              </button>
              <button
                type="button"
                disabled={uploading}
                onClick={closeCropper}
                className="button-secondary"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {error && (
        <p role="alert" className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-800">
          {error}
        </p>
      )}
      {success && (
        <p role="status" className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-900">
          {success}
        </p>
      )}
    </section>
  );
}
