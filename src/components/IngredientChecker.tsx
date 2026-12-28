import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import './IngredientChecker.css';
import { AlertTriangle, Camera, CheckCircle2, CircleHelp, ImageUp, Leaf, LoaderCircle, ScanLine, ShieldAlert } from 'lucide-react';
import { classifyIngredient, isRecognizedIngredientKeyword, sanitizeJapaneseOcrText, splitIngredientList, translateJapaneseIngredient, type IngredientResult, type IngredientStatus } from '../utils/ingredientChecker';
import { requestIngredientReview } from '../utils/aiService';

const statusLabels: Record<IngredientStatus, string> = {
  halal: 'Likely halal',
  shubhah: 'Shubhah — check',
  haram: 'Haram ingredient flagged',
  unrecognized: 'Unrecognized — review',
};

const statusIcons = {
  halal: CheckCircle2,
  shubhah: CircleHelp,
  haram: ShieldAlert,
  unrecognized: CircleHelp,
};

const demoLabels = [
  {
    label: 'Likely halal',
    status: 'halal' as IngredientStatus,
    text: '水、砂糖、植物油、トマト、塩',
  },
  {
    label: 'Shubhah',
    status: 'shubhah' as IngredientStatus,
    text: '乳化剤、ショートニング、マーガリン、ゼラチン、醤油',
  },
  {
    label: 'Haram',
    status: 'haram' as IngredientStatus,
    text: '豚肉、豚脂、ラード、みりん、日本酒',
  },
];

