import React, { useState } from 'react';
import { Link, NavLink, Outlet, useMatch, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import Logo from '../components/Logo';
import {
  Flame,
  Trophy,
  Calendar,
  LogOut,
  Menu,
  X,
  Sparkles,
  ChevronDown,
  LayoutDashboard,
  AlertTriangle,
  Lock,
  Search
} from 'lucide-react';

const StudentLayout = () => {
  const { user, profile, logout } = useAuth();
  const { isEventClosed, isLeaderboardVisible } = useEvent();
  const navigate = useNavigate();
  const isExamPage = Boolean(useMatch('/student/contest/day/:dayNumber'));
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [profileDropdownOpen, setProfileDropdownOpen] = useState(false);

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
    { name: 'Dashboard', path: '/student/dashboard', icon: LayoutDashboard },
    { name: '21-Day Contest', path: '/student/contest', icon: Calendar, highlight: !isEventClosed },
    ...(isLeaderboardVisible ? [{ name: 'Leaderboard', path: '/student/leaderboard', icon: Trophy }] : []),
  ];

  if (isExamPage) {
    return (
      <div className="min-h-screen bg-[#f7f6fd] text-slate-800 flex flex-col font-sans selection:bg-purple-200 selection:text-purple-950">
        <main className="flex-1 flex flex-col">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#f7f6fd] text-slate-800 flex flex-col font-sans selection:bg-purple-200 selection:text-purple-950">
      {/* Event Closed Kill-Switch Global Banner */}
      {isEventClosed && (
        <div className="bg-gradient-to-r from-rose-50 via-rose-100/80 to-rose-50 border-b border-rose-200 px-4 py-2 text-center text-xs font-semibold text-rose-700 flex items-center justify-center space-x-2 z-50">
          <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0" />
          <span>
            <strong>21-Day Program Notice:</strong> The active 21-day contest has been paused by Chapter Leads. Challenge submissions are currently disabled.
          </span>
          <span className="hidden sm:inline-flex items-center space-x-1 px-2 py-0.5 rounded-full bg-rose-200/70 text-rose-800 text-[10px] uppercase font-bold">
            <Lock className="w-2.5 h-2.5" />
            <span>Closed</span>
          </span>
        </div>
      )}

      {/* Floating Pill-Shaped Top Navigation Bar */}
      <header className="sticky top-0 z-50 w-full px-4 sm:px-6 lg:px-8 pt-4 pb-2 pointer-events-none">
        <nav className="max-w-6xl mx-auto glass-nav rounded-full px-4 sm:px-6 h-16 flex items-center justify-between pointer-events-auto transition-all duration-300">
          {/* Left: Website Logo & Name */}
          <Link
            to="/student/dashboard"
            className="group flex items-center space-x-2 sm:space-x-2.5 text-indigo-950 transition duration-200 shrink-0 min-w-0"
          >
            <Logo
              className="h-12 w-auto shrink-0 group-hover:scale-105 transition-transform"
              fallbackClassName="rounded-lg border border-purple-200 bg-purple-50 text-purple-700"
              textClassName="text-xs"
            />
            <div className="flex flex-col min-w-0">
              <div className="flex items-center space-x-1.5">
                <span className="font-display font-extrabold tracking-tight text-indigo-950 text-xs sm:text-sm lg:text-base whitespace-nowrap">
                  MBU ACM SQL Hub
                </span>
                <span className="hidden xl:inline-block shrink-0 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-purple-100 text-purple-700">
                  Portal
                </span>
              </div>
            </div>
          </Link>

          {/* Center: Navigation Links */}
          <div className="hidden md:flex items-center space-x-1 bg-purple-50/70 p-1 rounded-full border border-purple-100/70">
            {studentNavLinks.map((link) => {
              const Icon = link.icon;
              if (isExamPage) {
    return (
      <div className="min-h-screen bg-[#f7f6fd] text-slate-800 flex flex-col font-sans selection:bg-purple-200 selection:text-purple-950">
        <main className="flex-1 flex flex-col">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  className={({ isActive }) =>
                    `flex items-center space-x-2 px-4 py-1.5 rounded-full text-sm font-semibold transition-all duration-200 ${
                      isActive
                        ? 'bg-white text-purple-700 shadow-sm border border-purple-100'
                        : 'text-slate-600 hover:text-purple-700 hover:bg-white/60'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.name}</span>
                  {link.highlight && (
                    <span className="flex h-2 w-2 relative">
                      <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
                      <span className="relative inline-flex rounded-full h-2 w-2 bg-purple-600"></span>
                    </span>
                  )}
                </NavLink>
              );
            })}
          </div>

          {/* Right: Search Shortcut, Stats & Profile */}
          <div className="hidden md:flex items-center space-x-2.5">
            <Link
              to="/student/contest"
              title="Browse Challenges"
              className="p-2 rounded-full text-slate-500 hover:text-purple-700 hover:bg-purple-50 transition-colors"
            >
              <Search className="w-4 h-4" />
            </Link>

            <div
              title={`${streak} Day Streak`}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-amber-50 border border-amber-200/70 text-amber-700 text-xs font-semibold"
            >
              <Flame className="w-3.5 h-3.5 text-amber-500 fill-amber-400/30" />
              <span>{streak}d</span>
            </div>

            <div
              title={`${points} Total XP`}
              className="flex items-center space-x-1 px-2.5 py-1 rounded-full bg-purple-50 border border-purple-200/70 text-purple-700 text-xs font-semibold"
            >
              <Sparkles className="w-3.5 h-3.5 text-purple-600" />
              <span>{points} pts</span>
            </div>

            {/* Profile Dropdown */}
            <div className="relative">
              <button
                onClick={() => setProfileDropdownOpen(!profileDropdownOpen)}
                className="flex items-center space-x-2 p-1 pr-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white shadow-sm shadow-purple-500/25 transition-all focus:outline-none"
              >
                <div className="w-7 h-7 rounded-full bg-white/20 flex items-center justify-center text-white font-bold text-xs">
                  {displayName.charAt(0).toUpperCase()}
                </div>
                <span className="text-xs font-semibold max-w-[90px] truncate">
                  {displayName}
                </span>
                <ChevronDown className="w-3.5 h-3.5 text-purple-200" />
              </button>

              {profileDropdownOpen && (
                <div className="absolute right-0 mt-3 w-56 rounded-2xl bg-white/95 backdrop-blur-xl border border-purple-100 shadow-lavender-lg py-2 z-50 animate-in fade-in zoom-in-95 duration-150">
                  <div className="px-4 py-2.5 border-b border-purple-50">
                    <p className="text-xs font-bold text-indigo-950 truncate">{displayName}</p>
                    <p className="text-[11px] text-slate-500 truncate">{user?.email}</p>
                    <span
                      className={`inline-block mt-1.5 px-2 py-0.5 text-[10px] uppercase font-bold tracking-wider rounded-full ${
                        profile?.role === 'admin'
                          ? 'bg-rose-100 text-rose-700'
                          : 'bg-purple-100 text-purple-700'
                      }`}
                    >
                      {profile?.role === 'admin' ? 'ADMIN' : 'STUDENT'}
                    </span>
                  </div>

                  {profile?.role === 'admin' && (
                    <Link
                      to="/admin/dashboard"
                      onClick={() => setProfileDropdownOpen(false)}
                      className="w-full text-left flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold text-purple-700 hover:bg-purple-50 transition-colors border-b border-purple-50"
                    >
                      <span>Switch to Admin Console</span>
                    </Link>
                  )}

                  <button
                    onClick={handleLogout}
                    className="w-full text-left flex items-center space-x-2 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Sign Out</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Mobile Menu Button */}
          <div className="flex md:hidden items-center space-x-2">
            <div className="flex items-center space-x-1 px-2 py-0.5 rounded-full bg-amber-50 border border-amber-200 text-amber-700 text-xs font-semibold">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>{streak}d</span>
            </div>
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-full bg-purple-50 text-purple-700 hover:bg-purple-100 focus:outline-none"
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </nav>

        {/* Mobile Menu Dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden mt-2 max-w-6xl mx-auto rounded-3xl bg-white/95 backdrop-blur-xl border border-purple-100 shadow-lavender-lg px-4 pt-3 pb-5 space-y-2 pointer-events-auto">
            {studentNavLinks.map((link) => {
              const Icon = link.icon;
              if (isExamPage) {
    return (
      <div className="min-h-screen bg-[#f7f6fd] text-slate-800 flex flex-col font-sans selection:bg-purple-200 selection:text-purple-950">
        <main className="flex-1 flex flex-col">
          <Outlet />
        </main>
      </div>
    );
  }

  return (
                <NavLink
                  key={link.path}
                  to={link.path}
                  onClick={() => setMobileMenuOpen(false)}
                  className={({ isActive }) =>
                    `flex items-center space-x-3 px-4 py-2.5 rounded-2xl text-sm font-semibold ${
                      isActive
                        ? 'text-purple-700 bg-purple-100/70'
                        : 'text-slate-600 hover:bg-purple-50 hover:text-purple-700'
                    }`
                  }
                >
                  <Icon className="w-4 h-4" />
                  <span>{link.name}</span>
                </NavLink>
              );
            })}

            <div className="pt-3 mt-2 border-t border-purple-100 space-y-3">
              <div className="flex items-center justify-between px-2">
                <div className="flex items-center space-x-3">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 flex items-center justify-center text-white font-bold text-xs">
                    {displayName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <p className="text-xs font-bold text-indigo-950">{displayName}</p>
                    <p className="text-[11px] text-slate-500">{user?.email}</p>
                  </div>
                </div>
                <span className="px-2.5 py-1 rounded-full bg-purple-50 text-purple-700 text-xs font-semibold">
                  {points} XP
                </span>
              </div>

              <button
                onClick={() => {
                  handleLogout();
                  setMobileMenuOpen(false);
                }}
                className="w-full flex items-center justify-center space-x-2 px-4 py-2.5 rounded-full bg-rose-50 text-rose-600 text-xs font-semibold hover:bg-rose-100 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out</span>
              </button>
            </div>
          </div>
        )}
      </header>

      {/* Main Student Portal Content */}
      <main className="flex-1 flex flex-col">
        <Outlet />
      </main>
    </div>
  );
};

export default StudentLayout;
