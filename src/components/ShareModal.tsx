import React, { useState } from 'react';
import './ShareModal.css';
import { X, Calendar, Link, Check, Users, MessageSquare, Send, Mail } from 'lucide-react';

interface ShareModalProps {
  onClose: () => void;
}

export default function ShareModal({ onClose }: ShareModalProps) {
  const [copied, setCopied] = useState(false);
  const [allowEdit, setAllowEdit] = useState(false);

  const handleCopyLink = () => {
    setCopied(true);
    navigator.clipboard?.writeText('https://halalpath.com/i/osk-8xj9');
    setTimeout(() => setCopied(false), 2000);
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
              <h3 className="share-modal__preview-name">6 Days in Osaka</h3>
              <p className="share-modal__preview-dates">
                <Calendar className="share-modal__calendar-icon" />
                Oct 12 - Oct 17, 2023
              </p>
            </div>
          </section>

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
