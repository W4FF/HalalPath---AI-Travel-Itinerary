import React, { useState } from 'react';
import { Activity } from '../types';
import { requestAiItineraryImport } from '../utils/aiService';
import { formatTripDate, getTodayDateString, isDateString } from '../utils/itineraryDate';
import './ItineraryImport.css';

type ImportCostHandling = 'planned' | 'spent';

interface ItineraryImportProps {
  currentTripStartDate: string;
  onImport: (activities: Activity[], tripStartDate: string, costHandling: ImportCostHandling) => void;
}

interface ImportedActivity extends Omit<Activity, 'id'> {
  id?: string;
}

const MAX_FILE_SIZE = 10 * 1024 * 1024;
const MAX_EXTRACTED_CHARACTERS = 12_000;

async function extractFileText(file: File): Promise<string> {
  const extension = file.name.split('.').pop()?.toLowerCase();
  if (!['csv', 'xlsx', 'pdf', 'docx', 'json'].includes(extension ?? '')) {
    throw new Error('Choose a CSV, XLSX, PDF, DOCX, or JSON file.');
  }
  if (file.size > MAX_FILE_SIZE) {
    throw new Error('Files must be 10 MB or smaller.');
  }

  if (extension === 'csv') return file.text();

  if (extension === 'json') {
    try {
      return JSON.stringify(JSON.parse(await file.text()), null, 2);
    } catch {
      throw new Error('The selected JSON file is not valid JSON.');
    }
  }

  if (extension === 'xlsx') {
    const { default: readXlsxFile } = await import('read-excel-file/browser');
    const sheets = await readXlsxFile(file);
    return sheets.map((sheet) => [
      `Sheet: ${sheet.sheet}`,
      ...sheet.data.map((row) => row.map((cell) => {
        if (cell instanceof Date) return cell.toISOString().slice(0, 10);
        return cell === null ? '' : String(cell);
      }).join('\t')),
    ].join('\n')).join('\n\n');
  }

  if (extension === 'docx') {
    const mammoth = await import('mammoth');
    const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
    return result.value;
  }

  const [pdfjsLib, pdfWorker] = await Promise.all([
    import('pdfjs-dist'),
    import('pdfjs-dist/build/pdf.worker.min.mjs?url'),
  ]);
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker.default;
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const pdf = await loadingTask.promise;
  if (pdf.numPages > 100) {
    await loadingTask.destroy();
    throw new Error('PDF files must have 100 pages or fewer.');
  }
  const pages: string[] = [];
  try {
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      pages.push(content.items
        .map((item) => {
          if (!('str' in item) || !item.str.trim()) return '';
          return `${item.str}${'hasEOL' in item && item.hasEOL ? '\n' : ' '}`;
        })
        .join('')
        .replace(/[ \t]+\n/g, '\n')
        .trim());
    }
  } finally {
    await loadingTask.destroy();
  }
  return pages.join('\n');
}

