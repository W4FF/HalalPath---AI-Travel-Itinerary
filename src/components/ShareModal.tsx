import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import './ShareModal.css';
import { X, Calendar, Download, Link, Check, MessageSquare, Send, Mail } from 'lucide-react';
import { Activity, BudgetPlan, Expense, TransitOrigin } from '../types';
import { formatTripDate } from '../utils/itineraryDate';
import { createItineraryExport, downloadItineraryFile, ImportedItineraryMetadata, sanitizeItineraryFileName } from '../utils/itineraryExport';
import { getApiUrl } from '../utils/apiConfig';
import {
  createEmailShareUrl,
  createItineraryShareMessage,
  createSharedBudgetSummary,
  createTelegramShareUrl,
  createWhatsAppShareUrl,
  ItineraryShareSnapshot,
} from '../utils/itineraryShare';
import ItineraryImport from './ItineraryImport';

interface ShareModalProps {
  onClose: () => void;
  destination: string;
  startDate: string;
  endDate: string;
  activities: Activity[];
  transitOrigins: Record<number, TransitOrigin>;
  plannedBudget: BudgetPlan;
  expenses: Expense[];
  onImportFile: (
    activities: Activity[],
    tripStartDate: string,
    costHandling: 'planned' | 'spent',
    metadata?: ImportedItineraryMetadata,
  ) => void;
}

