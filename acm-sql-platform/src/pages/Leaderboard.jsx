import React, { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import {
  Trophy,
  Flame,
  Crown,
  Search,
  Users,
  User,
  Star,
  AlertCircle,
  X,
} from 'lucide-react';

// Smooth count-up that respects prefers-reduced-motion
const AnimatedXP = ({ value, suffix = '', duration = 850 }) => {
  const target = Number(value) || 0;
  const [display, setDisplay] = useState(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return target;
    }
    return 0;
  });

  useEffect(() => {
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setDisplay(target);
      return;
    }
    let frameId;
    const startTime = performance.now();
    const startVal = 0;

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(startVal + (target - startVal) * eased));
      if (progress < 1) {
        frameId = requestAnimationFrame(tick);
      }
    };

    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [target, duration]);

  return (
    <>
      {display.toLocaleString()}
      {suffix}
    </>
  );
};

// Decorative laurel branch SVG framing each rank medal
const LaurelBranch = ({ side = 'left', color = '#F59E0B', className = '' }) => (
  <svg
    viewBox="0 0 36 60"
    fill="none"
    aria-hidden="true"
    className={`${className} ${side === 'right' ? '-scale-x-100' : ''}`}
  >
    <path
      d="M28 54C16 46 11 32 15 14"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      opacity="0.7"
    />
    <ellipse cx="14" cy="14" rx="5.2" ry="2.6" transform="rotate(-55 14 14)" fill={color} opacity="0.9" />
    <ellipse cx="10.5" cy="22" rx="5.6" ry="2.7" transform="rotate(-25 10.5 22)" fill={color} opacity="0.85" />
    <ellipse cx="18.5" cy="21" rx="5.2" ry="2.4" transform="rotate(20 18.5 21)" fill={color} opacity="0.65" />
    <ellipse cx="9.5" cy="31" rx="5.8" ry="2.8" transform="rotate(-5 9.5 31)" fill={color} opacity="0.9" />
    <ellipse cx="18" cy="31" rx="5.4" ry="2.5" transform="rotate(35 18 31)" fill={color} opacity="0.68" />
    <ellipse cx="11.5" cy="40" rx="5.6" ry="2.7" transform="rotate(15 11.5 40)" fill={color} opacity="0.88" />
    <ellipse cx="20" cy="41" rx="5.3" ry="2.5" transform="rotate(52 20 41)" fill={color} opacity="0.65" />
    <ellipse cx="17.5" cy="48.5" rx="5.4" ry="2.6" transform="rotate(32 17.5 48.5)" fill={color} opacity="0.82" />
    <ellipse cx="25.5" cy="49.5" rx="5" ry="2.4" transform="rotate(68 25.5 49.5)" fill={color} opacity="0.62" />
  </svg>
);

// Small celebratory confetti pieces floating above the 1st-place card
const ChampionConfetti = () => {
  const pieces = [
    { top: '-18px', left: '12%', w: '8px', h: '3px', bg: '#F59E0B', rot: '-28deg', delay: '0s' },
    { top: '-26px', left: '24%', w: '5px', h: '5px', bg: '#FCD34D', rot: '18deg', delay: '0.4s', round: true },
    { top: '-14px', left: '30%', w: '7px', h: '3px', bg: '#A78BFA', rot: '42deg', delay: '0.8s' },
    { top: '-24px', right: '26%', w: '8px', h: '3px', bg: '#FBBF24', rot: '-35deg', delay: '0.3s' },
    { top: '-12px', right: '18%', w: '6px', h: '6px', bg: '#F59E0B', rot: '22deg', delay: '0.7s', round: true },
    { top: '-22px', right: '10%', w: '9px', h: '3px', bg: '#FCD34D', rot: '50deg', delay: '1.1s' },
    { top: '8px', left: '-12px', w: '7px', h: '3px', bg: '#FCD34D', rot: '-60deg', delay: '0.5s' },
    { top: '12px', right: '-11px', w: '7px', h: '3px', bg: '#8B5CF6', rot: '55deg', delay: '0.9s' },
  ];

  return (
    <div className="pointer-events-none select-none" aria-hidden="true">
      {pieces.map((p, idx) => (
        <span
          key={idx}
          className="lb-confetti absolute z-10"
          style={{
            top: p.top,
            left: p.left,
            right: p.right,
            width: p.w,
            height: p.h,
            backgroundColor: p.bg,
            borderRadius: p.round ? '9999px' : '2px',
            '--lb-rot': p.rot,
            animationDelay: p.delay,
          }}
        />
      ))}
    </div>
  );
};

