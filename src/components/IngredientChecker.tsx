import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import './IngredientChecker.css';
import { AlertTriangle, Camera, CheckCircle2, CircleHelp, ImageUp, Leaf, LoaderCircle, ScanLine, ShieldAlert } from 'lucide-react';

type IngredientStatus = 'halal' | 'shubhah' | 'haram';

interface IngredientResult {
  name: string;
  status: IngredientStatus;
  explanation: string;
}

const haramPatterns = [
  /\b(pork|pig|swine|lard|bacon|ham)\b/i,
  /\b(alcohol|ethanol|wine|beer|rum|brandy|vodka|whisky|whiskey|gin|sake|mirin)\b/i,
];

const uncertainPatterns = [
  /\b(gelatin|gelatine|e441)\b/i,
  /\b(e471|mono\s*[- ]?and\s*[- ]?diglycerides|monoglycerides|diglycerides)\b/i,
  /\b(glycerin|glycerine|glycerol|enzymes?|rennet|whey|collagen|animal|meat|chicken|beef|lamb|mutton|tallow)\b/i,
  /\b(natural flavors?|natural flavours?|flavorings?|flavourings?)\b/i,
  /\b(carmine|cochineal|shellac)\b/i,
];

const plantPatterns = [
  /\b(plant[- ]based|vegetable|fruit|vegan|water|salt|sugar|glucose|fructose|corn|wheat|rice|oats?|soy|soya|beans?|peas?|potato|tomato|onion|garlic|cocoa|cacao|chocolate|herbs?|spices?|starch|pectin|cellulose|olive oil|sunflower oil|palm oil|canola oil|rapeseed oil|coconut oil|citric acid|baking soda|yeast)\b/i,
];

function classifyIngredient(name: string): IngredientResult {
  if (haramPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'haram',
      explanation: 'This term matches an ingredient commonly considered impermissible, such as pork-derived ingredients or alcohol.',
    };
  }

  if (uncertainPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'shubhah',
      explanation: 'Its source or preparation can vary. Check the manufacturer or look for reliable halal certification.',
    };
  }

  if (plantPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'halal',
      explanation: 'This appears to be a plant-based or commonly permissible ingredient; processing and other ingredients still matter.',
    };
  }

  return {
    name,
    status: 'shubhah',
    explanation: 'This checker cannot confirm the source or halal status of this ingredient. Verify it with the manufacturer or a trusted halal authority.',
  };
}

const statusLabels: Record<IngredientStatus, string> = {
  halal: 'Likely halal',
  shubhah: 'Shubhah — check',
  haram: 'Haram ingredient flagged',
};

const statusIcons = {
  halal: CheckCircle2,
  shubhah: CircleHelp,
  haram: ShieldAlert,
};

export default function IngredientChecker() {
  const [ingredients, setIngredients] = useState('');
  const [results, setResults] = useState<IngredientResult[] | null>(null);
  const [error, setError] = useState('');
  const [scanNotice, setScanNotice] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState('');
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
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
    setPhoto(selectedPhoto);
    setResults(null);
    setScanProgress(0);
  };

  const scanPhoto = async () => {
    if (!photo || isScanning) return;

    setError('');
    setScanNotice('');
    setIsScanning(true);
    setScanProgress(0);
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('eng', 1, {
        logger: (message) => {
          if (message.status === 'recognizing text') {
            setScanProgress(Math.round(message.progress * 100));
          }
        },
      });

      try {
        const { data } = await worker.recognize(photo);
        const recognizedText = data.text.trim();
        if (!recognizedText) {
          setError('No text was detected. Try a clearer, well-lit photo of the ingredient label.');
          return;
        }

        setIngredients(recognizedText);
        setResults(null);
        setScanNotice('Text recognized. Review and edit it to include only the ingredients, then check the list.');
      } finally {
        await worker.terminate();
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
    const items = ingredients
      .split(/[,;\n]+/)
      .map((item) => item.trim().replace(/^(ingredients?|contains)\s*:\s*/i, '').trim())
      .filter(Boolean);

    if (items.length === 0) {
      setResults(null);
      setError('Enter or paste an ingredient list to check.');
      return;
    }

    setError('');
    setScanNotice('');
    setResults(items.map(classifyIngredient));
  };

  const overallStatus: IngredientStatus | null = results
    ? results.some((item) => item.status === 'haram')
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
            <p>Take or choose a clear photo of the ingredient label. Text recognition runs in your browser.</p>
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
              <p>Photos stay on this device. The English OCR model may be downloaded the first time you scan.</p>
            </div>
          )}
        </div>
        <label htmlFor="ingredient-list">Ingredients</label>
        <textarea
          id="ingredient-list"
          value={ingredients}
          onChange={(event) => setIngredients(event.target.value)}
          placeholder="For example: water, sugar, citric acid, natural flavor"
          rows={5}
          aria-describedby="ingredient-input-help"
        />
        <p id="ingredient-input-help" className="ingredient-checker__hint">
          Separate items with commas or put each ingredient on a new line. Check the product label for the complete list.
        </p>
        {error && <p className="ingredient-checker__error" role="alert">{error}</p>}
        {scanNotice && <p className="ingredient-checker__hint" role="status">{scanNotice}</p>}
        <button type="submit" className="ingredient-checker__submit">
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
            {results.map((result, index) => {
              const ResultIcon = statusIcons[result.status];
              return (
                <li className={`ingredient-checker__item ingredient-checker__item--${result.status}`} key={`${result.name}-${index}`}>
                  <div className="ingredient-checker__item-heading">
                    <ResultIcon aria-hidden="true" />
                    <strong>{result.name}</strong>
                    <span>{statusLabels[result.status]}</span>
                  </div>
                  <p>{result.explanation}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      <aside className="ingredient-checker__disclaimer">
        <AlertTriangle aria-hidden="true" />
        <p><strong>A quick guide, not a religious ruling.</strong> Ingredient names alone cannot confirm how an additive was sourced, whether meat was slaughtered according to Islamic requirements, or whether the product is certified. “Likely halal” is not a guarantee. When uncertain, check the packaging certification or contact the manufacturer and follow guidance you trust.</p>
      </aside>
    </section>
  );
}
