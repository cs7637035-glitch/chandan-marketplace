import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function imageFeatures(src) {
  return new Promise((resolve, reject) => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    const timer = setTimeout(() => reject(new Error("Image timed out")), 6000);
    image.onload = () => {
      clearTimeout(timer);
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 8; canvas.height = 8;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        ctx.drawImage(image, 0, 0, 8, 8);
        resolve(ctx.getImageData(0, 0, 8, 8).data);
      } catch (error) { reject(error); }
    };
    image.onerror = () => { clearTimeout(timer); reject(new Error("Image unavailable")); };
    image.src = src;
  });
}

export default function SearchTools({ products, imageUrl, onVoice, onProduct }) {
  const [scanner, setScanner] = useState(false);
  const [message, setMessage] = useState("");
  const [matches, setMatches] = useState([]);
  const [scanning, setScanning] = useState(false);
  const [preview, setPreview] = useState("");
  const camera = useRef(null);
  const upload = useRef(null);
  const recognition = useRef(null);
  const scanId = useRef(0);
  const cache = useRef(new Map());
  useEffect(() => () => { recognition.current?.abort(); scanId.current++; }, []);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  function voice(event) {
    event.preventDefault(); event.stopPropagation();
    const Speech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!Speech) { setMessage("Voice search is unavailable in this browser. Try Chrome or Edge."); return; }
    recognition.current?.abort();
    const session = new Speech();
    recognition.current = session;
    session.lang = "en-IN";
    session.onresult = e => { onVoice(e.results[0][0].transcript); setMessage(""); };
    session.onerror = () => setMessage("Microphone access failed. Check browser permissions.");
    session.onend = () => { if (recognition.current === session) recognition.current = null; };
    try { session.start(); setMessage("Listening…"); }
    catch { setMessage("Could not start microphone."); }
  }

  function closeScanner() {
    scanId.current++; setScanner(false); setScanning(false); setMatches([]); setPreview(""); setMessage("");
  }

  async function scan(file) {
    if (!file) return;
    if (!file.type.startsWith("image/")) { setMessage("Choose an image file."); return; }
    const id = ++scanId.current;
    const url = URL.createObjectURL(file);
    setPreview(url); setScanning(true); setMatches([]); setMessage("");
    try {
      const target = await imageFeatures(url);
      const candidates = products.filter(p => p.images?.[0]);
      const ranked = [];
      let cursor = 0;
      async function worker() {
        while (cursor < candidates.length && scanId.current === id) {
          const product = candidates[cursor++];
          const src = imageUrl(product.images[0]);
          try {
            let features = cache.current.get(src);
            if (!features) { features = await imageFeatures(src); cache.current.set(src, features); }
            let distance = 0;
            for (let i = 0; i < features.length; i++) if (i % 4 !== 3) distance += Math.abs(features[i] - target[i]);
            ranked.push({ product, distance });
          } catch { /* Skip unavailable product images. */ }
        }
      }
      await Promise.all(Array.from({ length: 8 }, worker));
      if (scanId.current === id) {
        setMatches(ranked.sort((a, b) => a.distance - b.distance).slice(0, 8).map(r => r.product));
        if (!ranked.length) setMessage("No product images could be checked.");
      }
    } catch { if (scanId.current === id) setMessage("Could not read this image."); }
    finally { if (scanId.current === id) setScanning(false); }
  }

  return (
    <span className="search-tools">
      <button type="button" title="Voice search" aria-label="Voice search" onClick={voice}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/>
        </svg>
      </button>
      <button type="button" title="Scan product photo" aria-label="Scan product photo" onClick={event => {
        event.preventDefault(); event.stopPropagation(); setMessage(""); setScanner(true);
      }}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <path d="M3 8V4h4m10 0h4v4m0 8v4h-4M7 20H3v-4"/><circle cx="12" cy="12" r="4"/>
        </svg>
      </button>
      {!scanner && message && <span className="search-tool-message" role="status">{message}</span>}
      {scanner && createPortal(
        <div className="invoice-overlay" onClick={closeScanner}>
          <section className="invoice-sheet scanner-sheet" role="dialog" aria-modal="true" aria-label="Photo search" onClick={event => event.stopPropagation()}>
            <h2>Search by photo</h2>
            <p>Take a photo or choose an image to find visually similar products.</p>
            <input hidden ref={camera} type="file" accept="image/*" capture="environment" onChange={e => scan(e.target.files?.[0])} />
            <input hidden ref={upload} type="file" accept="image/*" onChange={e => scan(e.target.files?.[0])} />
            <div className="invoice-controls">
              <button className="text-button" onClick={() => camera.current?.click()}>Camera</button>
              <button className="text-button" onClick={() => upload.current?.click()}>Choose photo</button>
              <button className="text-button" onClick={closeScanner}>Close</button>
            </div>
            {preview && <img className="scan-preview" src={preview} alt="Selected photo" />}
            {scanning && <p role="status">Searching product images…</p>}
            {message && <p role="status">{message}</p>}
            <div className="scan-results">{matches.map(product => <button key={product._id} onClick={() => {
              closeScanner(); onProduct(product);
            }}>
              <img src={imageUrl(product.images[0])} alt="" /><span>{product.name}</span>
            </button>)}</div>
          </section>
        </div>, document.body
      )}
    </span>
  );
}