// Bottom wave tint inside each podium card
const CardBottomWaves = ({ backColor, frontColor }) => (
  <svg
    viewBox="0 0 400 80"
    preserveAspectRatio="none"
    aria-hidden="true"
    className="absolute bottom-0 left-0 right-0 w-full h-16 pointer-events-none select-none"
  >
    <path
      d="M0,44 C90,14 170,66 260,34 C320,12 365,30 400,20 L400,80 L0,80 Z"
      fill={backColor}
      opacity="0.65"
    />
    <path
      d="M0,58 C110,30 210,76 320,42 C360,30 385,38 400,34 L400,80 L0,80 Z"
      fill={frontColor}
      opacity="0.85"
    />
  </svg>
);

// Loading skeleton matching the podium (2, 1, 3) and rankings table
const LeaderboardSkeleton = () => (
  <div className="space-y-8" aria-busy="true" aria-label="Loading leaderboard">
    <div className="grid grid-cols-1 md:grid-cols-[1fr_1.12fr_1fr] gap-6 items-end pt-6">
      <div className="order-2 md:order-1 bg-white/80 border border-white rounded-3xl p-6 flex flex-col items-center space-y-3 h-52">
        <div className="lb-skeleton w-14 h-14 rounded-full" />
        <div className="lb-skeleton w-32 h-5 rounded-full" />
        <div className="lb-skeleton w-16 h-3 rounded-full" />
        <div className="lb-skeleton w-40 h-4 rounded-full mt-2" />
      </div>
      <div className="order-1 md:order-2 bg-white/90 border border-white rounded-3xl p-8 flex flex-col items-center space-y-3 h-60 md:-mt-4">
        <div className="lb-skeleton w-16 h-16 rounded-full" />
        <div className="lb-skeleton w-36 h-6 rounded-full" />
        <div className="lb-skeleton w-20 h-3 rounded-full" />
        <div className="lb-skeleton w-44 h-4 rounded-full mt-2" />
      </div>
      <div className="order-3 bg-white/80 border border-white rounded-3xl p-6 flex flex-col items-center space-y-3 h-52">
        <div className="lb-skeleton w-14 h-14 rounded-full" />
        <div className="lb-skeleton w-32 h-5 rounded-full" />
        <div className="lb-skeleton w-16 h-3 rounded-full" />
        <div className="lb-skeleton w-40 h-4 rounded-full mt-2" />
      </div>
    </div>

    <div className="bg-white/80 backdrop-blur-xl border border-white rounded-3xl p-6 space-y-4 shadow-[0_18px_48px_-14px_rgba(109,40,217,0.12)]">
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="flex items-center justify-between gap-4 py-2">
          <div className="flex items-center gap-4 flex-1">
            <div className="lb-skeleton w-10 h-5 rounded-full" />
            <div className="lb-skeleton w-9 h-9 rounded-full shrink-0" />
            <div className="lb-skeleton w-36 h-4 rounded-full" />
          </div>
          <div className="lb-skeleton w-16 h-6 rounded-full hidden sm:block" />
          <div className="lb-skeleton w-16 h-4 rounded-full hidden sm:block" />
          <div className="lb-skeleton w-20 h-7 rounded-full" />
        </div>
      ))}
    </div>
  </div>
);