export default function ShareModal({
  onClose,
  destination,
  startDate,
  endDate,
  activities,
  transitOrigins,
  plannedBudget,
  expenses,
  onImportFile,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [shareUrl, setShareUrl] = useState('');
  const [shareError, setShareError] = useState('');
  const [isCreatingShare, setIsCreatingShare] = useState(false);
  const [fileName, setFileName] = useState(`${destination || 'Japan'}-itinerary`);
  const [importKey, setImportKey] = useState(0);
  const shareRequest = useRef<Promise<string> | null>(null);

  const snapshot = useMemo<ItineraryShareSnapshot>(() => ({
    destination: destination || 'Japan',
    startDate,
    endDate,
    activities,
    transitOrigins,
    budget: createSharedBudgetSummary(plannedBudget, expenses),
  }), [destination, startDate, endDate, activities, transitOrigins, plannedBudget, expenses]);

  const createShareLink = useCallback((): Promise<string> => {
    if (shareUrl) return Promise.resolve(shareUrl);
    if (shareRequest.current) return shareRequest.current;

    setIsCreatingShare(true);
    setShareError('');
    const request = fetch(getApiUrl('/api/itinerary-shares'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(snapshot),
    }).then(async (response) => {
      let result: unknown;
      try {
        result = await response.json();
      } catch {
        throw new Error('The share service returned an invalid response.');
      }
      if (!response.ok) {
        const message = typeof result === 'object' && result !== null && 'error' in result
          ? String(result.error)
          : 'The share link could not be created.';
        throw new Error(message);
      }
      if (
        typeof result !== 'object'
        || result === null
        || !('id' in result)
        || typeof result.id !== 'string'
        || !/^[A-Za-z0-9_-]{43}$/.test(result.id)
      ) {
        throw new Error('The share service returned an invalid link.');
      }
      const apiOrigin = new URL(getApiUrl('/api/itinerary-shares'), window.location.href).origin;
      return new URL(`/share/${result.id}`, apiOrigin).toString();
    });

    shareRequest.current = request;
    request.then(
      (url) => setShareUrl(url),
      (error: unknown) => {
        shareRequest.current = null;
        setShareError(error instanceof Error ? error.message : 'The share link could not be created.');
      },
    ).finally(() => setIsCreatingShare(false));
    return request;
  }, [shareUrl, snapshot]);

  useEffect(() => {
    void createShareLink().catch(() => undefined);
  }, [createShareLink]);

  const handleCopyLink = async () => {
    setShareError('');
    try {
      const url = shareUrl || await createShareLink();
      if (!navigator.clipboard?.writeText) {
        throw new Error('Copying links is not supported in this browser.');
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch (error) {
      setShareError(error instanceof Error ? error.message : 'The share link could not be copied.');
    }
  };

  const handleDownload = () => {
    const data = createItineraryExport(fileName.trim(), destination, startDate, endDate, activities, transitOrigins);
    downloadItineraryFile(data, sanitizeItineraryFileName(fileName));
  };

  const handleImport = (
    importedActivities: Activity[],
    importedStartDate: string,
    costHandling: 'planned' | 'spent',
    metadata?: ImportedItineraryMetadata,
  ) => {
    onImportFile(importedActivities, importedStartDate, costHandling, metadata);
    setImportKey((current) => current + 1);
    onClose();
  };

  return (
    <div className="share-modal">
      {/* Main card box */}
      <div className="share-modal__card">
        {/* Header */}
        <header className="share-modal__header">
          <h2 className="share-modal__title">Share Itinerary</h2>
          <button
            onClick={onClose}
            className="share-modal__close"
            aria-label="Close modal"
          >
            <X className="share-modal__icon" />
          </button>
        </header>

        {/* Content area */}
        <div className="share-modal__content">
          {/* Itinerary Preview Card */}
          <section className="share-modal__preview">
            <div className="share-modal__preview-image-frame">
              <img
                src="https://lh3.googleusercontent.com/aida-public/AB6AXuBglyMR0DMEDblpS-LSN5lwf9e5PvJBgEL_aPrVvUVkcQ1UOQ4kNFa2QKOYApKnLHa7lL6hMN1HVCr3GvpR0EfdGAQw8_vSMCFRuNIHzpQThH7QcrXd_wf3F3n8oJIrVFQgmCpJTcKeDPnYNr4RSrKXjGec3T16XADV7Ar6sI4qWgKCnkwWyk6PDUSZqFuet0XtSoVeAiqItsYL6SKJ3Vc1lcVx4jAswFumTzm1Pyvr4OQ--brFQ-4Ht37p8mIdKQXyGdd_xq7RBx-1"
                alt="Osaka Castle spring preview"
                className="share-modal__preview-image"
              />
            </div>
            <div className="share-modal__preview-details">
              <h3 className="share-modal__preview-name">{destination || 'Japan'} Itinerary</h3>
              <p className="share-modal__preview-dates">
                <Calendar className="share-modal__calendar-icon" />
                {formatTripDate(startDate)} - {formatTripDate(endDate)} · {activities.length} {activities.length === 1 ? 'stop' : 'stops'}
              </p>
            </div>
          </section>

          <section className="share-modal__section">
            <h4 className="share-modal__section-title">Download itinerary</h4>
            <label className="share-modal__filename">
              File name
              <input
                value={fileName}
                maxLength={100}
                onChange={(event) => setFileName(event.target.value)}
                placeholder="Japan-itinerary"
              />
            </label>
            <button type="button" className="share-modal__download-button" onClick={handleDownload}>
              <Download aria-hidden="true" /> Download JSON file
            </button>
            <p className="share-modal__download-note">Includes dates, destinations, activities, times, notes, prices, and transit details.</p>
          </section>

          <ItineraryImport
            key={importKey}
            currentTripStartDate={startDate}
            onImport={handleImport}
          />

          <section className="share-modal__section">
            <h4 className="share-modal__section-title">Share via</h4>
            <div className="share-modal__share-options">
              <a
                className="share-modal__share-button"
                href={shareUrl ? createWhatsAppShareUrl(createItineraryShareMessage(snapshot), shareUrl) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!shareUrl}
                onClick={(event) => { if (!shareUrl) event.preventDefault(); }}
              >
                <div className="share-modal__share-icon-frame share-modal__share-icon-frame--whatsapp">
                  <MessageSquare className="share-modal__share-icon share-modal__share-icon--filled" />
                </div>
                <span className="share-modal__share-label">WhatsApp</span>
              </a>

              <a
                className="share-modal__share-button"
                href={shareUrl ? createTelegramShareUrl(createItineraryShareMessage(snapshot), shareUrl) : undefined}
                target="_blank"
                rel="noopener noreferrer"
                aria-disabled={!shareUrl}
                onClick={(event) => { if (!shareUrl) event.preventDefault(); }}
              >
                <div className="share-modal__share-icon-frame share-modal__share-icon-frame--telegram">
                  <Send className="share-modal__share-icon share-modal__share-icon--filled" />
                </div>
                <span className="share-modal__share-label">Telegram</span>
              </a>

              <a
                className="share-modal__share-button"
                href={shareUrl ? createEmailShareUrl(createItineraryShareMessage(snapshot), shareUrl, snapshot.destination) : undefined}
                aria-disabled={!shareUrl}
                onClick={(event) => { if (!shareUrl) event.preventDefault(); }}
              >
                <div className="share-modal__share-icon-frame share-modal__share-icon-frame--email">
                  <Mail className="share-modal__share-icon" />
                </div>
                <span className="share-modal__share-label">Email</span>
              </a>
            </div>
            {isCreatingShare && <p className="share-modal__share-status" role="status">Creating your read-only snapshot link…</p>}
            {shareError && (
              <div className="share-modal__share-error" role="alert">
                <span>{shareError}</span>
                <button type="button" onClick={() => { void createShareLink().catch(() => undefined); }}>Try again</button>
              </div>
            )}
          </section>

          <section className="share-modal__section">
            <h4 className="share-modal__section-title">Copy Link</h4>
            <div className="share-modal__link-control">
              <div className="share-modal__link-icon-wrap">
                <Link className="share-modal__link-icon" />
              </div>
              <input
                className="share-modal__link-input"
                readOnly
                type="text"
                value={shareUrl}
                placeholder={isCreatingShare ? 'Preparing your share link…' : 'Share link will appear here'}
                aria-label="Share link"
              />
              <button
                type="button"
                onClick={handleCopyLink}
                disabled={!shareUrl}
                className={`share-modal__copy-button ${copied ? 'share-modal__copy-button--copied' : 'share-modal__copy-button--ready'}`}
              >
                {copied ? (
                  <>
                    <Check className="share-modal__copy-icon" /> Copied
                  </>
                ) : (
                  'Copy'
                )}
              </button>
            </div>
          </section>

          <p className="share-modal__share-note">
            Anyone with the link can view this read-only itinerary and its planned and spent budget summary. Individual expenses are not shared.
          </p>
        </div>
      </div>
    </div>
  );
}
