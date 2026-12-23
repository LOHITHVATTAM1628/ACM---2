import React, { useState, useRef, useEffect } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import Logo from '../components/Logo';
import {
  Flame,
  Trophy,
  CalendarDays,
  LogOut,
  Menu,
  X,
  Sparkle,
  ChevronDown,
  LayoutGrid,
  AlertTriangle,
  Lock,
  Search,
} from 'lucide-react';

const StudentLayout = () => {
  const { user, profile, logout } = useAuth();
  const { isEventClosed } = useEvent();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);
  const dropdownRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target)) {
        setProfileDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const handleLogout = async () => {
    await logout();
    setProfileDropdownOpen(false);
    navigate('/auth');
  };

  const displayName =
    profile?.name ||
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Student';
  const streak = profile?.streak_count ?? 0;
  const points = profile?.total_points ?? 0;

  const studentNavLinks = [
    {
      name: 'Dashboard',
      path: '/student/dashboard',
      icon: LayoutGrid,
      variant: 'dashboard',
    },
    {
      name: '21-Day Contest',
      path: '/student/contest',
      icon: CalendarDays,
      variant: 'contest',
      showDot: !isEventClosed,
    },
    {
      name: 'Leaderboard',
      path: '/student/leaderboard',
      icon: Trophy,
      variant: 'leaderboard',
    },
  ];

  return (
    <div className="min-h-screen bg-[#F8F7FF] text-[#19163B] flex flex-col font-sans selection:bg-[#EDE9FE] selection:text-[#19163B]">
      {/* Event Closed Kill-Switch Global Banner */}
      {isEventClosed && (
        <div className="bg-rose-50 border-b border-rose-200 px-4 py-2 text-center text-xs font-medium text-rose-700 flex items-center justify-center gap-2 z-50">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>
            <strong>21-Day Program Notice:</strong> The active 21-day contest has been paused by Chapter Leads. Challenge submissions are currently disabled.
          </span>
          <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-200/70 text-rose-800 text-[10px] uppercase font-bold">
            <Lock className="w-2.5 h-2.5" />
            <span>Closed</span>
          </span>
        </div>
      )}

      {/* Floating White SaaS Navbar (70px bar height, rounded corners, subtle lavender shadow) */}
      <header className="sticky top-0 z-50 w-full pointer-events-none pt-3 pb-2 mbu-nav-enter">
        <div className="app-container">
          <nav
            aria-label="Main navigation"
            className="pointer-events-auto h-[68px] sm:h-[70px] bg-white/95 backdrop-blur-xl border border-[#EAE6F7] rounded-full px-3 sm:px-4 xl:px-6 flex items-center justify-between gap-2 xl:gap-3 shadow-[0_10px_32px_-12px_rgba(109,40,217,0.16),0_2px_8px_-2px_rgba(25,22,59,0.05)]"
          >
            {/* Left: ACM Logo, Brand Name & PORTAL Badge */}
            <Link
              to="/student/dashboard"
              className="group flex items-center gap-2.5 text-[#19163B] shrink-0 min-w-0 mbu-btn-press"
            >
              <Logo
                className="h-[42px] w-auto shrink-0 transition-transform duration-200 group-hover:scale-[1.05]"
                fallbackClassName="rounded-lg border border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]"
                textClassName="text-xs"
              />
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-display font-bold tracking-tight text-[#19163B] text-[15px] sm:text-base whitespace-nowrap">
                  MBU ACM SQL Hub
                </span>
                <span className="hidden sm:inline-flex items-center shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 xl:px-2.5 py-0.5 rounded-full bg-[#F3EEFF] text-[#6D28D9] border border-[#DDD6FE]">
                  Portal
                </span>
              </div>
            </Link>

            {/* Center: Navigation Tabs */}
            <div className="hidden lg:flex items-center gap-1 xl:gap-2">
              {studentNavLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    className={({ isActive }) =>
                      `group relative inline-flex items-center gap-1.5 xl:gap-2 h-10 px-2.5 xl:px-4 rounded-2xl text-[13px] xl:text-sm transition-all duration-200 whitespace-nowrap mbu-btn-press ${
                        isActive
                          ? 'bg-[#F3EEFF] text-[#6D28D9] font-semibold border border-[#E2D9FD] shadow-[0_2px_10px_-4px_rgba(109,40,217,0.22)]'
                          : 'text-[#6B7280] font-medium hover:text-[#19163B] hover:bg-[#F8F7FF] border border-transparent'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <span className="relative inline-flex items-center justify-center shrink-0">
                          <Icon
                            strokeWidth={isActive ? 2.1 : 1.9}
                            className={`w-5 h-5 transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5 ${
                              link.variant === 'leaderboard'
                                ? isActive
                                  ? 'text-[#D97706] fill-[#FDE68A]/70'
                                  : 'text-[#F59E0B] fill-[#FEF3C7]/80 group-hover:text-[#D97706]'
                                : isActive
                                ? link.variant === 'dashboard'
                                  ? 'text-[#6D28D9] fill-[#DDD6FE]/70'
                                  : 'text-[#6D28D9]'
                                : 'text-[#6B7280] group-hover:text-[#6D28D9]'
                            }`}
                            aria-hidden="true"
                          />
                        </span>
                        <span>{link.name}</span>
                        {link.showDot && (
                          <span className="relative flex h-2 w-2 ml-0.5 shrink-0" aria-hidden="true">
                            <span className="mbu-nav-dot-ping absolute inline-flex h-full w-full rounded-full bg-[#8B5CF6]" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-[#6D28D9]" />
                          </span>
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}
            </div>

            {/* Right: Search, Streak Pill, XP Pill & Profile */}
            <div className="hidden lg:flex items-center gap-1.5 xl:gap-2.5 shrink-0">
              {/* Circular Search Button */}
              <Link
                to="/student/contest"
                title="Browse Challenges"
                aria-label="Browse Challenges"
                className="group w-10 h-10 rounded-full flex items-center justify-center text-[#6B7280] hover:text-[#6D28D9] hover:bg-[#F3EEFF] border border-transparent hover:border-[#E2D9FD] transition-all duration-200 mbu-btn-press"
              >
                <Search
                  strokeWidth={1.9}
                  className="w-5 h-5 transition-transform duration-200 group-hover:scale-110"
                  aria-hidden="true"
                />
              </Link>

              {/* Streak Pill */}
              <div
                title={`${streak} Day Streak`}
                className="mbu-flame-wrap mbu-lift inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[13px] font-bold whitespace-nowrap shadow-[0_2px_8px_-4px_rgba(245,158,11,0.28)]"
              >
                <Flame
                  strokeWidth={1.9}
                  className="w-[19px] h-[19px] text-[#F97316] fill-[#FDBA74]/60 mbu-flame shrink-0"
                  aria-hidden="true"
                />
                <span>{streak}d</span>
              </div>

              {/* XP Pill */}
              <div
                title={`${points} Total XP`}
                className="group mbu-lift inline-flex items-center gap-1.5 h-9 px-3 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[13px] font-bold whitespace-nowrap shadow-[0_2px_8px_-4px_rgba(109,40,217,0.22)]"
              >
                <Sparkle
                  strokeWidth={1.9}
                  className="w-[18px] h-[18px] text-[#6D28D9] fill-[#C4B5FD]/70 mbu-sparkle shrink-0"
                  aria-hidden="true"
                />
                <span>{points} pts</span>
              </div>

              {/* Profile Dropdown Pill */}
              <div className="relative pl-1" ref={dropdownRef}>
                <button
                  type="button"
                  onClick={() => setProfileDropdownOpen((prev) => !prev)}
                  aria-expanded={profileDropdownOpen}
                  aria-haspopup="menu"
                  className="group inline-flex items-center gap-2.5 h-11 pl-1.5 pr-3 rounded-full bg-[#F8F7FF] hover:bg-[#F3EEFF] border border-[#EAE6F7] hover:border-[#DDD6FE] transition-all duration-200 mbu-btn-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] focus-visible:ring-offset-2"
                >
                  <span className="w-8 h-8 rounded-full bg-gradient-to-br from-[#6D28D9] to-[#8B5CF6] flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-[0_4px_12px_-3px_rgba(109,40,217,0.45)] transition-transform duration-200 group-hover:scale-105">
                    {displayName.charAt(0).toUpperCase()}
                  </span>
                  <span className="text-[13px] font-bold text-[#19163B] max-w-[116px] truncate hidden xl:inline">
                    {displayName}
                  </span>
                  <ChevronDown
                    strokeWidth={2.2}
                    className={`w-4 h-4 text-[#6B7280] group-hover:text-[#6D28D9] shrink-0 transition-transform duration-200 ${
                      profileDropdownOpen ? 'rotate-180 text-[#6D28D9]' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {profileDropdownOpen && (
                  <div
                    role="menu"
                    className="mbu-modal-in absolute right-0 mt-3 w-60 rounded-2xl bg-white border border-[#EAE6F7] shadow-[0_18px_40px_-14px_rgba(109,40,217,0.22),0_4px_12px_-4px_rgba(25,22,59,0.08)] py-1.5 z-50"
                  >
                    <div className="px-4 py-3 border-b border-[#F3F0FC]">
                      <p className="text-xs font-bold text-[#19163B] truncate">{displayName}</p>
                      <p className="text-[11px] text-[#6B7280] truncate mt-0.5">{user?.email}</p>
                      <span
                        className={`inline-block mt-2 px-2.5 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-full ${
                          profile?.role === 'admin'
                            ? 'bg-rose-50 text-rose-700 border border-rose-200'
                            : 'bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]'
                        }`}
                      >
                        {profile?.role === 'admin' ? 'ADMIN' : 'STUDENT'}
                      </span>
                    </div>

                    {profile?.role === 'admin' && (
                      <Link
                        to="/admin/dashboard"
                        onClick={() => setProfileDropdownOpen(false)}
                        className="w-full text-left flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-[#6D28D9] hover:bg-[#F8F7FF] transition-colors border-b border-[#F3F0FC]"
                      >
                        <span>Switch to Admin Console</span>
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={handleLogout}
                      className="w-full text-left flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                    >
                      <LogOut className="w-4 h-4" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Mobile & Tablet Controls */}
            <div className="flex lg:hidden items-center gap-2 shrink-0">
              <div
                title={`${streak} Day Streak`}
                className="mbu-flame-wrap inline-flex items-center gap-1 h-9 px-2.5 rounded-full bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-xs font-bold"
              >
                <Flame
                  strokeWidth={1.9}
                  className="w-[17px] h-[17px] text-[#F97316] fill-[#FDBA74]/60 mbu-flame"
                  aria-hidden="true"
                />
                <span>{streak}d</span>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen((prev) => !prev)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                className="w-10 h-10 rounded-full bg-[#F3EEFF] text-[#6D28D9] hover:bg-[#EAE5FA] border border-[#E2D9FD] flex items-center justify-center mbu-btn-press focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6]"
              >
                {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </div>
          </nav>

          {/* Mobile & Tablet Floating Dropdown */}
          {mobileMenuOpen && (
            <div className="pointer-events-auto mbu-modal-in lg:hidden mt-2.5 rounded-3xl bg-white/95 backdrop-blur-xl border border-[#EAE6F7] shadow-[0_18px_40px_-14px_rgba(109,40,217,0.2)] p-3.5 space-y-1.5">
              {studentNavLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <NavLink
                    key={link.path}
                    to={link.path}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex items-center gap-3 px-4 py-2.5 rounded-2xl text-sm transition-colors ${
                        isActive
                          ? 'text-[#6D28D9] font-semibold bg-[#F3EEFF] border border-[#E2D9FD]'
                          : 'text-[#6B7280] font-medium hover:bg-[#F8F7FF] hover:text-[#19163B] border border-transparent'
                      }`
                    }
                  >
                    {({ isActive }) => (
                      <>
                        <Icon
                          strokeWidth={isActive ? 2.1 : 1.9}
                          className={`w-5 h-5 shrink-0 ${
                            link.variant === 'leaderboard'
                              ? 'text-[#F59E0B] fill-[#FEF3C7]/80'
                              : isActive
                              ? 'text-[#6D28D9]'
                              : 'text-[#6B7280]'
                          }`}
                          aria-hidden="true"
                        />
                        <span>{link.name}</span>
                        {link.showDot && (
                          <span className="ml-auto flex h-2 w-2 rounded-full bg-[#6D28D9]" aria-hidden="true" />
                        )}
                      </>
                    )}
                  </NavLink>
                );
              })}

              <div className="pt-3 mt-2 border-t border-[#EAE6F7] space-y-3 px-1">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#6D28D9] to-[#8B5CF6] flex items-center justify-center text-white font-bold text-sm shrink-0 shadow-sm">
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#19163B] truncate">{displayName}</p>
                      <p className="text-[11px] text-[#6B7280] truncate">{user?.email}</p>
                    </div>
                  </div>
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-bold shrink-0">
                    <Sparkle strokeWidth={1.9} className="w-3.5 h-3.5 fill-[#C4B5FD]/70" aria-hidden="true" />
                    <span>{points} pts</span>
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    handleLogout();
                    setMobileMenuOpen(false);
                  }}
                  className="mbu-btn-press w-full h-10 flex items-center justify-center gap-2 rounded-2xl bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition-colors"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Main Student Portal Content */}
      <main className="flex-1 flex flex-col w-full">
        <Outlet />
      </main>
    </div>
  );
};

export default StudentLayout;
