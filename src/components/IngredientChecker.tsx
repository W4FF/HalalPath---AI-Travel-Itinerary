import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import './IngredientChecker.css';
import { AlertTriangle, Camera, CheckCircle2, CircleHelp, ImageUp, Leaf, LoaderCircle, ScanLine, ShieldAlert, Sparkles } from 'lucide-react';

type IngredientStatus = 'halal' | 'shubhah' | 'haram';

interface IngredientResult {
  name: string;
  status: IngredientStatus;
  explanation: string;
}

const haramPatterns = [
  /\b(pork|pig|swine|lard|bacon|ham)\b/i,
  /豚肉|豚|ポーク|ラード|ハム|ベーコン/i,
  /\b(alcohol|ethanol|wine|beer|rum|brandy|vodka|whisky|whiskey|gin|sake|mirin)\b/i,
  /酒|酒精|清酒|味醂|みりん|アルコール|洋酒|醸造調味料/i,
];

const uncertainPatterns = [
  /\b(gelatin|gelatine|e441)\b/i,
  /ゼラチン|E441/i,
  /\b(e471|mono\s*[- ]?and\s*[- ]?diglycerides|monoglycerides|diglycerides)\b/i,
  /E471|乳化剤|ショートニング/i,
  /\b(glycerin|glycerine|glycerol|enzymes?|rennet|whey|collagen|animal|meat|chicken|beef|lamb|mutton|tallow)\b/i,
  /肉|牛肉|鶏肉|チキン|ビーフ|コラーゲン|乳清/i,
  /\b(carmine|cochineal|shellac)\b/i,
  /コチニール|ラック色素/i,
];

const plantPatterns = [
  /\b(plant[- ]based|vegetable|fruit|vegan|water|salt|sugar|glucose|fructose|corn|wheat|rice|oats?|soy|soya|beans?|peas?|potato|tomato|onion|garlic|cocoa|cacao|chocolate|herbs?|spices?|starch|pectin|cellulose|olive oil|sunflower oil|palm oil|canola oil|rapeseed oil|coconut oil|citric acid|baking soda|yeast)\b/i,
  /米|小麦粉|砂糖|塩|大豆|植物油脂|抹茶|澱粉|果汁|茶/i,
];

function classifyIngredient(name: string): IngredientResult {
  if (haramPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'haram',
      explanation: 'Flagged for impermissible contents such as Pork (豚肉), Lard (ラード), or Alcohol/Mirin (酒/みりん).',
    };
  }

  if (uncertainPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'shubhah',
      explanation: 'Source is uncertain (e.g., Gelatin ゼラチン, Shortening ショートニング, or E-471). Verify certification or origin.',
    };
  }

  if (plantPatterns.some((pattern) => pattern.test(name))) {
    return {
      name,
      status: 'halal',
      explanation: 'Appears to be plant-based or standard ingredient (Rice 米, Flour 小麦粉, Tea 抹茶).',
    };
  }

  return {
    name,
    status: 'shubhah',
    explanation: 'Unrecognized term. Verify with manufacturer or halal scanner guide.',
  };
}

const statusLabels: Record<IngredientStatus, string> = {
  halal: 'Likely Halal',
  shubhah: 'Shubhah — Check Source',
  haram: 'Haram Ingredient Flagged',
};

const statusIcons = {
  halal: CheckCircle2,
  shubhah: CircleHelp,
  haram: ShieldAlert,
};

interface SamplePreset {
  title: string;
  emoji: string;
  rawText: string;
}

const SAMPLE_JAPANESE_PRESETS: SamplePreset[] = [
  {
    title: 'Instant Ramen Pack',
    emoji: '🍜',
    rawText: '小麦粉, 豚肉, ポークエキス, 醤油, アルコール, 食塩',
  },
  {
    title: 'Matcha Green Tea Biscuit',
    emoji: '🍵',
    rawText: '小麦粉, 砂糖, 抹茶, 植物油脂, 食塩',
  },
  {
    title: 'Rice Cracker Senbei',
    emoji: '🍡',
    rawText: '米, 醤油, 砂糖, 大豆, 植物油脂',
  },
  {
    title: 'Japanese Pastry',
    emoji: '🍰',
    rawText: '小麦粉, 砂糖, ゼラチン, ショートニング, 香料',
  },
];

