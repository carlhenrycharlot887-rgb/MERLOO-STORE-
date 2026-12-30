import React, { useState } from 'react';
import { Menu, MessageSquareText, ShieldCheck, ShoppingBag, User, X } from 'lucide-react';
import { AdminRole, AppView } from '../types';
import { MerlooLogo } from './MerlooLogo';

interface HeaderProps {
  logoUrl?: string;
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  cartCount: number;
  onOpenCart: () => void;
  isSignedIn: boolean;
  onOpenAuth: () => void;
  adminRole: AdminRole | null;
  unreadOrdersCount?: number;
  onOpenOrdersInbox?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  logoUrl,
  activeView,
  onNavigate,
  cartCount,
  onOpenCart,
  isSignedIn,
  onOpenAuth,
  adminRole,
  unreadOrdersCount = 0,
  onOpenOrdersInbox,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const go = (view: AppView) => {
    onNavigate(view);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-[#100F13]/95 backdrop-blur-md border-b border-white/8">
      <div className="max-w-[1380px] mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Brand mark */}
        <button
          type="button"
          onClick={() => go('home')}
          className="cursor-pointer focus:outline-none focus-visible:ring-1 focus-visible:ring-[#B58ABD] whitespace-nowrap shrink-0"
          aria-label="Accueil MERLOO STORE"
        >
          <MerlooLogo logoUrl={logoUrl} size="sm" showWordmark />
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-[#A39CA9]" aria-label="Navigation principale">
          <button
            type="button"
            onClick={() => go('home')}
            className={`cursor-pointer whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
              activeView === 'home'
                ? 'text-[#F6F4F8] border-[#B58ABD]'
                : 'border-transparent hover:text-[#F6F4F8]'
            }`}
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={() => go('catalog')}
            className={`cursor-pointer whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
              activeView === 'catalog' || activeView === 'product'
                ? 'text-[#F6F4F8] border-[#B58ABD]'
                : 'border-transparent hover:text-[#F6F4F8]'
            }`}
          >
            Catalogue
          </button>
          <button
            type="button"
            onClick={() => (isSignedIn ? go('profile') : onOpenAuth())}
            className={`cursor-pointer whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b ${
              activeView === 'profile'
                ? 'text-[#F6F4F8] border-[#B58ABD]'
                : 'border-transparent hover:text-[#F6F4F8]'
            }`}
          >
            Mon compte
          </button>
          {adminRole && (
            <button
              type="button"
              onClick={() => go('admin')}
              className={`cursor-pointer whitespace-nowrap shrink-0 pb-0.5 transition-colors border-b inline-flex items-center gap-1.5 ${
                activeView === 'admin'
                  ? 'text-[#B58ABD] border-[#B58ABD]'
                  : 'text-[#B58ABD]/90 border-transparent hover:text-[#C8A2CF]'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Administration
            </button>
          )}
        </nav>

        {/* Zone 3: Primary actions (Admin Messages, Profile, Cart, Mobile menu) */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {adminRole && onOpenOrdersInbox && (
            <button
              type="button"
              onClick={onOpenOrdersInbox}
              className="relative h-10 w-10 inline-flex items-center justify-center text-[#F6F4F8] hover:text-[#B58ABD] transition-colors cursor-pointer"
              aria-label={`Messages de commandes (${unreadOrdersCount} non lue${unreadOrdersCount > 1 ? 's' : ''})`}
              title="Messages de commandes reçues"
            >
              <MessageSquareText className="w-5 h-5" strokeWidth={1.6} />
              {unreadOrdersCount > 0 && (
                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 inline-flex items-center justify-center bg-[#B58ABD] text-[#100F13] font-mono tabular-nums text-[10px] font-bold leading-none">
                  {unreadOrdersCount > 99 ? '99+' : unreadOrdersCount}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => (isSignedIn ? go('profile') : onOpenAuth())}
            className="h-10 w-10 inline-flex items-center justify-center text-[#F6F4F8] hover:text-[#B58ABD] transition-colors cursor-pointer"
            aria-label={isSignedIn ? 'Ouvrir mon profil' : 'Connexion client'}
            title={isSignedIn ? 'Mon profil' : 'Connexion'}
          >
            <User className="w-5 h-5" strokeWidth={1.6} />
          </button>

          <button
            type="button"
            onClick={onOpenCart}
            className="relative h-10 px-3.5 inline-flex items-center gap-2 bg-[#B58ABD] text-[#100F13] hover:bg-[#C8A2CF] transition-colors font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer"
            aria-label={`Panier (${cartCount} article${cartCount > 1 ? 's' : ''})`}
          >
            <ShoppingBag className="w-4 h-4" strokeWidth={1.9} />
            <span className="hidden sm:inline">Panier</span>
            <span className="font-mono tabular-nums">{cartCount}</span>
          </button>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            className="md:hidden h-10 w-10 inline-flex items-center justify-center text-[#F6F4F8] cursor-pointer"
            aria-label="Ouvrir le menu"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Menu Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden border-t border-white/8 bg-[#18171D] px-4 py-3 space-y-1">
          <button
            type="button"
            onClick={() => go('home')}
            className="block w-full text-left py-3 px-2 text-sm font-medium text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
          >
            Accueil
          </button>
          <button
            type="button"
            onClick={() => go('catalog')}
            className="block w-full text-left py-3 px-2 text-sm font-medium text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
          >
            Catalogue complet
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              if (isSignedIn) go('profile');
              else onOpenAuth();
            }}
            className="block w-full text-left py-3 px-2 text-sm font-medium text-[#F6F4F8] hover:text-[#B58ABD] cursor-pointer"
          >
            {isSignedIn ? 'Mon compte et commandes' : 'Connexion / Inscription'}
          </button>
          {adminRole && (
            <>
              {onOpenOrdersInbox && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenOrdersInbox();
                  }}
                  className="flex items-center justify-between w-full text-left py-3 px-2 text-sm font-semibold text-[#F6F4F8] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-2">
                    <MessageSquareText className="w-4 h-4 text-[#B58ABD]" />
                    Messages de commandes
                  </span>
                  {unreadOrdersCount > 0 && (
                    <span className="font-mono tabular-nums text-xs text-[#100F13] bg-[#B58ABD] px-1.5 py-0.5 font-bold">
                      {unreadOrdersCount}
                    </span>
                  )}
                </button>
              )}
              <button
                type="button"
                onClick={() => go('admin')}
                className="flex items-center gap-2 w-full text-left py-3 px-2 text-sm font-semibold text-[#B58ABD] cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Administration ({adminRole.name})
              </button>
            </>
          )}
        </div>
      )}
    </header>
  );
};
