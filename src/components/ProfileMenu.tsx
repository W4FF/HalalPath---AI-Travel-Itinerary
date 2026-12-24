import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Clock3, Globe, LogOut, MapPin, Trash2, UserRound, X } from 'lucide-react';
import { AuthUser } from '../types/auth';
import { SavedTrip } from '../types';
import { updateAvatar } from '../utils/authService';
import { normalizeApiBaseUrl } from '../utils/apiConfig';
import './ProfileMenu.css';

interface ProfileMenuProps {
  user: AuthUser;
  savedTrips: SavedTrip[];
  onUserUpdated: (user: AuthUser) => void;
  onOpenSavedTrip: (trip: SavedTrip) => void;
  onDeleteSavedTrip: (tripId: string) => void;
  onSignOut: () => void;
}

const MAX_SOURCE_IMAGE_BYTES = 10 * 1024 * 1024;
const MAX_AVATAR_DATA_URL_BYTES = 512 * 1024;

async function compressAvatar(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Choose a JPEG, PNG, or WebP image.');
  }
  if (file.size > MAX_SOURCE_IMAGE_BYTES) {
    throw new Error('Choose an image smaller than 10 MB.');
  }

  const image = await createImageBitmap(file);
  try {
    const maxSide = 512;
    const scale = Math.min(1, maxSide / Math.max(image.width, image.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(image.width * scale));
    canvas.height = Math.max(1, Math.round(image.height * scale));
    const context = canvas.getContext('2d');
    if (!context) throw new Error('Image processing is unavailable in this browser.');

    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.82, 0.7, 0.58, 0.46]) {
      const avatar = canvas.toDataURL('image/jpeg', quality);
      if (new Blob([avatar]).size <= MAX_AVATAR_DATA_URL_BYTES) return avatar;
    }
    throw new Error('This image could not be compressed enough. Choose a smaller image.');
  } finally {
    image.close();
  }
}