export default function IngredientChecker() {
  const [scannedText, setScannedText] = useState('');
  const [results, setResults] = useState<IngredientResult[] | null>(null);
  const [error, setError] = useState('');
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
    setPhoto(selectedPhoto);
    setResults(null);
    setScanProgress(0);
  };

  const scanPhoto = async () => {
    if (!photo || isScanning) return;

    setError('');
    setIsScanning(true);
    setScanProgress(0);
    try {
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('jpn+eng', 1, {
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
          setError('No label text detected. Take a clearer, well-lit photo of the Japanese ingredient label.');
          return;
        }

        setScannedText(recognizedText);
        analyzeText(recognizedText);
      } finally {
        await worker.terminate();
      }
    } catch {
      setError('Could not scan photo. Take a clearer photo of the Japanese label or tap a sample item below.');
    } finally {
      setIsScanning(false);
    }
  };

  const analyzeText = (textToAnalyze: string) => {
    const items = textToAnalyze
      .split(/[,;\n、・]+/)
      .map((item) => item.trim().replace(/^(原材料名|成分|ingredients?|contains)\s*:\s*/i, '').trim())
      .filter(Boolean);

    if (items.length === 0) {
      setResults(null);
      setError('No recognized items found in label.');
      return;
    }

    setError('');
    setResults(items.map(classifyIngredient));
  };

  const handlePresetSelect = (preset: SamplePreset) => {
    setPhoto(null);
    setPhotoPreview('');
    setScannedText(preset.rawText);
    analyzeText(preset.rawText);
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
        <span className="ingredient-checker__eyebrow"><ScanLine aria-hidden="true" /> JAPAN CAMERA TRANSLATOR</span>
        <h2 id="ingredient-checker-title">Scan Japanese Food Label</h2>
        <p>Point your camera at Japanese packaging or snack ingredients for instant Halal/Haram verification.</p>
      </header>

      {/* CAMERA FIRST INSTANT SCAN CONTAINER */}
      <div className="ingredient-checker__scan-card">
        <div className="ingredient-checker__camera-actions">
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
          <button
            type="button"
            className="ingredient-checker__camera-main-button"
            onClick={() => cameraInputRef.current?.click()}
            disabled={isScanning}
          >
            <Camera className="w-6 h-6" aria-hidden="true" />
            <span>Open Camera & Scan Label</span>
          </button>
          <button
            type="button"
            className="ingredient-checker__upload-button"
            onClick={() => imageInputRef.current?.click()}
            disabled={isScanning}
          >
            <ImageUp className="w-4 h-4" aria-hidden="true" />
            <span>Choose Saved Photo</span>
          </button>
        </div>

        {photo && (
          <div className="ingredient-checker__photo-preview-wrap">
            <img src={photoPreview} alt="Japanese food label preview" className="ingredient-checker__preview-img" />
            <button
              type="button"
              className="ingredient-checker__scan-now-button"
              onClick={() => void scanPhoto()}
              disabled={isScanning}
            >
              {isScanning ? <LoaderCircle className="animate-spin w-4 h-4" /> : <ScanLine className="w-4 h-4" />}
              {isScanning ? `Translating Label ${scanProgress}%…` : 'Instant Translate Label'}
            </button>
          </div>
        )}

        {/* 1-TAP SAMPLE JAPANESE SNACK PRESETS */}
        <div className="ingredient-checker__presets-wrap">
          <span className="ingredient-checker__presets-label">
            <Sparkles className="w-3.5 h-3.5 text-[#d92638] inline mr-1" />
            Or tap a Japanese sample product to test:
          </span>
          <div className="ingredient-checker__presets-grid">
            {SAMPLE_JAPANESE_PRESETS.map((preset) => (
              <button
                key={preset.title}
                type="button"
                className="ingredient-checker__preset-chip"
                onClick={() => handlePresetSelect(preset)}
              >
                <span>{preset.emoji}</span>
                <strong>{preset.title}</strong>
              </button>
            ))}
          </div>
        </div>
      </div>

      {error && <p className="ingredient-checker__error" role="alert">{error}</p>}

      {/* CLASSIFICATION RESULTS DISPLAY */}
      {results && overallStatus && (
        <section className={`ingredient-checker__results ingredient-checker__results--${overallStatus}`} aria-live="polite">
          <div className="ingredient-checker__summary">
            {(() => {
              const SummaryIcon = statusIcons[overallStatus];
              return <SummaryIcon aria-hidden="true" />;
            })()}
            <div>
              <span>Label Translation Summary</span>
              <h3>{statusLabels[overallStatus]}</h3>
            </div>
          </div>

          <div className="ingredient-checker__scanned-text-box">
            <strong>Detected Ingredients:</strong>
            <p>{scannedText}</p>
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

      {/* VERIFICATION GUIDE KEY */}
      <div className="ingredient-checker__key" aria-label="Classification guide">
        <article className="ingredient-checker__key-card ingredient-checker__key-card--halal">
          <Leaf aria-hidden="true" />
          <div><h3>Likely Halal</h3><p>Plant-based items (Rice 米, Flour 小麦粉, Tea 抹茶).</p></div>
        </article>
        <article className="ingredient-checker__key-card ingredient-checker__key-card--shubhah">
          <CircleHelp aria-hidden="true" />
          <div><h3>Shubhah</h3><p>Check source (Gelatin ゼラチン, Shortening ショートニング, E471).</p></div>
        </article>
        <article className="ingredient-checker__key-card ingredient-checker__key-card--haram">
          <ShieldAlert aria-hidden="true" />
          <div><h3>Haram Flagged</h3><p>Pork (豚肉), Lard (ラード), Alcohol / Mirin (酒 / みりん).</p></div>
        </article>
      </div>

      <aside className="ingredient-checker__disclaimer">
        <AlertTriangle aria-hidden="true" />
        <p><strong>Traveler Safety Note:</strong> OCR translation and keyword matching assist travelers in Japan. When uncertain, look for official Japan Halal Association certificates or verify with manufacturers.</p>
      </aside>
    </section>
  );
}
