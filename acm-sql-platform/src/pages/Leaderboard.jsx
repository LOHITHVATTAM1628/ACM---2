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
const AnimatedXP = ({ value, suffix = '', duration = 750 }) => {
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

    const tick = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(target * eased));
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

// Subtle laurel branch SVG framing each rank medal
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

// Loading skeleton aligned to the centered 1320px layout
const LeaderboardSkeleton = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Loading leaderboard">
    <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-end pt-4">
      <div className="order-2 md:order-1 bg-white border border-[#E9E5FA] rounded-2xl p-6 flex flex-col items-center space-y-3 h-44">
        <div className="lb-skeleton w-12 h-12 rounded-full" />
        <div className="lb-skeleton w-32 h-4 rounded-full" />
        <div className="lb-skeleton w-16 h-3 rounded-full" />
        <div className="lb-skeleton w-36 h-4 rounded-full mt-1" />
      </div>
      <div className="order-1 md:order-2 bg-white border border-[#E9E5FA] rounded-2xl p-6 flex flex-col items-center space-y-3 h-52 md:-mt-3">
        <div className="lb-skeleton w-14 h-14 rounded-full" />
        <div className="lb-skeleton w-36 h-5 rounded-full" />
        <div className="lb-skeleton w-20 h-3 rounded-full" />
        <div className="lb-skeleton w-40 h-4 rounded-full mt-1" />
      </div>
      <div className="order-3 bg-white border border-[#E9E5FA] rounded-2xl p-6 flex flex-col items-center space-y-3 h-44">
        <div className="lb-skeleton w-12 h-12 rounded-full" />
        <div className="lb-skeleton w-32 h-4 rounded-full" />
        <div className="lb-skeleton w-16 h-3 rounded-full" />
        <div className="lb-skeleton w-36 h-4 rounded-full mt-1" />
      </div>
    </div>

    <div className="saas-card p-6 space-y-4">
      {[0, 1, 2, 3, 4].map((row) => (
        <div key={row} className="flex items-center justify-between gap-4 py-1.5">
          <div className="flex items-center gap-4 flex-1">
            <div className="lb-skeleton w-10 h-4 rounded-full" />
            <div className="lb-skeleton w-8 h-8 rounded-full shrink-0" />
            <div className="lb-skeleton w-36 h-4 rounded-full" />
          </div>
          <div className="lb-skeleton w-16 h-5 rounded-full hidden sm:block" />
          <div className="lb-skeleton w-16 h-4 rounded-full hidden sm:block" />
          <div className="lb-skeleton w-20 h-6 rounded-full" />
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
    const fetchLeaderboard = async (showLoading = true) => {
      if (showLoading) setLoading(true);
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
        if (showLoading) setLoading(false);
      }
    };

    const refreshVisibleLeaderboard = () => {
      if (document.visibilityState === 'visible') {
        void fetchLeaderboard(false);
      }
    };

    void fetchLeaderboard();
    window.addEventListener('focus', refreshVisibleLeaderboard);
    document.addEventListener('visibilitychange', refreshVisibleLeaderboard);

    const profilesChannel = supabase
      .channel('leaderboard-profile-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => { void fetchLeaderboard(false); }
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', refreshVisibleLeaderboard);
      document.removeEventListener('visibilitychange', refreshVisibleLeaderboard);
      supabase.removeChannel(profilesChannel);
    };
  }, []);

  const resolveName = (student) => {
    const raw =
      student?.name ||
      student?.full_name ||
      student?.email?.split('@')[0] ||
      'ACM Contestant';
    return raw.includes('@') ? raw.split('@')[0] : raw;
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
    <div className="flex-1 w-full bg-[#F8F7FF] text-[#19163B] py-6">
      {/* Centered 1320px Container (identical to Dashboard and ContestHub) */}
      <div className="app-container space-y-6">
        {/* Header Section */}
        <header className="mbu-enter flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-md bg-white border border-[#E2D9FD] text-[#19163B] text-xs font-semibold">
              <Trophy className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
              <span>Live Chapter Rankings</span>
              <span className="relative flex h-2 w-2 ml-0.5" aria-hidden="true">
                <span className="lb-live-ping absolute inline-flex h-full w-full rounded-full bg-[#10B981]" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#10B981]" />
              </span>
            </div>

            <h1 className="font-display text-3xl sm:text-[36px] lg:text-[40px] font-bold tracking-tight text-[#19163B] leading-[1.15]">
              Global <span className="text-[#6D28D9]">Leaderboard</span>
            </h1>

            <p className="text-sm text-[#6B7280] max-w-2xl">
              Live ranking of ACM chapter members based on verified SQL challenge completions and daily streaks.
            </p>
          </div>

          {/* Aligned Search Box */}
          <div className="relative w-full md:w-72 shrink-0">
            <Search
              className="w-4 h-4 text-[#6B7280] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="text"
              placeholder="Search contestant..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              aria-label="Search contestant"
              className="w-full h-10 pl-10 pr-9 bg-white border border-[#DDD6FE] rounded-xl text-sm text-[#19163B] placeholder-[#9CA3AF] focus:outline-none focus:border-[#6D28D9] focus:ring-2 focus:ring-[#8B5CF6]/20 transition"
            />
            {searchTerm && (
              <button
                type="button"
                onClick={() => setSearchTerm('')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#6B7280] hover:text-[#19163B] hover:bg-[#F4F2FC] transition"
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
          <div className="saas-card p-10 text-center space-y-3 max-w-md mx-auto border-rose-200">
            <div className="w-11 h-11 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center mx-auto">
              <AlertCircle className="w-5 h-5 text-rose-500" />
            </div>
            <h2 className="text-base font-bold text-[#19163B]">Failed to load leaderboard</h2>
            <p className="text-xs text-rose-600 leading-relaxed">{error}</p>
          </div>
        ) : leaders.length === 0 ? (
          <div className="saas-card p-14 text-center space-y-3 max-w-md mx-auto border-dashed border-[#DDD6FE]">
            <div className="w-12 h-12 rounded-xl bg-[#F5F3FF] flex items-center justify-center mx-auto">
              <Users className="w-6 h-6 text-[#6D28D9]" />
            </div>
            <h2 className="text-base font-bold text-[#19163B]">No Contestants Yet</h2>
            <p className="text-sm text-[#6B7280] leading-relaxed">
              Solve the 21-Day SQL Challenges to earn points and claim the #1 spot on the leaderboard!
            </p>
          </div>
        ) : (
          <>
            {/* Top 3 Podium Cards (Desktop: 2, 1, 3 | Mobile: 1, 2, 3) */}
            {leaders.length >= 1 && !searchTerm && (
              <section
                aria-label="Top three contestants"
                className={`grid grid-cols-1 gap-5 items-end pt-5 ${
                  leaders.length === 1
                    ? 'max-w-md mx-auto'
                    : leaders.length === 2
                    ? 'md:grid-cols-2 max-w-3xl mx-auto'
                    : 'md:grid-cols-3'
                }`}
              >
                {/* Rank 2 (Silver-blue) */}
                {leaders.length >= 2 && (
                  <div className="lb-rise-in order-2 md:order-1" style={{ animationDelay: '0.06s' }}>
                    <div className="mbu-lift mbu-flame-wrap rounded-2xl bg-white border border-[#EAE6F7] px-6 py-6 flex flex-col items-center text-center">
                      <div className="flex items-center justify-center gap-1 mb-2.5">
                        <LaurelBranch side="left" color="#9EB0C9" className="w-6 h-11" />
                        <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#F1F5F9] to-[#CBD5E1] border-2 border-white shadow-sm flex items-center justify-center font-display font-bold text-lg text-[#19163B]">
                          2
                        </div>
                        <LaurelBranch side="right" color="#9EB0C9" className="w-6 h-11" />
                      </div>

                      <h3 className="font-display font-bold text-[#19163B] text-base truncate max-w-full">
                        {resolveName(leaders[1])}
                      </h3>
                      <p className="text-xs font-medium text-[#6B7280] mt-0.5 mb-3.5 capitalize">
                        {leaders[1]?.role || 'Student'}
                      </p>

                      <div className="flex items-center justify-center gap-3 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1 text-[#B45309]">
                          <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]/25 mbu-flame" aria-hidden="true" />
                          <span>{leaders[1]?.streak_count ?? 0}d streak</span>
                        </span>
                        <span className="h-3.5 w-px bg-[#E2E8F0]" aria-hidden="true" />
                        <span className="inline-flex items-center gap-1 text-[#6D28D9] font-bold">
                          <Star className="w-3.5 h-3.5 text-[#6D28D9] fill-[#8B5CF6]" aria-hidden="true" />
                          <span>
                            <AnimatedXP value={leaders[1]?.total_points ?? 0} suffix=" XP" />
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Rank 1 (Subtle Gold Champion) */}
                {leaders.length >= 1 && (
                  <div className="lb-rise-in order-1 md:order-2 md:-mt-3" style={{ animationDelay: '0.22s' }}>
                    <div className="lb-hover-lift relative transition-transform duration-200 hover:-translate-y-1">
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-20 inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#F59E0B] text-white text-[10px] font-bold uppercase tracking-wider shadow-sm whitespace-nowrap">
                        <Crown className="w-3 h-3 fill-white" aria-hidden="true" />
                        <span>Champion</span>
                      </div>

                      <div className="lb-champ-glow mbu-flame-wrap rounded-2xl bg-[#FFFBEB] border border-[#FDE68A] px-6 pt-8 pb-7 flex flex-col items-center text-center">
                        <div className="flex items-center justify-center gap-1.5 mb-2.5">
                          <LaurelBranch side="left" color="#EAB308" className="w-7 h-12" />
                          <div className="w-12 h-12 rounded-full bg-gradient-to-b from-[#FDE047] to-[#F59E0B] border-2 border-[#FEF9C3] shadow-sm flex items-center justify-center font-display font-extrabold text-xl text-[#19163B]">
                            1
                          </div>
                          <LaurelBranch side="right" color="#EAB308" className="w-7 h-12" />
                        </div>

                        <h3 className="font-display font-bold text-[#19163B] text-lg truncate max-w-full">
                          {resolveName(leaders[0])}
                        </h3>
                        <p className="text-xs font-medium text-[#6B7280] mt-0.5 mb-4 capitalize">
                          {leaders[0]?.role || 'Student'}
                        </p>

                        <div className="flex items-center justify-center gap-3 text-xs font-semibold">
                          <span className="inline-flex items-center gap-1 text-[#B45309]">
                            <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]/25 mbu-flame" aria-hidden="true" />
                            <span>{leaders[0]?.streak_count ?? 0}d streak</span>
                          </span>
                          <span className="h-3.5 w-px bg-[#FDE68A]" aria-hidden="true" />
                          <span className="inline-flex items-center gap-1 text-[#6D28D9] font-bold">
                            <Star className="w-3.5 h-3.5 text-[#6D28D9] fill-[#8B5CF6]" aria-hidden="true" />
                            <span>
                              <AnimatedXP value={leaders[0]?.total_points ?? 0} suffix=" XP" />
                            </span>
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* Rank 3 (Soft bronze-pink) */}
                {leaders.length >= 3 && (
                  <div className="lb-rise-in order-3" style={{ animationDelay: '0.14s' }}>
                    <div className="mbu-lift mbu-flame-wrap rounded-2xl bg-white border border-[#EAE6F7] px-6 py-6 flex flex-col items-center text-center">
                      <div className="flex items-center justify-center gap-1 mb-2.5">
                        <LaurelBranch side="left" color="#D28F78" className="w-6 h-11" />
                        <div className="w-11 h-11 rounded-full bg-gradient-to-b from-[#F9D5C6] to-[#D48A6E] border-2 border-white shadow-sm flex items-center justify-center font-display font-bold text-lg text-[#19163B]">
                          3
                        </div>
                        <LaurelBranch side="right" color="#D28F78" className="w-6 h-11" />
                      </div>

                      <h3 className="font-display font-bold text-[#19163B] text-base truncate max-w-full">
                        {resolveName(leaders[2])}
                      </h3>
                      <p className="text-xs font-medium text-[#6B7280] mt-0.5 mb-3.5 capitalize">
                        {leaders[2]?.role || 'Student'}
                      </p>

                      <div className="flex items-center justify-center gap-3 text-xs font-semibold">
                        <span className="inline-flex items-center gap-1 text-[#B45309]">
                          <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]/25 mbu-flame" aria-hidden="true" />
                          <span>{leaders[2]?.streak_count ?? 0}d streak</span>
                        </span>
                        <span className="h-3.5 w-px bg-[#F3D2C8]" aria-hidden="true" />
                        <span className="inline-flex items-center gap-1 text-[#6D28D9] font-bold">
                          <Star className="w-3.5 h-3.5 text-[#6D28D9] fill-[#8B5CF6]" aria-hidden="true" />
                          <span>
                            <AnimatedXP value={leaders[2]?.total_points ?? 0} suffix=" XP" />
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </section>
            )}

            {/* Full Rankings Table */}
            <section aria-label="Rankings table" className="saas-card overflow-hidden">
              {filteredLeaders.length === 0 ? (
                <div className="p-12 text-center space-y-3">
                  <div className="w-11 h-11 rounded-xl bg-[#F5F3FF] flex items-center justify-center mx-auto">
                    <Search className="w-5 h-5 text-[#6D28D9]" />
                  </div>
                  <h3 className="text-sm font-bold text-[#19163B]">
                    No contestants matching &ldquo;{searchTerm}&rdquo;
                  </h3>
                  <p className="text-xs text-[#6B7280]">
                    Try checking the spelling or search by name or email.
                  </p>
                  <button
                    type="button"
                    onClick={() => setSearchTerm('')}
                    className="mbu-btn-press inline-flex items-center gap-1.5 h-9 px-4 rounded-lg bg-[#F5F3FF] hover:bg-[#EDE9FE] text-[#6D28D9] text-xs font-semibold"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Clear search</span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Desktop & Tablet Table */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full table-fixed text-left text-sm">
                      <thead className="bg-[#F8F7FF] border-b border-[#E9E5FA] text-[11px] uppercase font-semibold text-[#6B7280] tracking-wider">
                        <tr>
                          <th className="py-3.5 px-5 w-[13%]">
                            <span className="inline-flex items-center gap-1.5">
                              <Crown className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                              <span>Rank</span>
                            </span>
                          </th>
                          <th className="py-3.5 px-5 w-[39%]">
                            <span className="inline-flex items-center gap-1.5">
                              <Users className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                              <span>Contestant</span>
                            </span>
                          </th>
                          <th className="py-3.5 px-5 w-[16%] text-center">
                            <span className="inline-flex items-center gap-1.5">
                              <User className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                              <span>Role</span>
                            </span>
                          </th>
                          <th className="py-3.5 px-5 w-[16%] text-center">
                            <span className="inline-flex items-center gap-1.5">
                              <Flame className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                              <span>Streak</span>
                            </span>
                          </th>
                          <th className="py-3.5 px-5 w-[16%] text-right">
                            <span className="inline-flex items-center justify-end gap-1.5">
                              <Star className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                              <span>Total XP</span>
                            </span>
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3F0FC]">
                        {filteredLeaders.map((student, index) => {
                          const isCurrent = currentUser?.id === student.id;
                          const studentName = resolveName(student);
                          const delay = `${Math.min(index, 12) * 0.03}s`;

                          return (
                            <tr
                              key={student.id || index}
                              style={{ animationDelay: delay }}
                              className={`lb-row-in group mbu-flame-wrap transition-colors duration-150 ${
                                isCurrent
                                  ? 'bg-[#F5F3FF] shadow-[inset_3px_0_0_#6D28D9]'
                                  : 'bg-white hover:bg-[#F8F7FF]'
                              }`}
                            >
                              <td className="py-3 px-5 whitespace-nowrap">
                                {index === 0 ? (
                                  <span className="inline-flex items-center gap-2 font-bold text-[#B45309]">
                                    <Crown className="w-4 h-4 text-[#F59E0B] fill-[#F59E0B]" aria-hidden="true" />
                                    <span>#1</span>
                                  </span>
                                ) : index === 1 ? (
                                  <span className="inline-flex items-center gap-2 font-bold text-[#475569]">
                                    <Crown className="w-4 h-4 text-[#94A3B8] fill-[#94A3B8]" aria-hidden="true" />
                                    <span>#2</span>
                                  </span>
                                ) : index === 2 ? (
                                  <span className="inline-flex items-center gap-2 font-bold text-[#9A553B]">
                                    <Crown className="w-4 h-4 text-[#C97E62] fill-[#C97E62]" aria-hidden="true" />
                                    <span>#3</span>
                                  </span>
                                ) : (
                                  <span className="inline-flex items-center font-semibold text-[#6B7280] pl-1">
                                    #{index + 1}
                                  </span>
                                )}
                              </td>

                              <td className="py-3 px-5">
                                <div className="flex items-center gap-3 min-w-0">
                                  <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] flex items-center justify-center font-bold text-xs text-white shrink-0 transition-transform duration-200 group-hover:scale-105">
                                    {studentName.charAt(0).toUpperCase()}
                                  </div>
                                  <div className="flex items-center gap-2 min-w-0">
                                    <span className="font-semibold text-[#19163B] truncate" title={studentName}>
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

                              <td className="py-3 px-5 text-center">
                                <span className="inline-block capitalize text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#E2D9FD]">
                                  {student.role || 'student'}
                                </span>
                              </td>

                              <td className="py-3 px-5 text-center whitespace-nowrap">
                                <span className="inline-flex items-center gap-1 text-[#B45309] font-semibold text-xs">
                                  <Flame className="w-3.5 h-3.5 text-[#F59E0B] fill-[#F59E0B]/25 mbu-flame" aria-hidden="true" />
                                  <span>{student.streak_count ?? 0} days</span>
                                </span>
                              </td>

                              <td className="py-3 px-5 text-right whitespace-nowrap">
                                <span className="inline-flex items-center px-3 py-1 rounded-full bg-[#F5F3FF] text-[#6D28D9] font-bold text-xs border border-[#E2D9FD]">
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
                  <div className="md:hidden divide-y divide-[#F3F0FC]">
                    {filteredLeaders.map((student, index) => {
                      const isCurrent = currentUser?.id === student.id;
                      const studentName = resolveName(student);

                      return (
                        <div
                          key={student.id || index}
                          className={`p-4 flex items-center justify-between gap-3 ${
                            isCurrent
                              ? 'bg-[#F5F3FF] shadow-[inset_3px_0_0_#6D28D9]'
                              : 'bg-white hover:bg-[#F8F7FF]'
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
                              <span className="text-xs font-bold text-[#6B7280]">
                                #{index + 1}
                              </span>
                            </div>

                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#3B82F6] to-[#1D4ED8] flex items-center justify-center font-bold text-xs text-white shrink-0">
                              {studentName.charAt(0).toUpperCase()}
                            </div>

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 min-w-0">
                                <span className="font-semibold text-sm text-[#19163B] truncate">
                                  {studentName}
                                </span>
                                {isCurrent && (
                                  <span className="px-1.5 py-0.5 text-[10px] font-bold rounded-full bg-[#6D28D9] text-white shrink-0">
                                    You
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-2 mt-1">
                                <span className="capitalize text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9]">
                                  {student.role || 'student'}
                                </span>
                                <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#B45309]">
                                  <Flame className="w-3 h-3 text-[#F59E0B]" aria-hidden="true" />
                                  <span>{student.streak_count ?? 0}d</span>
                                </span>
                              </div>
                            </div>
                          </div>

                          <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-[#F5F3FF] text-[#6D28D9] font-bold text-xs border border-[#E2D9FD] whitespace-nowrap shrink-0">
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