const Leaderboard = () => {
  const { user: currentUser, profile } = useAuth();
  const { isLeaderboardVisible } = useEvent();
  const [leaders, setLeaders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');

  useEffect(() => {
    const fetchLeaderboard = async () => {
      setLoading(true);
      setError(null);
      try {
        // Query live student profiles ordered by total XP points using `name` column
        const { data, error: fetchErr } = await supabase
          .from('profiles')
          .select('id, name, email, role, total_points, streak_count')
          .order('total_points', { ascending: false })
          .limit(100);

        if (fetchErr) throw fetchErr;
        setLeaders(data || []);
      } catch (err) {
        console.error('Error fetching live leaderboard rankings:', err);
        setError(err.message);
        setLeaders([]);
      } finally {
        setLoading(false);
      }
    };

    fetchLeaderboard();
  }, []);

  const resolveName = (student) => {
    const rawName = student?.name || student?.full_name;
    if (rawName && !rawName.includes('@')) {
      return rawName;
    }
    const emailPrefix = (rawName && rawName.includes('@') ? rawName : student?.email)?.split('@')[0];
    if (emailPrefix) {
      return emailPrefix
        .replace(/[._-]+/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
    }
    return 'ACM Contestant';
  };

  const filteredLeaders = leaders.filter((student) =>
    resolveName(student).toLowerCase().includes(searchTerm.toLowerCase()) ||
    (student.email && student.email.toLowerCase().includes(searchTerm.toLowerCase()))
  );

  if (!isLeaderboardVisible && profile?.role !== 'admin') {
    return (
      <div className="min-h-screen bg-[#f7f6fd] text-indigo-950 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white/90 border border-purple-100 rounded-3xl p-8 text-center shadow-lavender space-y-3">
          <Trophy className="w-10 h-10 text-purple-400 mx-auto" />
          <h2 className="font-display text-lg font-bold text-indigo-950">Leaderboard Hidden</h2>
          <p className="text-xs text-slate-500 leading-relaxed">
            The chapter leaderboard is currently hidden by administrators. Check back later!
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex-1 min-h-full w-full overflow-x-clip bg-gradient-to-br from-[#F4F1FE] via-[#F7F5FE] to-[#ECE7FE] text-[#12104A] py-8 sm:py-10 px-4 sm:px-6 lg:px-8">
      {/* Decorative flowing wave shapes (especially prominent at top right) */}
      <div className="pointer-events-none select-none absolute inset-0 overflow-hidden" aria-hidden="true">
        <svg
          viewBox="0 0 1440 460"
          preserveAspectRatio="xMaxYMin slice"
          className="absolute -top-6 right-0 w-full min-w-[780px] h-[360px] sm:h-[440px]"
        >
          <defs>
            <linearGradient id="lb-wave-top-1" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#A78BFA" stopOpacity="0.22" />
              <stop offset="55%" stopColor="#8B5CF6" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#6D28D9" stopOpacity="0.38" />
            </linearGradient>
            <linearGradient id="lb-wave-top-2" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#C4B5FD" stopOpacity="0.35" />
              <stop offset="100%" stopColor="#7C3AED" stopOpacity="0.28" />
            </linearGradient>
          </defs>
          <path
            d="M680,0 C820,90 960,20 1120,115 C1245,188 1355,165 1440,120 L1440,0 Z"
            fill="url(#lb-wave-top-1)"
          />
          <path
            d="M840,0 C950,120 1100,85 1235,195 C1320,262 1390,275 1440,260 L1440,0 Z"
            fill="url(#lb-wave-top-2)"
          />
          <path
            d="M1080,0 C1185,115 1280,155 1350,245 C1390,295 1420,330 1440,350 L1440,0 Z"
            fill="#8B5CF6"
            opacity="0.16"
          />
        </svg>

        <svg
          viewBox="0 0 1440 260"
          preserveAspectRatio="none"
          className="absolute bottom-0 left-0 w-full h-44 opacity-60"
        >
          <path
            d="M0,120 C240,200 460,60 720,140 C980,220 1200,90 1440,150 L1440,260 L0,260 Z"
            fill="#DDD6FE"
            opacity="0.4"
          />
          <path
            d="M0,185 C320,125 600,245 920,175 C1150,125 1320,190 1440,170 L1440,260 L0,260 Z"
            fill="#C4B5FD"
            opacity="0.28"
          />
        </svg>
      </div>

      <div className="relative z-10 max-w-6xl mx-auto space-y-8 sm:space-y-10">
        {/* Header Section */}
        <header className="flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#E8E1FF] to-[#DDD6FE]/90 border border-[#C4B5FD]/60 text-[#12104A] text-xs font-semibold shadow-sm">
              <Trophy className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
              <span>Live Chapter Rankings</span>
              <span className="relative flex h-2.5 w-2.5 ml-0.5" aria-hidden="true">
                <span className="lb-live-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981]" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#10B981]" />
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-5xl font-extrabold tracking-tight text-[#12104A] leading-tight">
              Global{' '}
              <span className="bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] bg-clip-text text-transparent">
                Leaderboard
              </span>
            </h1>

            <p className="text-sm sm:text-[15px] text-[#4B5563] max-w-2xl leading-relaxed">
              Live ranking of ACM chapter members based on verified SQL challenge completions and daily streaks.
            </p>
          </div>

          {/* Search box */}
          <div className="relative w-full md:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#4B5563] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search contestant..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search contestant"
              className="w-full pl-10 pr-9 py-2.5 bg-white/90 backdrop-blur-md border border-[#DDD6FE] rounded-full text-sm text-[#12104A] placeholder-[#6B7280] shadow-[0_6px_20px_-8px_rgba(109,40,217,0.18)] focus:outline-none focus:border-[#8B5CF6] focus:ring-2 focus:ring-[#8B5CF6]/25 transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-[#6B7280] hover:text-[#12104A] hover:bg-[#EDE9FE] transition"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </header>

        {/* States */}
        {loading ? (
          <LeaderboardSkeleton />
        ) : error && leaders.length === 0 ? (
          <div className="p-12 text-center bg-white/85 backdrop-blur-xl border border-rose-200 rounded-3xl space-y-3 max-w-md mx-auto shadow-[0_18px_48px_-14px_rgba(109,40,217,0.12)]">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6 text-rose-500" />
            </div>
            <h2 className="text-base font-bold text-[#12104A]">Failed to load leaderboard</h2>
            <p className="text-xs text-rose-600 leading-relaxed">{error}</p>
          </div>
        ) : leaders.length === 0 ? (
          <div className="p-14 text-center bg-white/85 backdrop-blur-xl border border-dashed border-[#C4B5FD] rounded-3xl space-y-3 max-w-md mx-auto shadow-[0_18px_48px_-14px_rgba(109,40,217,0.12)]">
            <div className="w-14 h-14 rounded-2xl bg-[#EDE9FE] flex items-center justify-center mx-auto">
              <Users className="w-7 h-7 text-[#6D28D9]" />
            </div>
            <h2 className="text-base font-bold text-[#12104A]">No Contestants Yet</h2>
            <p className="text-xs text-[#4B5563] leading-relaxed">
              Solve the 21-Day SQL Challenges to earn points and claim the #1 spot on the leaderboard!
            </p>
          </div>
        ) : (
          <>
            {/* Podium Top 3 Cards (Desktop: 2, 1, 3 | Mobile: 1, 2, 3) */}
            {leaders.length >= 1 && !searchTerm && (
              <section
                aria-label="Top three contestants"
                className={`grid grid-cols-1 gap-6 items-end pt-6 pb-1 ${
                  leaders.length === 1
                    ? 'max-w-md mx-auto'
                    : leaders.length === 2
                    ? 'md:grid-cols-2 max-w-3xl mx-auto'
                    : 'md:grid-cols-[1fr_1.14fr_1fr]'
                }`}
              >
                {/* Rank 2 (Silver-blue) */}
                {leaders.length >= 2 && (
                  <div
                    className="lb-rise-in order-2 md:order-1"
                    style={{ animationDelay: '0.08s' }}
                  >
                    <div className="lb-hover-lift relative overflow-hidden rounded-3xl bg-gradient-to-b from-white via-[#F8FAFF] to-[#EBF2FD] border border-[#CBD5E1]/80 px-6 pt-7 pb-6 flex flex-col items-center text-center shadow-[0_14px_34px_-12px_rgba(71,85,105,0.18)] transition-transform duration-300 hover:-translate-y-1.5">
                      <CardBottomWaves backColor="#DDE8F9" frontColor="#EDF3FC" />

                      <div className="relative z-10 flex flex-col items-center w-full">
                        <div className="flex items-center justify-center gap-1 mb-3">
                          <LaurelBranch side="left" color="#9EB0C9" className="w-7 h-12" />
                          <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#F1F5F9] via-[#CBD5E1] to-[#94A3B8] p-[3px] shadow-[0_6px_14px_-4px_rgba(100,116,139,0.45)] flex items-center justify-center">
                            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#E2E8F0] to-[#B6C3D4] border border-white/80 flex items-center justify-center font-display font-extrabold text-xl text-[#12104A]">
                              2
                            </div>
                          </div>
                          <LaurelBranch side="right" color="#9EB0C9" className="w-7 h-12" />
                        </div>

                        <h3 className="font-display font-extrabold text-[#12104A] text-lg truncate max-w-full">
                          {resolveName(leaders[1])}
                        </h3>
                        <p className="text-xs font-medium text-[#4B5563] mt-0.5 mb-4 capitalize">
                          {leaders[1]?.role || 'Student'}
                        </p>

                        <div className="flex items-center justify-center gap-3 text-xs sm:text-[13px] pt-1">
                          <span className="inline-flex items-center gap-1 font-bold text-[#EA580C]">
                            <Flame className="w-4 h-4 text-[#F97316] fill-[#F97316]/35" aria-hidden="true" />
                            <span>{leaders[1]?.streak_count ?? 0}d streak</span>
                          </span>
                          <span className="h-4 w-px bg-[#CBD5E1]" aria-hidden="true" />
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#6D28D9]">
                            <Star className="w-4 h-4 text-[#7C3AED] fill-[#8B5CF6]" aria-hidden="true" />
                            <span>
                              <AnimatedXP value={leaders[1]?.total_points ?? 0} suffix=" XP" />
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Rank 1 (Gold Champion) */}
                {leaders.length >= 1 && (
                  <div
                    className="lb-rise-in order-1 md:order-2 md:-mt-5"
                    style={{ animationDelay: '0.38s' }}
                  >
                    <div className="lb-hover-lift relative transition-transform duration-300 hover:-translate-y-1.5">
                      <ChampionConfetti />

                      {/* Floating CHAMPION crown pill */}
                      <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-gradient-to-r from-[#FCD34D] via-[#FBBF24] to-[#F59E0B] text-[#12104A] text-xs font-extrabold uppercase tracking-wider shadow-[0_6px_18px_-4px_rgba(245,158,11,0.55)] whitespace-nowrap">
                        <Crown className="w-3.5 h-3.5 fill-[#12104A] text-[#12104A]" aria-hidden="true" />
                        <span>CHAMPION</span>
                      </div>

                      <div className="lb-champ-glow relative overflow-hidden rounded-3xl bg-gradient-to-b from-[#FFFDF5] via-[#FFF6DC] to-[#FFE7A3] border-2 border-[#F59E0B] px-6 sm:px-8 pt-9 pb-7 flex flex-col items-center text-center">
                        <CardBottomWaves backColor="#FCD87A" frontColor="#FEEB9F" />

                        <div className="relative z-10 flex flex-col items-center w-full">
                          <div className="flex items-center justify-center gap-1.5 mb-3">
                            <LaurelBranch side="left" color="#EAB308" className="w-8 h-14" />
                            <div className="w-14 h-14 rounded-full bg-gradient-to-b from-[#FEF08A] via-[#FACC15] to-[#D97706] p-[3px] shadow-[0_8px_20px_-4px_rgba(217,119,6,0.5)] flex items-center justify-center">
                              <div className="w-full h-full rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border border-[#FEF9C3] flex items-center justify-center font-display font-black text-2xl text-[#12104A]">
                                1
                              </div>
                            </div>
                            <LaurelBranch side="right" color="#EAB308" className="w-8 h-14" />
                          </div>

                          <h3 className="font-display font-extrabold text-[#12104A] text-xl sm:text-2xl truncate max-w-full">
                            {resolveName(leaders[0])}
                          </h3>
                          <p className="text-xs font-medium text-[#4B5563] mt-0.5 mb-5 capitalize">
                            {leaders[0]?.role || 'Student'}
                          </p>

                          <div className="flex items-center justify-center gap-3.5 text-sm pt-1">
                            <span className="inline-flex items-center gap-1 font-bold text-[#EA580C]">
                              <Flame className="w-4 h-4 text-[#F97316] fill-[#F97316]/35" aria-hidden="true" />
                              <span>{leaders[0]?.streak_count ?? 0}d streak</span>
                            </span>
                            <span className="h-4 w-px bg-[#F59E0B]/40" aria-hidden="true" />
                            <span className="inline-flex items-center gap-1 font-extrabold text-[#6D28D9]">
                              <Star className="w-4 h-4 text-[#7C3AED] fill-[#8B5CF6]" aria-hidden="true" />
                              <span>
                                <AnimatedXP value={leaders[0]?.total_points ?? 0} suffix=" XP" />
                              </span>
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Rank 3 (Soft bronze-pink) */}
                {leaders.length >= 3 && (
                  <div
                    className="lb-rise-in order-3"
                    style={{ animationDelay: '0.22s' }}
                  >
                    <div className="lb-hover-lift relative overflow-hidden rounded-3xl bg-gradient-to-b from-white via-[#FFF7F5] to-[#FCEBE6] border border-[#F3C8BC]/90 px-6 pt-7 pb-6 flex flex-col items-center text-center shadow-[0_14px_34px_-12px_rgba(180,104,76,0.18)] transition-transform duration-300 hover:-translate-y-1.5">
                      <CardBottomWaves backColor="#F8D8CE" frontColor="#FDEBE6" />

                      <div className="relative z-10 flex flex-col items-center w-full">
                        <div className="flex items-center justify-center gap-1 mb-3">
                          <LaurelBranch side="left" color="#D28F78" className="w-7 h-12" />
                          <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#FCE0D4] via-[#E19C82] to-[#B96E52] p-[3px] shadow-[0_6px_14px_-4px_rgba(185,110,82,0.45)] flex items-center justify-center">
                            <div className="w-full h-full rounded-full bg-gradient-to-b from-[#F5C7B6] to-[#D48A6E] border border-[#FFF5F2] flex items-center justify-center font-display font-extrabold text-xl text-[#12104A]">
                              3
                            </div>
                          </div>
                          <LaurelBranch side="right" color="#D28F78" className="w-7 h-12" />
                        </div>

                        <h3 className="font-display font-extrabold text-[#12104A] text-lg truncate max-w-full">
                          {resolveName(leaders[2])}
                        </h3>
                        <p className="text-xs font-medium text-[#4B5563] mt-0.5 mb-4 capitalize">
                          {leaders[2]?.role || 'Student'}
                        </p>

                        <div className="flex items-center justify-center gap-3 text-xs sm:text-[13px] pt-1">
                          <span className="inline-flex items-center gap-1 font-bold text-[#EA580C]">
                            <Flame className="w-4 h-4 text-[#F97316] fill-[#F97316]/35" aria-hidden="true" />
                            <span>{leaders[2]?.streak_count ?? 0}d streak</span>
                          </span>
                          <span className="h-4 w-px bg-[#E5BFB3]" aria-hidden="true" />
                          <span className="inline-flex items-center gap-1 font-extrabold text-[#6D28D9]">
                            <Star className="w-4 h-4 text-[#7C3AED] fill-[#8B5CF6]" aria-hidden="true" />
                            <span>
                              <AnimatedXP value={leaders[2]?.total_points ?? 0} suffix=" XP" />
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Full Rankings Table (Glass container) */}
            <section
              aria-label="Rankings table"
              className="bg-white/75 backdrop-blur-xl border border-white/90 rounded-3xl overflow-hidden shadow-[0_18px_48px_-14px_rgba(109,40,217,0.16)]"
            >
              {filteredLeaders.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#EDE9FE] flex items-center justify-center mx-auto">
                    <Search className="w-5 h-5 text-[#6D28D9]" />
                  </div>
                  <h3 className="text-base font-bold text-[#12104A]">
                    No contestants matching &ldquo;{searchTerm}&rdquo;
                  </h3>
                  <p className="text-xs text-[#4B5563]">
                    Try checking the spelling or search by name or email.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="mt-1 inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#EDE9FE] hover:bg-[#DDD6FE] text-[#6D28D9] text-xs font-bold transition"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear search</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop & Tablet Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-white/60 border-b border-[#E9E2FE] text-[11px] uppercase font-bold text-[#4B5563] tracking-wider">
                        <tr>
                          <th className="py-4 px-6">
                            <span className="inline-flex items-center gap-1.5">
                              <Crown className="w-4 h-4 text-[#6D28D9] fill-[#8B5CF6]/30" aria-hidden="true" />
                              <span>Rank</span>
                            </span>
                          </th>
                          <th className="py-4 px-6">
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="w-4 h-4 text-[#6D28D9] fill-[#8B5CF6]/20" aria-hidden="true" />
                              <span>Contestant</span>
                            </span>
                          </th>
                          <th className="py-4 px-6 text-center">
                            <span className="inline-flex items-center gap-1.5">
                              <User className="w-4 h-4 text-[#6D28D9] fill-[#8B5CF6]/20" aria-hidden="true" />
                              <span>Role</span>
                            </span>
                          </th>
                          <th className="py-4 px-6 text-center">
                            <span className="inline-flex items-center gap-1.5">
                              <Flame className="w-4 h-4 text-[#6D28D9] fill-[#8B5CF6]/25" aria-hidden="true" />
                              <span>Streak</span>
                            </span>
                          </th>
                          <th className="py-4 px-6 text-right">
                            <span className="inline-flex items-center justify-end gap-1.5">
                              <Star className="w-4 h-4 text-[#6D28D9] fill-[#8B5CF6]" aria-hidden="true" />
                              <span>Total XP</span>
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#EDE9FE]">
                        {filteredLeaders.map((student, index) => {
                          const isCurrent = currentUser?.id === student.id;
                          const studentName = resolveName(student);
                          const delay = `${Math.min(index, 12) * 0.04}s`;

                          return (
                            <tr
                              key={student.id || index}
                              style={{ animationDelay: delay }}
                              className={`lb-row-in transition-colors duration-200 ${
                                isCurrent
                                  ? 'bg-[#EDE9FE]/85 shadow-[inset_4px_0_0_#6D28D9]'
                                  : 'bg-white/40 hover:bg-[#F3EEFF]/80'
                              }`}
                            >
                              <td className="py-3.5 px-6 whitespace-nowrap">
                                {index === 0 ? (
                                  <span className="inline-flex items-center gap-2 font-extrabold text-[#D97706]">
                                    <Crown className="w-5 h-5 text-[#F59E0B] fill-[#F59E0B]" aria-hidden="true" />
                                    <span>#1</span>
                                  </span>
                                ) : index === 1 ? (
                                  <span className="inline-flex items-center gap-2 font-bold text-[#475569]">
                                    <Crown className="w-5 h-5 text-[#94A3B8] fill-[#94A3B8]" aria-hidden="true" />
                                    <span>#2</span>
                                  </span>
                                ) : index === 2 ? (
                                  <span className="inline-flex items-center gap-2 font-bold text-[#9A553B]">
                                    <Crown className="w-5 h-5 text-[#C97E62] fill-[#C97E62]" aria-hidden="true" />
                                    <span>#3</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center gap-2 font-bold text-[#4B5563] pl-1">
                                    #{index + 1}
                                  </span>
                                )}
                              </td>

                              <td className="py-3.5 px-6">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] flex items-center justify-center font-bold text-sm text-white shrink-0 shadow-[0_4px_10px_-2px_rgba(37,99,235,0.4)]">
                                    {studentName.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-bold text-[#12104A] truncate">
                                      {studentName}
                                    </span>
                                    {isCurrent && (
                                      <span className="px-2 py-0.5 text-[10px] font-bold rounded-full bg-[#6D28D9] text-white shrink-0">
                                        You
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </td>

                              <td className="py-3.5 px-6 text-center">
                                <span className="inline-block capitalize text-xs font-semibold px-3.5 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] border border-[#DDD6FE]">
                                  {student.role || 'student'}
                                </span>
                              </td>

                              <td className="py-3.5 px-6 text-center whitespace-nowrap">
                                <span className="inline-flex items-center gap-1.5 text-[#EA580C] font-bold text-sm">
                                  <Flame className="w-4 h-4 text-[#F97316] fill-[#F97316]/35" aria-hidden="true" />
                                  <span>{student.streak_count ?? 0} days</span>
                                </span>
                              </td>

                              <td className="py-3.5 px-6 text-right whitespace-nowrap">
                                <span className="inline-flex items-center px-4 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] font-extrabold text-sm">
                                  <AnimatedXP value={student.total_points ?? 0} suffix=" pts" />
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Mobile Stacked Cards */}
                  <div className="md:hidden divide-y divide-[#EDE9FE]">
                    {filteredLeaders.map((student, index) => {
                      const isCurrent = currentUser?.id === student.id;
                      const studentName = resolveName(student);
                      const delay = `${Math.min(index, 12) * 0.04}s`;

                      return (
                        <div
                          key={student.id || index}
                          style={{ animationDelay: delay }}
                          className={`lb-row-in p-4 flex items-center justify-between gap-3 transition-colors ${
                            isCurrent
                              ? 'bg-[#EDE9FE]/85 shadow-[inset_4px_0_0_#6D28D9]'
                              : 'bg-white/50 hover:bg-[#F3EEFF]/80'
                          }`}
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-8 shrink-0 flex flex-col items-center justify-center">
                              {index === 0 ? (
                                <Crown className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" aria-hidden="true" />
                              ) : index === 1 ? (
                                <Crown className="w-4 h-4 text-[#94A3B8] fill-[#94A3B8]" aria-hidden="true" />
                              ) : index === 2 ? (
                                <Crown className="w-4 h-4 text-[#C97E62] fill-[#C97E62]" aria-hidden="true" />
                              ) : null}
                              <span
                                className={`text-xs font-extrabold ${
                                  index === 0
                                    ? 'text-[#D97706]'
                                    : index === 1
                                    ? 'text-[#475569]'
                                    : index === 2
                                    ? 'text-[#9A553B]'
                                    : 'text-[#4B5563]'
                                }`}
                              >
                                #{index + 1}
                              </span>
                            </div>

                            <div className="w-9 h-9 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] flex items-center justify-center font-bold text-sm text-white shrink-0 shadow-sm">
                              {studentName.charAt(0).toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-bold text-sm text-[#12104A] truncate">
                                  {studentName}
                                </span>
                                {isCurrent && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#6D28D9] text-white shrink-0">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="capitalize text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EDE9FE] text-[#6D28D9]">
                                  {student.role || 'student'}
                                </span>
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-[#EA580C]">
                                  <Flame className="w-3 h-3 text-[#F97316] fill-[#F97316]/35" aria-hidden="true" />
                                  <span>{student.streak_count ?? 0}d</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#EDE9FE] text-[#6D28D9] font-extrabold text-xs whitespace-nowrap shrink-0">
                            <AnimatedXP value={student.total_points ?? 0} suffix=" pts" />
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  );
};

export default Leaderboard;
