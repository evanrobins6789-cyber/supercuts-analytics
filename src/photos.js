import React, { useEffect, useState } from 'react';
import { supabase } from './db';
import { salonCheckPhotoUploadUrl, salonCheckPhotoUrls } from './auth';

// Section photos for Shear Check (App.js) and Worksheets (WorksheetsTab.js).
// One private bucket; the server hands out the links (api/_salon-check.js).

// Phone photos run 3–10MB, so each is shrunk in the browser first. Everything
// stored is a JPEG. Throws if the browser can't read the file (HEIC on a
// computer, for one).
const SC_PHOTO_MAX_SIDE = 1600;
async function scShrinkPhoto(file) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = () => reject(new Error(`${file.name} couldn't be read. Try a JPG or PNG.`));
      i.src = url;
    });
    const scale = Math.min(1, SC_PHOTO_MAX_SIDE / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.8));
    if (!blob) throw new Error(`${file.name} couldn't be read. Try a JPG or PNG.`);
    return blob;
  } finally {
    URL.revokeObjectURL(url);
  }
}
export async function scUploadPhoto(token, code, file) {
  const blob = await scShrinkPhoto(file);
  const r = await salonCheckPhotoUploadUrl(token, code);
  if (!r.ok) throw new Error(r.error || 'Could not get an upload link.');
  const { error } = await supabase.storage.from('salon-check-photos').uploadToSignedUrl(r.path, r.uploadToken, blob, { contentType: 'image/jpeg' });
  if (error) throw new Error(error.message);
  return { path: r.path, preview: URL.createObjectURL(blob) };
}
// Signed links for private photos. `paths` must be memoized. A path that
// can't be loaded gets '', so it isn't asked for again.
export function useScPhotoUrls(token, code, paths, enabled) {
  const [urls, setUrls] = useState({});
  useEffect(() => {
    const missing = enabled && code ? paths.filter(p => urls[p] === undefined) : [];
    if (!missing.length) return undefined;
    let live = true;
    salonCheckPhotoUrls(token, code, missing).then(r => {
      if (live) setUrls(prev => ({ ...Object.fromEntries(missing.map(p => [p, r.urls?.[p] || ''])), ...prev }));
    });
    return () => { live = false; };
  }, [token, code, paths, enabled, urls]);
  return [urls, setUrls];
}
export function ScPhotoStrip({ paths, urls, onRemove }) {
  if (!paths.length) return null;
  return (
    <div className="sc-photos">
      {paths.map(p => (
        <span key={p} className="sc-photo">
          {urls[p]
            ? <a href={urls[p]} target="_blank" rel="noopener noreferrer"><img src={urls[p]} alt="" /></a>
            : <span className="sc-photo sc-photo-wait">{urls[p] === '' ? 'Not available' : 'Loading…'}</span>}
          {onRemove && <button type="button" className="sc-photo-x" aria-label="Remove photo" onClick={() => onRemove(p)}>✕</button>}
        </span>
      ))}
    </div>
  );
}
