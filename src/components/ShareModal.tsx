import React, { useState } from 'react';
import './ShareModal.css';
import { X, Calendar, Download, Link, Check, Users, MessageSquare, Send, Mail } from 'lucide-react';
import { Activity, TransitOrigin } from '../types';
import { formatTripDate } from '../utils/itineraryDate';
import { createItineraryExport, downloadItineraryFile, ImportedItineraryMetadata, sanitizeItineraryFileName } from '../utils/itineraryExport';
import ItineraryImport from './ItineraryImport';

interface ShareModalProps {
  onClose: () => void;
  destination: string;
  startDate: string;
  endDate: string;
  activities: Activity[];
  transitOrigins: Record<number, TransitOrigin>;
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
  onImportFile,
}: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [allowEdit, setAllowEdit] = useState(false);
  const [fileName, setFileName] = useState(`${destination || 'Japan'}-itinerary`);
  const [importKey, setImportKey] = useState(0);

  const handleCopyLink = () => {
    setCopied(true);
    void navigator.clipboard?.writeText(window.location.href);
    setTimeout(() => setCopied(false), 2000);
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

          {/* Share Grid */}
          <section className="share-modal__section">
            <h4 className="share-modal__section-title">
              Share via
            </h4>
            <div className="share-modal__share-options">
              {/* WhatsApp */}
              <button className="share-modal__share-button">
                <div className="share-modal__share-icon-frame share-modal__share-icon-frame--whatsapp">
                  <MessageSquare className="share-modal__share-icon share-modal__share-icon--filled" />
                </div>
                <span className="share-modal__share-label">WhatsApp</span>
              </button>

              {/* Telegram */}
              <button className="share-modal__share-button">
                <div className="share-modal__share-icon-frame share-modal__share-icon-frame--telegram">
                  <Send className="share-modal__share-icon share-modal__share-icon--filled" />
                </div>
                <span className="share-modal__share-label">Telegram</span>
              </button>

              {/* Email */}
              <button className="share-modal__share-button">
                <div className="share-modal__share-icon-frame share-modal__share-icon-frame--email">
                  <Mail className="share-modal__share-icon" />
                </div>
                <span className="share-modal__share-label">Email</span>
              </button>
            </div>
          </section>

          {/* Copy link input */}
          <section className="share-modal__section">
            <h4 className="share-modal__section-title">
              Copy Link
            </h4>
            <div className="share-modal__link-control">
              <div className="share-modal__link-icon-wrap">
                <Link className="share-modal__link-icon" />
              </div>
              <input
                className="share-modal__link-input"
                readOnly
                type="text"
                value="https://halalpath.com/i/osk-8xj9"
              />
              <button
                onClick={handleCopyLink}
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

          {/* Collaboration setting box */}
          <section className="share-modal__collaboration">
            <div className="share-modal__collaboration-copy">
              <div className="share-modal__collaboration-title">
                <Users className="share-modal__users-icon" /> Allow others to edit
              </div>
              <p className="share-modal__collaboration-description">
                Anyone with link can modify schedule
              </p>
            </div>

            {/* Custom switch */}
            <label className="share-modal__switch">
              <input
                type="checkbox"
                checked={allowEdit}
                onChange={() => setAllowEdit(!allowEdit)}
                className="share-modal__switch-input"
              />
              <div className="share-modal__switch-track"></div>
            </label>
          </section>
        </div>
      </div>
    </div>
  );
}