export default function ProfileMenu({
  user,
  savedTrips,
  onUserUpdated,
  onOpenSavedTrip,
  onDeleteSavedTrip,
  onSignOut,
}: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState('');
  const [serverUrl, setServerUrl] = useState(() => localStorage.getItem('API_BASE_URL') || '');
  const [showServerInput, setShowServerInput] = useState(false);
  const [serverSavedMsg, setServerSavedMsg] = useState('');
  const menuRef = useRef<HTMLDivElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const uploadRef = useRef<HTMLInputElement>(null);

  const handleSaveServerUrl = () => {
    const trimmed = serverUrl.trim();
    setError('');
    try {
      if (trimmed) {
        const normalizedUrl = normalizeApiBaseUrl(trimmed);
        localStorage.setItem('API_BASE_URL', normalizedUrl);
        setServerUrl(normalizedUrl);
        setServerSavedMsg('Server URL saved. Reload the app to reconnect.');
      } else {
        localStorage.removeItem('API_BASE_URL');
        setServerSavedMsg('Reset to default. Reload the app to reconnect.');
      }
      setTimeout(() => setServerSavedMsg(''), 3000);
    } catch (saveError) {
      setServerSavedMsg('');
      setError(saveError instanceof Error ? saveError.message : 'Enter a valid backend server URL.');
    }
  };

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (
        event.target instanceof Node
        && !menuRef.current?.contains(event.target)
        && !dialogRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isOpen]);

  const handleAvatarChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    setError('');
    setIsUploading(true);
    try {
      onUserUpdated(await updateAvatar(await compressAvatar(file)));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The profile photo could not be saved.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleRemoveAvatar = async () => {
    setError('');
    setIsUploading(true);
    try {
      onUserUpdated(await updateAvatar(null));
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The profile photo could not be removed.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="profile-menu" ref={menuRef}>
      <button
        type="button"
        className="app-icon-button profile-menu__trigger"
        aria-label="Open profile menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {user.avatarDataUrl
          ? <img className="profile-menu__trigger-image" src={user.avatarDataUrl} alt="" />
          : <UserRound className="app-icon" />}
      </button>
      {isOpen && createPortal(
        <div className="profile-menu__backdrop" onClick={() => setIsOpen(false)}>
          <section
            ref={dialogRef}
            className="profile-menu__dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="profile-menu-title"
            onClick={(event) => event.stopPropagation()}
          >
            <header className="profile-menu__dialog-header">
              <div className="profile-menu__identity">
                <span className="profile-menu__avatar">
                  {user.avatarDataUrl
                    ? <img src={user.avatarDataUrl} alt="" />
                    : user.username.slice(0, 1).toUpperCase()}
                </span>
                <span className="profile-menu__details">
                  <strong id="profile-menu-title">{user.username}</strong>
                  <span>{user.email}</span>
                </span>
              </div>
              <button type="button" className="profile-menu__close" aria-label="Close profile" onClick={() => setIsOpen(false)}>
                <X aria-hidden="true" />
              </button>
            </header>

            <section className="profile-menu__trips" aria-labelledby="profile-menu-trips-title">
              <div className="profile-menu__trips-heading">
                <div>
                  <h2 id="profile-menu-trips-title">Saved trips</h2>
                  <p>Your saved itineraries are ready whenever you are.</p>
                </div>
                <span>{savedTrips.length}</span>
              </div>
              {savedTrips.length === 0 ? (
                <p className="profile-menu__empty">No saved trips yet. Save your itinerary to find it here.</p>
              ) : (
                <div className="profile-menu__trip-list">
                  {savedTrips.map((trip) => (
                    <article className="profile-menu__trip" key={trip.id}>
                      <button
                        type="button"
                        className="profile-menu__trip-open"
                        onClick={() => onOpenSavedTrip(trip)}
                      >
                        <strong>{trip.destination || 'Japan trip'}</strong>
                        <span><MapPin aria-hidden="true" /> {trip.dayCount} {trip.dayCount === 1 ? 'day' : 'days'} · {trip.activities.length} {trip.activities.length === 1 ? 'stop' : 'stops'}</span>
                        <span><Clock3 aria-hidden="true" /> Saved {new Date(trip.savedAt).toLocaleDateString()}</span>
                      </button>
                      <button
                        type="button"
                        className="profile-menu__trip-delete"
                        aria-label={`Delete saved trip to ${trip.destination || 'Japan'}`}
                        onClick={() => {
                          if (window.confirm(`Delete the saved trip to ${trip.destination || 'Japan'}?`)) {
                            onDeleteSavedTrip(trip.id);
                          }
                        }}
                      >
                        <Trash2 aria-hidden="true" />
                      </button>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <input
              ref={uploadRef}
              className="profile-menu__file-input"
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(event) => { void handleAvatarChange(event); }}
            />
            <button
              type="button"
              className="profile-menu__action"
              disabled={isUploading}
              onClick={() => uploadRef.current?.click()}
            >
              <Camera aria-hidden="true" />
              {isUploading ? 'Saving…' : user.avatarDataUrl ? 'Change photo' : 'Add profile photo'}
            </button>
            {user.avatarDataUrl && (
              <button
                type="button"
                className="profile-menu__action profile-menu__action--remove"
                disabled={isUploading}
                onClick={() => { void handleRemoveAvatar(); }}
              >
                <Trash2 aria-hidden="true" />
                Remove photo
              </button>
            )}
            <button
              type="button"
              className="profile-menu__action"
              onClick={() => setShowServerInput((v) => !v)}
            >
              <Globe aria-hidden="true" />
              Server Connection Settings
            </button>
            {showServerInput && (
              <div className="profile-menu__server-box">
                <label className="profile-menu__server-label">
                  Backend Server URL (for 4G / remote Wi-Fi)
                </label>
                <div className="profile-menu__server-controls">
                  <input
                    type="url"
                    value={serverUrl}
                    placeholder="https://your-server.onrender.com"
                    onChange={(e) => setServerUrl(e.target.value)}
                    className="profile-menu__server-input"
                  />
                  <button
                    type="button"
                    onClick={handleSaveServerUrl}
                    className="profile-menu__server-save"
                  >
                    Save
                  </button>
                </div>
                {serverSavedMsg && <p className="profile-menu__server-msg">{serverSavedMsg}</p>}
                <p className="profile-menu__server-help">
                  For the installed phone app, enter the public HTTPS URL of the HalalPath backend server (not a static website URL). This enables AI Chat, Auth, and Google Places.
                </p>
              </div>
            )}
            {error && <p className="profile-menu__error" role="alert">{error}</p>}
            <button type="button" className="profile-menu__sign-out" onClick={onSignOut}>
              <LogOut aria-hidden="true" />
              Sign out
            </button>
          </section>
        </div>,
        document.body,
      )}
    </div>
  );
}
