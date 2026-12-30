import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useEvent } from '../../context/EventContext';
import { supabase } from '../../lib/supabase';
import {
  Flame,
  Trophy,
  Calendar,
  ArrowRight,
  Play,
  Check,
  Loader2,
  Lock,
  LockOpen,
  Search,
  Code2,
  Zap,
  ChevronRight,
} from 'lucide-react';

import ThankYouScreen from '../../components/ThankYouScreen';
import ContactCard from '../../components/ContactCard';
import StayConnectedCard from '../../components/StayConnectedCard';

const resolveName = (student) => {
  const raw =
    student?.name ||
    student?.full_name ||
    student?.email?.split('@')[0] ||
    'ACM Contestant';
  return raw.includes('@') ? raw.split('@')[0] : raw;
};

const StudentDashboard = () => {
  const { user, profile, refreshProfile } = useAuth();
  const { isEventClosed } = useEvent();
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState([]);
  const [topStudents, setTopStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');

  const streak = profile?.streak_count ?? 0;
  const points = profile?.total_points ?? 0;
  const displayName =
    profile?.name ||
    profile?.full_name ||
    user?.user_metadata?.full_name ||
    user?.email?.split('@')[0] ||
    'Student';

  useEffect(() => {
    const fetchStudentPortalData = async (showLoading = true) => {
      if (showLoading) setLoading(true);
      try {
        const { data: challengesData, error: challengesError } = await supabase
          .from('challenges')
          .select('*')
          .order('day_number', { ascending: true });

        if (challengesError) throw challengesError;
        setChallenges(challengesData || []);

        const { data: leaderData, error: leadersError } = await supabase
          .from('profiles')
          .select('id, name, email, total_points, streak_count')
          .order('total_points', { ascending: false })
          .limit(5);

        if (leadersError) throw leadersError;
        setTopStudents(leaderData || []);
      } catch (err) {
        console.error('Error fetching student dashboard data:', err);
      } finally {
        if (showLoading) setLoading(false);
      }
    };

    const refreshVisibleDashboard = () => {
      if (document.visibilityState === 'visible') {
        void refreshProfile();
        void fetchStudentPortalData(false);
      }
    };

    void refreshProfile();
    void fetchStudentPortalData();
    window.addEventListener('focus', refreshVisibleDashboard);
    document.addEventListener('visibilitychange', refreshVisibleDashboard);

    const profilesChannel = supabase
      .channel('student-dashboard-profile-sync')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'profiles' },
        () => { void fetchStudentPortalData(false); }
      )
      .subscribe();

    return () => {
      window.removeEventListener('focus', refreshVisibleDashboard);
      document.removeEventListener('visibilitychange', refreshVisibleDashboard);
      supabase.removeChannel(profilesChannel);
    };
  }, [refreshProfile]);

  const filteredChallenges = useMemo(() => {
    if (!searchQuery.trim()) return challenges;
    const q = searchQuery.toLowerCase().trim();
    return challenges.filter(
      (c) =>
        String(c.day_number).includes(q) ||
        (c.title && c.title.toLowerCase().includes(q)) ||
        (c.difficulty && c.difficulty.toLowerCase().includes(q)) ||
        (c.description && c.description.toLowerCase().includes(q))
    );
  }, [challenges, searchQuery]);

  if (isEventClosed) {
    return <ThankYouScreen />;
  }

  const activeDay = Math.min(Math.max(streak + 1, 1), 21);
  const todaysChallenge =
    challenges.find((c) => Number(c.day_number) === activeDay) || challenges[0];

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    if (filteredChallenges.length > 0 && filteredChallenges[0].is_unlocked) {
      navigate(`/student/contest/day/${parseInt(filteredChallenges[0].day_number, 10) || 1}`);
    } else {
      const el = document.getElementById('contest-sprint-grid');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    }
  };

  return (
    <div className="flex-1 flex flex-col w-full bg-[#F8F7FF] text-[#19163B]">
      {/* Compact Two-Column Hero Section */}
      <section className="lavender-hero-bg border-b border-[#EAE6F7]">
        <div className="app-container py-8 lg:py-10">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-8 lg:gap-12">
            {/* Left: Badge, Heading, Description, Search & Quick Actions */}
            <div className="flex-1 min-w-0 max-w-2xl space-y-4">
              <div className="space-y-2.5">
                <span className="mbu-enter inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-white border border-[#E2D9FD] text-[#6D28D9] text-xs font-semibold">
                  <Trophy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>21-Day SQL Contest</span>
                </span>

                <h1
                  className="mbu-enter font-display text-3xl sm:text-[36px] lg:text-[40px] font-bold tracking-tight text-[#19163B] leading-[1.15]"
                  style={{ animationDelay: '0.06s' }}
                >
                  Master SQL,{' '}
                  <span className="text-[#6D28D9]">{displayName}</span>
                </h1>

                <p
                  className="mbu-enter text-sm text-[#6B7280] leading-relaxed max-w-xl"
                  style={{ animationDelay: '0.12s' }}
                >
                  Practice real-world SQL queries across the 21-day sprint, track your daily streak, and climb the chapter leaderboard.
                </p>
              </div>

              {/* Search Bar */}
              <form
                onSubmit={handleSearchSubmit}
                className="mbu-enter max-w-xl"
                style={{ animationDelay: '0.18s' }}
              >
                <div className="flex items-center h-11 bg-white rounded-xl pl-3.5 pr-1.5 border border-[#DDD6FE] focus-within:ring-2 focus-within:ring-[#8B5CF6]/20 focus-within:border-[#6D28D9] transition-all duration-200">
                  <Search className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search SQL challenges, topics, or day number..."
                    aria-label="Search SQL challenges"
                    className="w-full bg-transparent px-3 text-sm text-[#19163B] placeholder-[#9CA3AF] focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="group inline-flex items-center gap-1.5 h-8 px-4 rounded-lg bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-[13px] font-semibold mbu-btn-press shrink-0"
                  >
                    <span>Search</span>
                    <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                  </button>
                </div>
              </form>

              {/* Quick Actions */}
              <div
                className="mbu-enter flex flex-wrap items-center gap-2"
                style={{ animationDelay: '0.24s' }}
              >
                {todaysChallenge && (
                  <Link
                    to={`/student/contest/day/${parseInt(todaysChallenge.day_number, 10) || 1}`}
                    className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white hover:bg-[#F5F3FF] border border-[#EAE6F7] text-[#19163B] text-[13px] font-medium mbu-lift"
                  >
                    <Play className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                    <span>Solve Day {todaysChallenge.day_number}</span>
                  </Link>
                )}

                <Link
                  to="/student/contest"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white hover:bg-[#F5F3FF] border border-[#EAE6F7] text-[#19163B] text-[13px] font-medium mbu-lift"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                  <span>21-Day Sprint</span>
                </Link>

                <Link
                  to="/student/leaderboard"
                  className="inline-flex items-center gap-1.5 h-9 px-3.5 rounded-lg bg-white hover:bg-[#F5F3FF] border border-[#EAE6F7] text-[#19163B] text-[13px] font-medium mbu-lift"
                >
                  <Trophy className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                  <span>Leaderboard</span>
                </Link>

                <div className="mbu-flame-wrap inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#FFFBEB] border border-[#FDE68A] text-[#92400E] text-[13px] font-semibold mbu-lift">
                  <Flame className="w-3.5 h-3.5 text-[#F59E0B] mbu-flame" aria-hidden="true" />
                  <span>{streak}d Streak</span>
                </div>

                <div className="inline-flex items-center gap-1.5 h-9 px-3 rounded-lg bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-[13px] font-semibold mbu-lift">
                  <Zap className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                  <span>{points} XP</span>
                </div>
              </div>
            </div>

            {/* Right: SQL Database Illustration (gentle float, subtle rotate, purple/blue soft glow) */}
            <div className="hidden md:flex items-center justify-center shrink-0 pr-2">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="mbu-hero-aura pointer-events-none absolute -inset-6 rounded-full"
                />
                <img
                  src="/hero-sql.png"
                  alt="3D SQL database illustration"
                  className="mbu-hero-img relative z-10 h-[180px] lg:h-[210px] w-auto max-w-[300px] object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Dashboard Content: 70:30 Centered Two-Column Layout */}
      <div className="app-container py-6">
        <div className="grid grid-cols-1 lg:grid-cols-[minmax(0,70fr)_minmax(0,30fr)] gap-6 items-start">
          {/* LEFT (70%, Row 1): 21-Day SQL Contest Sprint */}
          <section
            id="contest-sprint-grid"
            className="mbu-enter saas-card p-6 space-y-5 order-1 lg:order-none lg:col-start-1 lg:row-start-1"
            style={{ animationDelay: '0.16s' }}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#F3F0FC]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-lg bg-[#F5F3FF] border border-[#E2D9FD] text-[#6D28D9] flex items-center justify-center shrink-0">
                  <Calendar className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-xl font-bold text-[#19163B] leading-tight">
                    21-Day SQL Contest Sprint
                  </h2>
                  <p className="text-[13px] text-[#6B7280] mt-0.5">
                    Daily challenges unlocked by chapter leads
                  </p>
                </div>
              </div>

              <Link
                to="/student/contest"
                className="group inline-flex items-center gap-1.5 text-[13px] font-semibold text-[#6D28D9] hover:text-[#5B21B6] transition-colors whitespace-nowrap"
              >
                <span>View Full Contest</span>
                <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>

            {loading ? (
              <div className="py-16 flex flex-col items-center justify-center gap-3">
                <Loader2 className="w-7 h-7 text-[#6D28D9] animate-spin motion-reduce:animate-none" />
                <p className="text-sm text-[#6B7280]">Loading challenges...</p>
              </div>
            ) : filteredChallenges.length === 0 ? (
              <div className="py-12 text-center rounded-xl bg-[#F8F7FF] border border-dashed border-[#DDD6FE] text-sm text-[#6B7280]">
                No challenges match &ldquo;{searchQuery}&rdquo;.
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-7 gap-3 auto-rows-fr">
                {filteredChallenges.map((c, idx) => {
                  const day = parseInt(c.day_number, 10) || 1;
                  const dayLabel = `Day ${day}`;
                  const isUnlocked = Boolean(c.is_unlocked);
                  const isCompleted = isUnlocked && streak >= day;
                  const isCurrent = isUnlocked && !isCompleted;
                  const enterDelay = `${Math.min(idx, 14) * 0.025}s`;

                  if (!isUnlocked) {
                    return (
                      <div
                        key={c.id || day}
                        style={{ animationDelay: enterDelay }}
                        className="mbu-card-enter h-[106px] p-3 rounded-xl border border-[#E5E7EB] bg-[#F3F4F6] flex flex-col justify-between select-none cursor-not-allowed"
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-xs font-semibold text-[#6B7280]">{dayLabel}</span>
                          <Lock className="w-3.5 h-3.5 text-[#9CA3AF]" aria-hidden="true" />
                        </div>
                        <span className="text-sm font-semibold text-[#6B7280]">Locked</span>
                        <span className="text-xs font-medium text-[#6B7280]">+{c.points} XP</span>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={c.id || day}
                      to={`/student/contest/day/${day}`}
                      style={{ animationDelay: enterDelay }}
                      className={`mbu-card-enter mbu-lift h-[106px] p-3 rounded-xl flex flex-col justify-between group ${
                        isCompleted
                          ? 'bg-[#ECFDF5] border border-[#A7F3D0] hover:border-[#10B981]'
                          : isCurrent
                          ? 'bg-white border-2 border-[#6D28D9] hover:bg-[#F8F7FF]'
                          : 'bg-white border border-[#E2D9FD] hover:border-[#6D28D9]'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${isCompleted ? 'text-[#059669]' : 'text-[#6D28D9]'}`}>
                          {dayLabel}
                        </span>
                        {isCompleted ? (
                          <span className="w-4 h-4 rounded-full bg-[#10B981] text-white flex items-center justify-center shrink-0">
                            <Check className="w-2.5 h-2.5" strokeWidth={3} aria-hidden="true" />
                          </span>
                        ) : (
                          <LockOpen className="w-3.5 h-3.5 text-[#6D28D9] shrink-0" aria-hidden="true" />
                        )}
                      </div>

                      <div>
                        <span className="text-sm font-semibold text-[#19163B] block truncate">
                          {c.difficulty || 'Easy'}
                        </span>
                        <span className={`text-xs font-semibold block ${isCompleted ? 'text-[#059669]' : 'text-[#6D28D9]'}`}>
                          +{c.points} XP
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-xs font-semibold">
                        {isCompleted ? (
                          <span className="text-[#059669]">Solved</span>
                        ) : (
                          <>
                            <span className="text-[#6D28D9]">Solve</span>
                            <ChevronRight className="w-3.5 h-3.5 text-[#6D28D9] group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
                          </>
                        )}
                      </div>
                    </Link>
                  );
                })}
              </div>
            )}
          </section>

          {/* RIGHT (30%, Row 1): Chapter Leaderboard */}
          <aside className="mbu-enter saas-card p-6 space-y-4 order-2 lg:order-none lg:col-start-2 lg:row-start-1"
            style={{ animationDelay: '0.22s' }}
          >
              <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#F3F0FC]">
                <div className="flex items-center gap-2 min-w-0">
                  <Trophy className="w-5 h-5 text-[#F59E0B] shrink-0" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-[#19163B] truncate">
                    Leaderboard
                  </h2>
                </div>
                <Link
                  to="/student/leaderboard"
                  className="group inline-flex items-center gap-1 text-[13px] font-semibold text-[#6D28D9] hover:text-[#5B21B6] transition-colors shrink-0"
                >
                  <span>Full Board</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                </Link>
              </div>

              {loading ? (
                <div className="py-8 flex justify-center">
                  <Loader2 className="w-6 h-6 text-[#6D28D9] animate-spin motion-reduce:animate-none" />
                </div>
              ) : topStudents.length === 0 ? (
                <p className="py-6 text-center text-sm text-[#6B7280]">
                  No rankings yet. Solve a challenge to lead the board!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {topStudents.map((st, index) => {
                    const studentName = resolveName(st);
                    const isFirst = index === 0;

                    return (
                      <div
                        key={st.id || index}
                        style={{ animationDelay: `${0.26 + index * 0.04}s` }}
                        className={`mbu-card-enter mbu-lift mbu-flame-wrap rounded-xl px-3.5 py-3 flex items-center justify-between gap-3 border ${
                          isFirst
                            ? 'bg-[#FFFBEB] border-[#FDE68A]'
                            : 'bg-white border-[#EAE6F7]'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                              isFirst
                                ? 'bg-[#F59E0B] text-white'
                                : 'bg-[#F3F4F6] text-[#19163B]'
                            }`}
                          >
                            {index + 1}
                          </span>

                          <div className="min-w-0">
                            <p
                              title={studentName}
                              className="text-sm font-semibold text-[#19163B] truncate"
                            >
                              {studentName}
                            </p>
                            <p className="inline-flex items-center gap-1 text-xs text-[#6B7280]">
                              <Flame className="w-3.5 h-3.5 text-[#F59E0B] mbu-flame" aria-hidden="true" />
                              <span>{st.streak_count ?? 0}d streak</span>
                            </p>
                          </div>
                        </div>

                        <span className="text-[13px] font-bold text-[#6D28D9] whitespace-nowrap shrink-0">
                          {st.total_points ?? 0} XP
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
          </aside>

          {/* LEFT (70%, Row 2): Contact Us */}
          <ContactCard
            className="order-4 lg:order-none lg:col-start-1 lg:row-start-2"
            style={{ animationDelay: '0.26s' }}
          />

          {/* LEFT (70%, Row 3): Stay Connected with ACM MBU */}
          <StayConnectedCard
            className="order-5 lg:order-none lg:col-start-1 lg:row-start-3"
            style={{ animationDelay: '0.30s' }}
          />

          {/* RIGHT (30%, Row 2): SQL Sandbox Playground */}
          <div
            className="mbu-enter mbu-lift rounded-[20px] p-6 bg-gradient-to-br from-white via-white to-[#F5F3FF] border border-[#EAE6F7] hover:border-[#DDD6FE] shadow-[0_4px_20px_-4px_rgba(109,40,217,0.08),0_1px_3px_rgba(25,22,59,0.04)] hover:shadow-[0_10px_28px_-6px_rgba(109,40,217,0.12),0_2px_6px_rgba(25,22,59,0.05)] transition-all duration-200 flex flex-col gap-5 order-3 lg:order-none lg:col-start-2 lg:row-start-2"
            style={{ animationDelay: '0.28s' }}
          >
            {/* Top Section */}
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#F5F3FF] border border-[#E2D9FD] text-[#6D28D9] flex items-center justify-center shrink-0">
                <Code2 className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1 min-w-0">
                <h3 className="font-display text-lg font-bold text-[#19163B] leading-snug">
                  SQL Sandbox Playground
                </h3>
                <p className="text-[13px] text-[#6B7280] leading-relaxed">
                  Test custom queries, practice JOINs, and experiment with SQL independently.
                </p>
              </div>
            </div>

            {/* Middle Section: Decorative SQL Preview */}
            <div
              aria-hidden="true"
              className="rounded-xl bg-[#F6F4FF] border border-[#E9E3FC] p-3.5 select-none overflow-hidden"
            >
              <div className="flex items-center justify-between pb-2 mb-2 border-b border-[#EAE4FA]">
                <div className="flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-[#DDD6FE]" />
                  <span className="w-2 h-2 rounded-full bg-[#C4B5FD]" />
                  <span className="w-2 h-2 rounded-full bg-[#A78BFA]" />
                </div>
                <span className="font-mono text-[11px] font-medium text-[#7C3AED]/80">
                  playground.sql
                </span>
              </div>
              <pre className="font-mono text-xs leading-6 text-[#19163B] overflow-x-auto">
                <code>
                  <span className="block">
                    <span className="inline-block w-4 text-[#9CA3AF]">1</span>
                    <span className="text-[#6D28D9] font-semibold">SELECT</span> *
                  </span>
                  <span className="block">
                    <span className="inline-block w-4 text-[#9CA3AF]">2</span>
                    <span className="text-[#6D28D9] font-semibold">FROM</span> students
                  </span>
                  <span className="block">
                    <span className="inline-block w-4 text-[#9CA3AF]">3</span>
                    <span className="text-[#6D28D9] font-semibold">WHERE</span> active ={' '}
                    <span className="text-[#059669] font-semibold">TRUE</span>;
                  </span>
                </code>
              </pre>
            </div>

            {/* Bottom Section: Launch CTA */}
            <Link
              to="/student/contest"
              className="group inline-flex items-center justify-center gap-2 w-full h-10 rounded-xl bg-[#6D28D9] hover:bg-[#5B21B6] text-white text-[13px] font-semibold shadow-sm shadow-[#6D28D9]/20 transition-colors duration-200 mbu-btn-press focus:outline-none focus-visible:ring-2 focus-visible:ring-[#8B5CF6] focus-visible:ring-offset-2"
            >
              <span>Launch Playground</span>
              <ArrowRight
                className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-0.5"
                aria-hidden="true"
              />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