export default function ItineraryImport({
  currentTripStartDate,
  onImport,
}: ItineraryImportProps) {
  const [fileName, setFileName] = useState('');
  const [extractedText, setExtractedText] = useState('');
  const [isReadingFile, setIsReadingFile] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [error, setError] = useState('');
  const [consentGiven, setConsentGiven] = useState(false);
  const [previewActivities, setPreviewActivities] = useState<ImportedActivity[]>([]);
  const [tripStartDate, setTripStartDate] = useState(currentTripStartDate);
  const [costHandling, setCostHandling] = useState<ImportCostHandling>('planned');

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setError('');
    setPreviewActivities([]);
    setConsentGiven(false);
    setExtractedText('');
    setFileName('');
    if (!file) return;

    setIsReadingFile(true);
    try {
      const text = (await extractFileText(file)).trim();
      if (!text) {
        throw new Error('No readable text was found. Scanned or image-only PDFs are not supported yet.');
      }
      if (text.length > MAX_EXTRACTED_CHARACTERS) {
        throw new Error('This file contains too much text. Shorten it to 12,000 characters or fewer and try again.');
      }
      setExtractedText(text);
      setFileName(file.name);
    } catch (readError) {
      setError(readError instanceof Error ? readError.message : 'The selected file could not be read.');
    } finally {
      setIsReadingFile(false);
      event.target.value = '';
    }
  };

  const handleParseFile = async () => {
    if (!consentGiven || !extractedText) return;
    setIsParsing(true);
    setError('');
    try {
      const result = await requestAiItineraryImport(extractedText);
      const detectedStartDate = result.tripStartDate && isDateString(result.tripStartDate)
        ? result.tripStartDate
        : currentTripStartDate || getTodayDateString();
      setTripStartDate(detectedStartDate);
      setPreviewActivities(result.activities.map((activity, index) => ({
        ...activity,
        id: `import-${Date.now()}-${index}`,
      })));
    } catch (parseError) {
      setError(parseError instanceof Error ? parseError.message : 'The itinerary could not be read.');
    } finally {
      setIsParsing(false);
    }
  };

  const handleImport = () => {
    if (
      previewActivities.length === 0
      || !isDateString(tripStartDate)
      || previewActivities.some((activity) =>
        !Number.isInteger(activity.dayNumber)
        || (activity.dayNumber ?? 0) < 1
        || (activity.dayNumber ?? 0) > 365
      )
    ) {
      setError('Review the imported activities and choose a valid trip start date.');
      return;
    }
    onImport(
      previewActivities.map((activity, index) => ({
        ...activity,
        id: activity.id ?? `import-${Date.now()}-${index}`,
      })),
      tripStartDate,
      costHandling,
    );
  };

  const estimatedTotal = previewActivities.reduce((sum, activity) => sum + activity.costAmount, 0);

  return (
    <section className="itinerary-import">
      <div className="itinerary-import__heading">
        <div>
          <h3>Import an existing itinerary</h3>
          <p>Read your places, schedule, route notes, and listed prices from a file.</p>
        </div>
        <label className="itinerary-import__file-button">
          {isReadingFile ? 'Reading file…' : 'Choose file'}
          <input
            type="file"
            accept=".csv,.xlsx,.pdf,.docx,.json"
            onChange={handleFileChange}
            disabled={isReadingFile || isParsing}
          />
        </label>
      </div>
      {fileName && (
        <>
          <p className="itinerary-import__filename">{fileName} · ready to review</p>
          <label className="itinerary-import__consent">
            <input
              type="checkbox"
              checked={consentGiven}
              onChange={(event) => setConsentGiven(event.target.checked)}
            />
            <span>
              I agree to send the extracted text from this file to the configured Gemini AI service to identify itinerary details. The original file stays in this browser; scanned PDF images are not sent.
            </span>
          </label>
          <button
            type="button"
            className="itinerary-import__parse-button"
            onClick={handleParseFile}
            disabled={!consentGiven || isParsing}
          >
            {isParsing ? 'Reading itinerary…' : 'Preview itinerary'}
          </button>
        </>
      )}
      {error && <p className="itinerary-import__error" role="alert">{error}</p>}
      {previewActivities.length > 0 && (
        <div className="itinerary-import__preview">
          <div className="itinerary-import__summary">
            <strong>{previewActivities.length} stops found</strong>
            <span>Listed costs total ¥{estimatedTotal.toLocaleString()}</span>
          </div>
          <label>
            Trip start date
            <input
              type="date"
              value={tripStartDate}
              onChange={(event) => setTripStartDate(event.target.value)}
            />
          </label>
          <fieldset>
            <legend>How should listed prices be recorded?</legend>
            <label>
              <input
                type="radio"
                name="import-cost-handling"
                checked={costHandling === 'planned'}
                onChange={() => setCostHandling('planned')}
              />
              Planned costs — keep them as itinerary estimates and update category limits if needed
            </label>
            <label>
              <input
                type="radio"
                name="import-cost-handling"
                checked={costHandling === 'spent'}
                onChange={() => setCostHandling('spent')}
              />
              Already spent — add listed prices to my expense tracker
            </label>
          </fieldset>
          <ul className="itinerary-import__stops">
            {previewActivities.map((activity, index) => (
              <li key={activity.id ?? `${activity.title}-${index}`}>
                <span>Day {activity.dayNumber}: {activity.title}</span>
                <span>{activity.costAmount > 0 ? `¥${activity.costAmount.toLocaleString()}` : activity.costLabel}</span>
              </li>
            ))}
          </ul>
          <p className="itinerary-import__replace-note">
            Importing replaces the current itinerary and preserves existing expenses. Already-spent prices are appended, so importing the same file again may duplicate those expenses.
          </p>
          <button type="button" className="itinerary-import__confirm" onClick={handleImport}>
            Import itinerary and open budget
          </button>
          {isDateString(tripStartDate) && (
            <p className="itinerary-import__date-note">The trip starts {formatTripDate(tripStartDate)}. You can change it above.</p>
          )}
        </div>
      )}
    </section>
  );
}
