import { useEffect, useRef, useState } from 'react';
import { LogOut, UserRound } from 'lucide-react';
import { AuthUser } from '../types/auth';
import './ProfileMenu.css';

interface ProfileMenuProps {
  user: AuthUser;
  onSignOut: () => void;
}

export default function ProfileMenu({ user, onSignOut }: ProfileMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) return undefined;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (event.target instanceof Node && !menuRef.current?.contains(event.target)) {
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

  return (
    <div className="profile-menu" ref={menuRef}>
      <button
        type="button"
        className="app-icon-button profile-menu__trigger"
        aria-label="Open profile menu"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        <UserRound className="app-icon" />
      </button>
      {isOpen && (
        <div className="profile-menu__panel">
          <div className="profile-menu__identity">
            <span className="profile-menu__avatar">{user.username.slice(0, 1).toUpperCase()}</span>
            <span className="profile-menu__details">
              <strong>{user.username}</strong>
              <span>{user.email}</span>
            </span>
          </div>
          <button type="button" className="profile-menu__sign-out" onClick={onSignOut}>
            <LogOut aria-hidden="true" />
            Sign out
          </button>
        </div>
      )}
    </div>
  );
}