async function compressImageForVision(file: File): Promise<{ base64: string; mimeType: 'image/jpeg' }> {
  const sourceUrl = URL.createObjectURL(file);
  try {
    const image = await new Promise<HTMLImageElement>((resolve, reject) => {
      const element = new Image();
      element.onload = () => resolve(element);
      element.onerror = () => reject(new Error('The selected image could not be opened.'));
      element.src = sourceUrl;
    });
    const scale = Math.min(1, 1024 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image compression is unavailable in this browser.');
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    return { base64: dataUrl, mimeType: 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(sourceUrl);
  }
}

export default function IngredientChecker() {
  const [ingredients, setIngredients] = useState('');
  const [results, setResults] = useState<IngredientResult[] | null>(null);
  const [error, setError] = useState('');
  const [scanNotice, setScanNotice] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanConfidence, setScanConfidence] = useState<number | null>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!photo) {
      setPhotoPreview('');
      return;
    }

    const previewUrl = URL.createObjectURL(photo);
    setPhotoPreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [photo]);

  const handlePhotoSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const selectedPhoto = event.target.files?.[0];
    event.target.value = '';
    if (!selectedPhoto) return;
    if (!selectedPhoto.type.startsWith('image/')) {
      setError('Choose an image file to scan.');
      return;
    }
    if (selectedPhoto.size > 12 * 1024 * 1024) {
      setError('Choose an image smaller than 12 MB.');
      return;
    }

    setError('');
    setScanNotice('');
    setIngredients('');
    setResults(null);
    setScanConfidence(null);
    setScanProgress(0);
    setPhoto(selectedPhoto);
  };

  const scanPhoto = async () => {
    if (!photo || isScanning) return;

    setError('');
    setScanNotice('');
    setIsScanning(true);
    setScanProgress(0);
    setScanConfidence(null);
    try {
      const compressed = await compressImageForVision(photo);
      try {
        const review = await requestIngredientReview(compressed.base64, compressed.mimeType);
        setIngredients(review.rawText);
        setResults(review.items.map((item) => ({
          name: item.jp,
          translation: item.en,
          status: item.status,
          explanation: item.reason,
        })));
        setScanNotice(review.items.length
          ? 'Read from the photo and isolated the ingredient list.'
          : 'The photo was checked, but no usable ingredient list was found.');
      } catch {
        setScanNotice('Switched to on-device offline scanner');
        const { createWorker, PSM } = await import('tesseract.js');
        const worker = await createWorker('jpn', 1, {
          logger: (message) => {
            if (message.status === 'recognizing text') {
              setScanProgress(Math.round(message.progress * 100));
            }
          },
        });
        try {
          await worker.setParameters({
            tessedit_pageseg_mode: PSM.SPARSE_TEXT,
          });
          const { data } = await worker.recognize(photo);
          const recognizedText = sanitizeJapaneseOcrText(data.text);
          if (!recognizedText) {
            setError('No text was detected. Try a clearer, well-lit photo of the ingredient label.');
            return;
          }
          const confidence = typeof data.confidence === 'number'
            ? Math.round(data.confidence)
            : null;
          setScanConfidence(confidence);
          setIngredients(recognizedText);
          setResults(null);
          setScanNotice(confidence !== null && confidence < 55
            ? `Switched to on-device offline scanner. OCR confidence is low (${confidence}%). Review and edit the ingredient text.`
            : 'Switched to on-device offline scanner. Review and edit the recognized ingredient text.');
        } finally {
          await worker.terminate();
        }
      }
    } catch (scanError) {
      setScanNotice('');
      setError(scanError instanceof Error
        ? `Could not scan this photo: ${scanError.message}`
        : 'Could not scan this photo. Try a clearer image or type the ingredients instead.');
    } finally {
      setIsScanning(false);
    }
  };

  const checkIngredients = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const items = splitIngredientList(ingredients);

    if (items.length === 0) {
      setResults(null);
      setError('Enter or paste an ingredient list to check.');
      return;
    }

    setError('');
    setScanNotice('Japanese keywords are classified locally; no API, translation quota, or API key is required.');
    setResults(items.map((item) => {
      const result = classifyIngredient(item);
      return {
        ...result,
        translation: translateJapaneseIngredient(item),
      };
    }));
  };

  const loadDemoLabel = (text: string) => {
    setIngredients(text);
    setError('');
    setScanNotice('Demo ingredient label loaded. Tap “Check ingredients” to classify it.');
    setResults(null);
  };

  const overallStatus: IngredientStatus | null = results
    ? results.some((item) => item.status === 'unrecognized')
      ? results.some((item) => item.status === 'haram')
        ? 'haram'
        : results.some((item) => item.status === 'shubhah')
          ? 'shubhah'
          : 'unrecognized'
      : results.some((item) => item.status === 'haram')
      ? 'haram'
      : results.some((item) => item.status === 'shubhah')
        ? 'shubhah'
        : 'halal'
    : null;

  return (
    <section className="ingredient-checker" aria-labelledby="ingredient-checker-title">
      <header className="ingredient-checker__header">
        <span className="ingredient-checker__eyebrow"><ScanLine aria-hidden="true" /> PACKAGED FOOD GUIDE</span>
        <h2 id="ingredient-checker-title">Check an ingredient list</h2>
        <p>Paste the ingredients from a drink, snack, or other packaged food for a quick first-pass review.</p>
      </header>

      <form className="ingredient-checker__form" onSubmit={checkIngredients}>
        <div className="ingredient-checker__scan">
          <div className="ingredient-checker__scan-copy">
            <h3>Scan with your camera</h3>
            <p>Take or choose a clear photo of the Japanese ingredient label. The photo is resized and checked with Gemini first, then can fall back to local OCR.</p>
          </div>
          <div className="ingredient-checker__scan-actions">
            <input
              ref={cameraInputRef}
              className="ingredient-checker__file-input"
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoSelected}
              aria-label="Take a photo of the ingredient label"
            />
            <input
              ref={imageInputRef}
              className="ingredient-checker__file-input"
              type="file"
              accept="image/*"
              onChange={handlePhotoSelected}
              aria-label="Choose a photo of the ingredient label"
            />
            <button type="button" className="ingredient-checker__secondary-button" onClick={() => cameraInputRef.current?.click()} disabled={isScanning}>
              <Camera aria-hidden="true" /> Take photo
            </button>
            <button type="button" className="ingredient-checker__secondary-button" onClick={() => imageInputRef.current?.click()} disabled={isScanning}>
              <ImageUp aria-hidden="true" /> Choose image
            </button>
          </div>
          {photo && (
            <div className="ingredient-checker__photo">
              <img src={photoPreview} alt="Selected ingredient label" />
              <div className="ingredient-checker__photo-actions">
                <span>{photo.name}</span>
                <button type="button" className="ingredient-checker__secondary-button" onClick={() => void scanPhoto()} disabled={isScanning}>
                  {isScanning ? <LoaderCircle className="ingredient-checker__spinner" aria-hidden="true" /> : <ScanLine aria-hidden="true" />}
                  {isScanning ? `Reading label${scanProgress ? ` ${scanProgress}%` : '…'}` : 'Read label text'}
                </button>
              </div>
              <p>The resized photo is sent to the configured server for ingredient vision analysis. If the online scan fails, the Japanese OCR model is downloaded once and runs on this device.</p>
            </div>
          )}
        </div>
        <div className="ingredient-checker__demo" aria-label="Demo ingredient labels">
          <div>
            <h3>Try an example label</h3>
            <p>Use sample Japanese ingredients for a reliable demo.</p>
          </div>
          <div className="ingredient-checker__demo-actions">
            {demoLabels.map((demo) => (
              <button
                type="button"
                key={demo.status}
                className={`ingredient-checker__demo-button ingredient-checker__demo-button--${demo.status}`}
                onClick={() => loadDemoLabel(demo.text)}
              >
                {demo.label}
              </button>
            ))}
          </div>
        </div>
        <label htmlFor="ingredient-list">Ingredients</label>
        <textarea
          id="ingredient-list"
          value={ingredients}
          onChange={(event) => setIngredients(event.target.value)}
          placeholder="例: 水、砂糖、植物油、ゼラチン"
          rows={5}
          aria-describedby="ingredient-input-help"
        />
        <p id="ingredient-input-help" className="ingredient-checker__hint">
          Separate items with commas or put each ingredient on a new line. Check the product label for the complete list.
        </p>
        {error && <p className="ingredient-checker__error" role="alert">{error}</p>}
        {scanNotice && <p className="ingredient-checker__hint" role="status">{scanNotice}</p>}
        <button type="submit" className="ingredient-checker__submit" disabled={isScanning}>
          <ScanLine aria-hidden="true" /> Check ingredients
        </button>
      </form>

      <div className="ingredient-checker__key" aria-label="Classification guide">
        <article className="ingredient-checker__key-card ingredient-checker__key-card--halal">
          <Leaf aria-hidden="true" />
          <div><h3>Likely halal</h3><p>Recognized plant-based or commonly permissible ingredients.</p></div>
        </article>
        <article className="ingredient-checker__key-card ingredient-checker__key-card--shubhah">
          <CircleHelp aria-hidden="true" />
          <div><h3>Shubhah</h3><p>Unclear source or processing, such as gelatin or some additives.</p></div>
        </article>
        <article className="ingredient-checker__key-card ingredient-checker__key-card--haram">
          <ShieldAlert aria-hidden="true" />
          <div><h3>Haram flagged</h3><p>Terms such as pork-derived ingredients or alcohol.</p></div>
        </article>
        <article className="ingredient-checker__key-card ingredient-checker__key-card--unrecognized">
          <CircleHelp aria-hidden="true" />
          <div><h3>Unrecognized</h3><p>OCR noise or unknown fragments are kept out of the shubhah list for review.</p></div>
        </article>
      </div>

      {results && overallStatus && (
        <section className={`ingredient-checker__results ingredient-checker__results--${overallStatus}`} aria-live="polite">
          <div className="ingredient-checker__summary">
            {(() => {
              const SummaryIcon = statusIcons[overallStatus];
              return <SummaryIcon aria-hidden="true" />;
            })()}
            <div>
              <span>Ingredient-list review</span>
              <h3>{statusLabels[overallStatus]}</h3>
            </div>
          </div>
          <ul className="ingredient-checker__list">
            {results.filter((result) => result.status !== 'unrecognized').map((result, index) => {
              const ResultIcon = statusIcons[result.status];
              return (
                <li className={`ingredient-checker__item ingredient-checker__item--${result.status}`} key={`${result.name}-${index}`}>
                  <div className="ingredient-checker__item-heading">
                    <ResultIcon aria-hidden="true" />
                    <strong>
                      {result.translation && result.translation !== result.name
                        ? `${result.name} — ${result.translation}`
                        : result.name}
                    </strong>
                    <span>{statusLabels[result.status]}</span>
                  </div>
                  <p>{result.explanation}</p>
                </li>
              );
            })}
          </ul>
          {results.some((result) => result.status === 'unrecognized') && (
            <details className="ingredient-checker__unrecognized">
              <summary>Could not identify — review text</summary>
              <ul>
                {results.filter((result) => result.status === 'unrecognized').map((result, index) => (
                  <li key={`${result.name}-${index}`}>
                    <strong>{result.name}</strong>
                    {result.translation && <span>{result.translation}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )}
        </section>
      )}

      <aside className="ingredient-checker__disclaimer">
        <AlertTriangle aria-hidden="true" />
        <p><strong>A quick guide, not a religious ruling.</strong> Ingredient names alone cannot confirm how an additive was sourced, whether meat was slaughtered according to Islamic requirements, or whether the product is certified. “Likely halal” is not a guarantee. When uncertain, check the packaging certification or contact the manufacturer and follow guidance you trust.</p>
      </aside>
    </section>
  );
}
