'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ROUTES } from '@/app/(view)/common/helper/routes';
import { useAuth } from '@/app/(view)/common/helper/useAuth';
import { rememberHeaderAuthWidth } from '@/app/(view)/common/helper/headerAuthWidth';
import { useCartBadge } from '@/app/(view)/common/helper/cartBadge';

interface HeaderProps {
  activeRoute?: string;
  /** Extra controls before the menu button, e.g. the shop's cart on shop pages. */
  actions?: React.ReactNode;
}

const NAV_MAP: Record<string, string> = {
  'vision-mission': 'about',
  'executive-committee': 'about',
  'membership': 'membership',
  'donation': 'membership',
  'annual-lunch': 'events',
  'annual-dinner': 'events',
  'golf-tournament': 'events',
  'sports': 'events',
  'member-signin': 'membership',
  'partner-organization': 'membership',
  'batch-coordinators': 'about',
  'social-conscience': 'about',
  'teachers-benevolent-fund': 'about',
  'bylaws': 'about',
  'school-anthem': 'events',
  'school-history': 'events',
  'our-principal': 'events',
  'school-magazine': 'events',
  'event-photographs': 'events',
  'find-your-batchmates': 'directory',
  'worldwide-chapters': 'directory',
  'news-makers': 'connect',
  'alumni-services': 'connect',
  'careers': 'connect',
  'networking': 'connect',
  'internships': 'connect',
  'newsletters': 'connect',
  'remembrance': 'connect',
  'shop': 'shop',
};

const Chevron = () => (
  <svg viewBox="0 0 12 8" fill="none" aria-hidden="true"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg>
);

/** A shopping cart: the members' cart link in the header. */
const CartIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d="M2 3h2.6l2.3 11.4a1.8 1.8 0 0 0 1.8 1.5h8.9a1.8 1.8 0 0 0 1.8-1.4L21 7H5.4" />
    <circle cx="9.5" cy="20" r="1.4" />
    <circle cx="17.5" cy="20" r="1.4" />
  </svg>
);

interface MobileGroupProps {
  label: string;
  open: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}

// One collapsible section of the mobile drawer.
const MobileGroup: React.FC<MobileGroupProps> = ({ label, open, onToggle, children }) => (
  <div className={`mnav-group${open ? ' is-open' : ''}`}>
    <button type="button" className="top" aria-expanded={open} onClick={onToggle}>
      {label}
      <Chevron />
    </button>
    <div className="mnav-items">
      <div>{children}</div>
    </div>
  </div>
);

export const Header: React.FC<HeaderProps> = ({ activeRoute, actions }) => {
  const router = useRouter();
  const { isAuthenticated, isLoading: isAuthLoading, user, signOut } = useAuth();
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const activeNav = activeRoute ? NAV_MAP[activeRoute] : undefined;
  const cart = useCartBadge(user?.id ?? null);
  const [openGroup, setOpenGroup] = useState<string | null>(activeNav ?? null);
  // Only shows the link; /sv/admin and its APIs check the role themselves.
  const isAdmin = user?.role === 'super_admin';
  // Super admins and admins (sub admins) both get the OCA admin portal.
  const isStaff = isAdmin || user?.role === 'admin';
  // The buttons fade in only when they arrive after the placeholder (a page load). On a later page,
  // where the answer is already known, they are simply there.
  const [revealAuth] = useState(isAuthLoading);
  const authRow = useRef<HTMLDivElement>(null);

  // Remembers the row's final width, so the next page load's placeholder starts at that size.
  useEffect(() => {
    const row = authRow.current;
    if (isAuthLoading || !row) return;
    let isCurrent = true;
    document.fonts.ready.then(() => {
      if (isCurrent) rememberHeaderAuthWidth(row);
    });
    return () => {
      isCurrent = false;
    };
  }, [isAuthLoading, isAuthenticated, user?.fullName]);

  const handleLinkClick = (_href?: string) => {
    setMobileNavOpen(false);
  };

  const toggleGroup = (key: string) => setOpenGroup((current) => (current === key ? null : key));

  // While the drawer is open, the page behind it stays put and Escape closes it.
  useEffect(() => {
    if (!mobileNavOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileNavOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [mobileNavOpen]);

  return (
    <>
      <header>
        <div className="wrap topbar">
          <Link
            href={ROUTES.HOME}
            className="brand"
            onClick={() => setMobileNavOpen(false)}
          >
            <img
              className="header-logo-img"
              src="/images/oca-header-logo.jpg"
              alt="Old Columbans Association"
            />
          </Link>

          <nav className="primary-nav" aria-label="Primary">
            <div className="nav-item">
              <span className={`nav-link ${activeNav === 'about' ? 'active' : ''}`} data-nav="about">About OCA <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg></span>
              <div className="dropdown">
                <Link href={ROUTES.VISION_MISSION} onClick={() => handleLinkClick(ROUTES.VISION_MISSION)}>Our Mission &amp; Objectives</Link>
                <Link href={ROUTES.EXECUTIVE_COMMITTEE} onClick={() => handleLinkClick(ROUTES.EXECUTIVE_COMMITTEE)}>Executive Committee</Link>
                <Link href={ROUTES.BATCH_COORDINATORS} onClick={() => handleLinkClick(ROUTES.BATCH_COORDINATORS)}>Batch Coordinators</Link>
                <Link href={ROUTES.SOCIAL_CONSCIENCE} onClick={() => handleLinkClick(ROUTES.SOCIAL_CONSCIENCE)}>OCA Social Conscience</Link>
                <Link href={ROUTES.TEACHERS_BENEVOLENT_FUND} onClick={() => handleLinkClick(ROUTES.TEACHERS_BENEVOLENT_FUND)}>Teachers Benevolent Fund</Link>
                <Link href={ROUTES.BYLAWS} onClick={() => handleLinkClick(ROUTES.BYLAWS)}>ByLaws of OCA</Link>
              </div>
            </div>
            <div className="nav-item">
              <span className={`nav-link ${activeNav === 'events' ? 'active' : ''}`} data-nav="events">Events <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg></span>
              <div className="dropdown">
                <Link href={ROUTES.ANNUAL_DINNER} onClick={() => handleLinkClick(ROUTES.ANNUAL_DINNER)}>OCA – Annual Dinner Get Together</Link>
                <Link href={ROUTES.GOLF_TOURNAMENT} onClick={() => handleLinkClick(ROUTES.GOLF_TOURNAMENT)}>OCA Golf Tournament</Link>
                <Link href={ROUTES.ANNUAL_LUNCH} onClick={() => handleLinkClick(ROUTES.ANNUAL_LUNCH)}>OCA – Annual Lunch Get Together</Link>
                <Link href={ROUTES.SPORTS} onClick={() => handleLinkClick(ROUTES.SPORTS)}>OCA Sports</Link>
                <div className="has-flyout">
                  <span className="fly-label" tabIndex={0} role="button" aria-haspopup="true">
                    Gallery
                    <svg viewBox="0 0 8 12" fill="none" aria-hidden="true"><path d="M1.5 1l5 5-5 5" stroke="currentColor" strokeWidth="1.6" /></svg>
                  </span>
                  <div className="flyout">
                    <Link href={ROUTES.SCHOOL_ANTHEM} onClick={() => handleLinkClick(ROUTES.SCHOOL_ANTHEM)}>School Anthem</Link>
                    <Link href={ROUTES.SCHOOL_HISTORY} onClick={() => handleLinkClick(ROUTES.SCHOOL_HISTORY)}>History of the School</Link>
                    <Link href={ROUTES.OUR_PRINCIPAL} onClick={() => handleLinkClick(ROUTES.OUR_PRINCIPAL)}>School Principals</Link>
                    <Link href={ROUTES.SCHOOL_MAGAZINE} onClick={() => handleLinkClick(ROUTES.SCHOOL_MAGAZINE)}>School Magazine</Link>
                    <Link href={ROUTES.EVENT_PHOTOGRAPHS} onClick={() => handleLinkClick(ROUTES.EVENT_PHOTOGRAPHS)}>Photographs</Link>
                  </div>
                </div>
              </div>
            </div>
            <div className="nav-item">
              <span className={`nav-link ${activeNav === 'directory' ? 'active' : ''}`} data-nav="directory">Directory <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg></span>
              <div className="dropdown">
                <Link href={ROUTES.FIND_YOUR_BATCHMATES} onClick={() => handleLinkClick(ROUTES.FIND_YOUR_BATCHMATES)}>Find Your Batchmates</Link>
                <Link href={ROUTES.WORLDWIDE_CHAPTERS} onClick={() => handleLinkClick(ROUTES.WORLDWIDE_CHAPTERS)}>Worldwide Chapters</Link>
              </div>
            </div>
            <div className="nav-item">
              <span className={`nav-link ${activeNav === 'connect' ? 'active' : ''}`} data-nav="connect">OCA Connect <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg></span>
              <div className="dropdown">
                <Link href={ROUTES.NEWS_MAKERS} onClick={() => handleLinkClick(ROUTES.NEWS_MAKERS)}>News Makers</Link>
                <Link href={ROUTES.ALUMNI_SERVICES} onClick={() => handleLinkClick(ROUTES.ALUMNI_SERVICES)}>Alumni Services</Link>
                <Link href={ROUTES.CAREERS} onClick={() => handleLinkClick(ROUTES.CAREERS)}>Careers</Link>
                <Link href={ROUTES.NETWORKING} onClick={() => handleLinkClick(ROUTES.NETWORKING)}>Networking</Link>
                <Link href={ROUTES.INTERNSHIPS} onClick={() => handleLinkClick(ROUTES.INTERNSHIPS)}>OCA Internships Program</Link>
                <Link href={ROUTES.NEWSLETTERS} onClick={() => handleLinkClick(ROUTES.NEWSLETTERS)}>Newsletters</Link>
                <Link href={ROUTES.REMEMBRANCE} onClick={() => handleLinkClick(ROUTES.REMEMBRANCE)}>Remembrance</Link>
              </div>
            </div>
            {/* The shop is for members: signed-out visitors are not shown it. */}
            {isAuthenticated && (
              <div className="nav-item">
                <Link
                  className={`nav-link ${activeNav === 'shop' ? 'active' : ''}`}
                  data-nav="shop"
                  href={ROUTES.SHOP}
                  aria-current={activeNav === 'shop' ? 'page' : undefined}
                  onClick={() => handleLinkClick(ROUTES.SHOP)}
                >
                  Shop
                </Link>
              </div>
            )}
            {/* <div className="nav-item">
              <span className="nav-link" data-nav="membership">Membership <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6"/></svg></span>
              <div className="dropdown">
                <Link href={ROUTES.MEMBERSHIP} onClick={() => handleLinkClick(ROUTES.MEMBERSHIP)}>Become a Member</Link>
                <Link href={ROUTES.MEMBER_SIGNIN} onClick={() => handleLinkClick(ROUTES.MEMBER_SIGNIN)}>As an OCA Member</Link>
                <Link href={ROUTES.PARTNER_ORGANIZATION} onClick={() => handleLinkClick(ROUTES.PARTNER_ORGANIZATION)}>As a Partner Organization</Link>
              </div>
            </div> */}
          </nav>

          <div className="header-actions">
            {/*
              Contribute and the sign-in area. While the sign-in check runs, the area keeps the width
              the visitor's header last had (remembered in this browser, see headerAuthWidth), or on a
              first visit the width of the widest state (Contribute + Become a Member + Sign In, drawn
              invisibly underneath), and one shimmering placeholder fills the room the buttons will
              take. When the check answers, the placeholder fades out as the buttons fade in, so
              nothing blinks and the menu beside it does not move.
            */}
            {actions}
            {/* The cart, for members, with its count. Items added anywhere fly into it (see flyToCart). */}
            {isAuthenticated && (
              <Link
                className="hdr-ic"
                href={ROUTES.SHOP_CART}
                data-cart-target=""
                aria-label={cart.count ? `Your cart, ${cart.count} item${cart.count === 1 ? '' : 's'}` : 'Your cart, empty'}
                title="Your cart"
                onClick={() => handleLinkClick(ROUTES.SHOP_CART)}
              >
                <CartIcon />
                {/* Keyed by the bump, so each addition starts the bounce again. */}
                <span key={cart.bump} className={`hdr-badge${cart.bump ? ' bump' : ''}`} hidden={!cart.count}>
                  {cart.count}
                </span>
              </Link>
            )}
            <div className={`hdr-auth${revealAuth ? ' hdr-auth--reveal' : ''}`} aria-busy={isAuthLoading}>
              <div className="hdr-auth-sizer" aria-hidden="true">
                <span className="btn btn-gold btn-sm">Contribute</span>
                <span className="btn btn-primary btn-sm">Become a Member</span>
                <span className="icon-btn">Sign In <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg></span>
              </div>
              <div className="hdr-auth-row" ref={authRow}>
                <Link className="btn btn-gold btn-sm" href={ROUTES.DONATION} onClick={() => handleLinkClick(ROUTES.DONATION)}>Contribute</Link>
                <div className="hdr-auth-slot">
                  <span className="hdr-skel hdr-auth-skel" aria-hidden="true" />
                  {isAuthLoading ? null : isAuthenticated ? (
                    <div className="hdr-auth-state">
                      <div className="nav-item signin-item member-profile-item">
                        <button type="button" className="icon-btn member-profile-btn" aria-haspopup="true">
                          <span className="member-avatar">
                            {(user?.fullName || 'M').charAt(0).toUpperCase()}
                          </span>
                          <span className="member-name">
                            {user?.fullName?.split(' ')[0] || 'Member'}
                          </span>
                          <svg viewBox="0 0 12 8" fill="none">
                            <path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" />
                          </svg>
                        </button>
                        <div className="dropdown dropdown-right member-dropdown">
                          <div className="member-card">
                            <span className="member-avatar member-avatar-lg">
                              {(user?.fullName || 'M').charAt(0).toUpperCase()}
                            </span>
                            <div className="member-card-body">
                              <div className="member-card-name">{user?.fullName || 'Columban Member'}</div>
                              {user?.memberId && <div className="member-card-id">ID: {user.memberId}</div>}
                              {user?.membershipType && <span className="member-card-badge">{user.membershipType}</span>}
                            </div>
                          </div>
                          <Link href={ROUTES.PROFILE} onClick={() => handleLinkClick(ROUTES.PROFILE)}>My Profile</Link>
                          {isStaff && <Link href={ROUTES.OCA_ADMIN} onClick={() => handleLinkClick(ROUTES.OCA_ADMIN)}>OCA Admin</Link>}
                          {isAdmin && <Link href={ROUTES.ADMIN} onClick={() => handleLinkClick(ROUTES.ADMIN)}>Super Admin Profile</Link>}
                          <button type="button" className="member-signout" onClick={() => { signOut(); }}>
                            Sign Out
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <div className="hdr-auth-state">
                      <Link className="btn btn-primary btn-sm" href={ROUTES.MEMBERSHIP} onClick={() => handleLinkClick(ROUTES.MEMBERSHIP)}>Become a Member</Link>
                      <div className="nav-item signin-item">
                        <button
                          className="icon-btn"
                          type="button"
                          aria-haspopup="true"
                          aria-label="Sign In options"
                        >
                          Sign In <svg viewBox="0 0 12 8" fill="none"><path d="M1 1l5 5 5-5" stroke="currentColor" strokeWidth="1.6" /></svg>
                        </button>
                        <div className="dropdown dropdown-right">
                          <Link href={ROUTES.MEMBER_SIGNIN} onClick={() => handleLinkClick(ROUTES.MEMBER_SIGNIN)}>As an OCA Member</Link>
                          <div className="dropdown-soon"><span>As a Partner Organization</span><span className="soon-tag">Coming soon</span></div>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
            <button className="burger" aria-label="Open menu" aria-expanded={mobileNavOpen} aria-controls="mobileNav" onClick={() => setMobileNavOpen(true)}>
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none"><path d="M3 6h18M3 12h18M3 18h18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile drawer scrim and navigation */}
      <div
        className={`mobile-scrim ${mobileNavOpen ? 'open' : ''}`}
        onClick={() => setMobileNavOpen(false)}
      />
      <div
        className={`mobile-nav ${mobileNavOpen ? 'open' : ''}`}
        id="mobileNav"
        role="dialog"
        aria-modal="true"
        aria-label="Site menu"
        inert={!mobileNavOpen}
      >
        <div className="mobile-nav-head">
          <Link href={ROUTES.HOME} onClick={() => handleLinkClick(ROUTES.HOME)}>
            <img className="mobile-nav-logo" src="/images/oca-header-logo.jpg" alt="Old Columbans Association" />
          </Link>
          <button type="button" className="mobile-nav-close" onClick={() => setMobileNavOpen(false)} aria-label="Close menu">
            <svg viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
          </button>
        </div>

        <nav className="mobile-nav-body" aria-label="Mobile">
          <MobileGroup label="About OCA" open={openGroup === 'about'} onToggle={() => toggleGroup('about')}>
            <Link className="sub" href={ROUTES.VISION_MISSION} onClick={() => handleLinkClick(ROUTES.VISION_MISSION)}>Our Mission &amp; Objectives</Link>
            <Link className="sub" href={ROUTES.EXECUTIVE_COMMITTEE} onClick={() => handleLinkClick(ROUTES.EXECUTIVE_COMMITTEE)}>Executive Committee</Link>
            <Link className="sub" href={ROUTES.BATCH_COORDINATORS} onClick={() => handleLinkClick(ROUTES.BATCH_COORDINATORS)}>Batch Coordinators</Link>
            <Link className="sub" href={ROUTES.SOCIAL_CONSCIENCE} onClick={() => handleLinkClick(ROUTES.SOCIAL_CONSCIENCE)}>OCA Social Conscience</Link>
            <Link className="sub" href={ROUTES.TEACHERS_BENEVOLENT_FUND} onClick={() => handleLinkClick(ROUTES.TEACHERS_BENEVOLENT_FUND)}>Teachers Benevolent Fund</Link>
            <Link className="sub" href={ROUTES.BYLAWS} onClick={() => handleLinkClick(ROUTES.BYLAWS)}>ByLaws of OCA</Link>
          </MobileGroup>

          <MobileGroup label="Events" open={openGroup === 'events'} onToggle={() => toggleGroup('events')}>
            <Link className="sub" href={ROUTES.ANNUAL_DINNER} onClick={() => handleLinkClick(ROUTES.ANNUAL_DINNER)}>Annual Dinner Get Together</Link>
            <Link className="sub" href={ROUTES.GOLF_TOURNAMENT} onClick={() => handleLinkClick(ROUTES.GOLF_TOURNAMENT)}>OCA Golf Tournament</Link>
            <Link className="sub" href={ROUTES.ANNUAL_LUNCH} onClick={() => handleLinkClick(ROUTES.ANNUAL_LUNCH)}>Annual Lunch Get Together</Link>
            <Link className="sub" href={ROUTES.SPORTS} onClick={() => handleLinkClick(ROUTES.SPORTS)}>OCA Sports</Link>
            <span className="sub-head">Gallery</span>
            <Link className="sub sub2" href={ROUTES.SCHOOL_ANTHEM} onClick={() => handleLinkClick(ROUTES.SCHOOL_ANTHEM)}>School Anthem</Link>
            <Link className="sub sub2" href={ROUTES.SCHOOL_HISTORY} onClick={() => handleLinkClick(ROUTES.SCHOOL_HISTORY)}>History of the School</Link>
            <Link className="sub sub2" href={ROUTES.OUR_PRINCIPAL} onClick={() => handleLinkClick(ROUTES.OUR_PRINCIPAL)}>School Principals</Link>
            <Link className="sub sub2" href={ROUTES.SCHOOL_MAGAZINE} onClick={() => handleLinkClick(ROUTES.SCHOOL_MAGAZINE)}>School Magazine</Link>
            <Link className="sub sub2" href={ROUTES.EVENT_PHOTOGRAPHS} onClick={() => handleLinkClick(ROUTES.EVENT_PHOTOGRAPHS)}>Photographs</Link>
          </MobileGroup>

          <MobileGroup label="Directory" open={openGroup === 'directory'} onToggle={() => toggleGroup('directory')}>
            <Link className="sub" href={ROUTES.FIND_YOUR_BATCHMATES} onClick={() => handleLinkClick(ROUTES.FIND_YOUR_BATCHMATES)}>Find Your Batchmates</Link>
            <Link className="sub" href={ROUTES.WORLDWIDE_CHAPTERS} onClick={() => handleLinkClick(ROUTES.WORLDWIDE_CHAPTERS)}>Worldwide Chapters</Link>
          </MobileGroup>

          <MobileGroup label="OCA Connect" open={openGroup === 'connect'} onToggle={() => toggleGroup('connect')}>
            <Link className="sub" href={ROUTES.NEWS_MAKERS} onClick={() => handleLinkClick(ROUTES.NEWS_MAKERS)}>News Makers</Link>
            <Link className="sub" href={ROUTES.ALUMNI_SERVICES} onClick={() => handleLinkClick(ROUTES.ALUMNI_SERVICES)}>Alumni Services</Link>
            <Link className="sub" href={ROUTES.CAREERS} onClick={() => handleLinkClick(ROUTES.CAREERS)}>Careers</Link>
            <Link className="sub" href={ROUTES.NETWORKING} onClick={() => handleLinkClick(ROUTES.NETWORKING)}>Networking</Link>
            <Link className="sub" href={ROUTES.INTERNSHIPS} onClick={() => handleLinkClick(ROUTES.INTERNSHIPS)}>OCA Internships Program</Link>
            <Link className="sub" href={ROUTES.NEWSLETTERS} onClick={() => handleLinkClick(ROUTES.NEWSLETTERS)}>Newsletters</Link>
            <Link className="sub" href={ROUTES.REMEMBRANCE} onClick={() => handleLinkClick(ROUTES.REMEMBRANCE)}>Remembrance</Link>
          </MobileGroup>

          {/* The shop is for members: signed-out visitors are not shown it. */}
          {isAuthenticated && (
            <MobileGroup label="OCA Shop" open={openGroup === 'shop'} onToggle={() => toggleGroup('shop')}>
              <Link className="sub" href={ROUTES.SHOP} onClick={() => handleLinkClick(ROUTES.SHOP)}>Shop</Link>
              <Link className="sub" href={ROUTES.SHOP_CART} onClick={() => handleLinkClick(ROUTES.SHOP_CART)}>Your cart</Link>
              <Link className="sub" href={ROUTES.SHOP_ORDERS} onClick={() => handleLinkClick(ROUTES.SHOP_ORDERS)}>My orders</Link>
            </MobileGroup>
          )}

          {/* A signed-in member has no membership to apply for and no sign-in to do. */}
          {!isAuthenticated && (
            <MobileGroup label="Membership" open={openGroup === 'membership'} onToggle={() => toggleGroup('membership')}>
              <Link className="sub" href={ROUTES.MEMBERSHIP} onClick={() => handleLinkClick(ROUTES.MEMBERSHIP)}>Become a Member</Link>
              <Link className="sub" href={ROUTES.MEMBER_SIGNIN} onClick={() => handleLinkClick(ROUTES.MEMBER_SIGNIN)}>As an OCA Member</Link>
              <span className="sub sub-soon">As a Partner Organization<span className="soon-tag">Soon</span></span>
            </MobileGroup>
          )}
        </nav>

        <div className="cta-row">
          {isAuthenticated && (
            <div className="member-card mobile-member-card">
              <span className="member-avatar member-avatar-lg">
                {(user?.fullName || 'M').charAt(0).toUpperCase()}
              </span>
              <div className="member-card-body">
                <div className="member-card-name">{user?.fullName || 'Member'}</div>
                {user?.memberId && <div className="member-card-id">ID: {user.memberId}</div>}
              </div>
            </div>
          )}
          <Link className="btn btn-gold" href={ROUTES.DONATION} onClick={() => handleLinkClick(ROUTES.DONATION)}>Contribute</Link>
          {isAuthenticated ? (
            <>
              <Link className="btn btn-primary" href={ROUTES.PROFILE} onClick={() => handleLinkClick(ROUTES.PROFILE)}>My Profile</Link>
              {isStaff && (
                <Link className="btn btn-ghost" href={ROUTES.OCA_ADMIN} onClick={() => handleLinkClick(ROUTES.OCA_ADMIN)}>OCA Admin</Link>
              )}
              {isAdmin && (
                <Link className="btn btn-ghost" href={ROUTES.ADMIN} onClick={() => handleLinkClick(ROUTES.ADMIN)}>Super Admin Profile</Link>
              )}
              <button
                className="btn btn-ghost mobile-signout"
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  signOut();
                }}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <Link className="btn btn-primary" href={ROUTES.MEMBERSHIP} onClick={() => handleLinkClick(ROUTES.MEMBERSHIP)}>Become a Member</Link>
              <Link className="btn btn-ghost" href={ROUTES.MEMBER_SIGNIN} onClick={() => handleLinkClick(ROUTES.MEMBER_SIGNIN)}>Sign in as OCA Member</Link>
            </>
          )}
        </div>
      </div>
    </>
  );
};

export default Header;
