import React, { useState, useEffect, useMemo } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useEvent } from '../../context/EventContext';
import { supabase } from '../../lib/supabase';
import {
  Flame,
  Sparkles,
  Trophy,
  Calendar,
  ArrowRight,
  Play,
  CheckCircle2,
  Database,
  Loader2,
  Lock,
  Search,
  Code2,
  Zap
} from 'lucide-react';

import ThankYouScreen from '../../components/ThankYouScreen';

const StudentDashboard = () => {
  const { user, profile } = useAuth();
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
    const fetchStudentPortalData = async () => {
      setLoading(true);
      try {
        const { data: challengesData } = await supabase
          .from('challenges')
          .select('*')
          .order('day_number', { ascending: true });

        setChallenges(challengesData || []);

        const { data: leaderData } = await supabase
          .from('profiles')
          .select('id, name, email, total_points, streak_count')
          .order('total_points', { ascending: false })
          .limit(5);

        setTopStudents(leaderData || []);
      } catch (err) {
        console.error('Error fetching student dashboard data:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchStudentPortalData();
  }, []);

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
    <div className="flex flex-col min-h-screen animate-[fadeIn_0.6s_ease-out]">
      {/* Full-Width Soft Lavender Hero Section */}
      <section className="relative overflow-hidden lavender-hero-bg pt-8 pb-24 sm:pt-12 sm:pb-32 px-4 sm:px-6 lg:px-8">
        {/* Subtle Layered Ambient Glows */}
        <div className="absolute -top-24 -left-24 w-96 h-96 bg-purple-300/30 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute top-10 -right-24 w-96 h-96 bg-blue-200/40 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 max-w-4xl mx-auto text-center space-y-6">
          {/* Floating Central SQL Illustration */}
          <div className="flex justify-center">
            <div className="relative inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-white/90 backdrop-blur-md border border-purple-100 shadow-lavender animate-float">
              <Database className="w-9 h-9 text-purple-600" />
              <span className="absolute -top-2 -right-2 w-7 h-7 rounded-full bg-gradient-to-tr from-purple-600 to-indigo-500 text-white flex items-center justify-center shadow-md">
                <Sparkles className="w-3.5 h-3.5" />
              </span>
            </div>
          </div>

          {/* Hero Heading & Supporting Description */}
          <div className="space-y-3 animate-fade-in-up">
            <h1 className="font-display text-3xl sm:text-5xl font-extrabold text-indigo-950 tracking-tight leading-tight">
              Master SQL, <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-600 to-indigo-600">{displayName}</span>
            </h1>
            <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto font-medium leading-relaxed">
              Explore the 21-Day ACM SQL Contest, practice real-world queries in our interactive playground, and climb the chapter leaderboard.
            </p>
          </div>

          {/* Prominent Pill-Shaped Search Bar */}
          <form
            onSubmit={handleSearchSubmit}
            className="max-w-2xl mx-auto pt-2"
          >
            <div className="flex items-center bg-white rounded-full p-1.5 sm:p-2 shadow-lavender border border-purple-100/90 focus-within:ring-2 focus-within:ring-purple-400/40 transition-all">
              <Search className="w-5 h-5 text-purple-400 ml-3 sm:ml-4 shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search SQL challenges, topics, or day number..."
                className="w-full bg-transparent px-3 sm:px-4 py-2 text-sm text-slate-800 placeholder-slate-400 focus:outline-none"
              />
              <button
                type="submit"
                className="px-5 sm:px-7 py-2.5 rounded-full bg-purple-600 hover:bg-purple-700 text-white text-xs sm:text-sm font-semibold shadow-md shadow-purple-500/25 hover:-translate-y-0.5 transition-all shrink-0"
              >
                Search
              </button>
            </div>
          </form>

          {/* Quick Access Pill Elements */}
          <div className="flex flex-wrap items-center justify-center gap-2.5 sm:gap-3 pt-2">
            {todaysChallenge && (
              <Link
                to={`/student/contest/day/${parseInt(todaysChallenge.day_number, 10) || 1}`}
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white/85 hover:bg-white border border-purple-100 text-indigo-950 text-xs font-semibold shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
              >
                <Play className="w-3.5 h-3.5 text-purple-600 fill-purple-600/20" />
                <span>Solve Day {todaysChallenge.day_number}</span>
              </Link>
            )}

            <Link
              to="/student/contest"
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white/85 hover:bg-white border border-purple-100 text-indigo-950 text-xs font-semibold shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <Calendar className="w-3.5 h-3.5 text-purple-600" />
              <span>21-Day Sprint</span>
            </Link>

            <Link
              to="/student/leaderboard"
              className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white/85 hover:bg-white border border-purple-100 text-indigo-950 text-xs font-semibold shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all"
            >
              <Trophy className="w-3.5 h-3.5 text-purple-600" />
              <span>Leaderboard</span>
            </Link>

            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white/85 border border-purple-100 text-indigo-950 text-xs font-semibold shadow-sm">
              <Flame className="w-3.5 h-3.5 text-amber-500" />
              <span>{streak}d Streak</span>
            </div>

            <div className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white/85 border border-purple-100 text-indigo-950 text-xs font-semibold shadow-sm">
              <Zap className="w-3.5 h-3.5 text-purple-600" />
              <span>{points} XP</span>
            </div>
          </div>
        </div>

        {/* Flowing Abstract Wave Shapes at Bottom of Hero */}
        <div className="absolute bottom-0 left-0 right-0 pointer-events-none leading-none">
          <svg
            viewBox="0 0 1440 120"
            className="w-full h-16 sm:h-24 fill-[#f7f6fd]"
            preserveAspectRatio="none"
          >
            <path d="M0,64 C240,120 480,10 720,64 C960,118 1200,20 1440,64 L1440,120 L0,120 Z" />
          </svg>
        </div>
      </section>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto w-full px-4 sm:px-6 lg:px-8 -mt-6 pb-16 space-y-8 relative z-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Left Column: 21-Day Contest Timeline Preview (8 cols) */}
          <div id="contest-sprint-grid" className="lg:col-span-8 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <div className="w-8 h-8 rounded-xl bg-purple-100 flex items-center justify-center">
                  <Calendar className="w-4 h-4 text-purple-700" />
                </div>
                <h2 className="font-display text-base sm:text-lg font-bold text-indigo-950">
                  21-Day SQL Contest Sprint
                </h2>
              </div>
              <Link
                to="/student/contest"
                className="text-xs font-semibold text-purple-600 hover:text-purple-800 flex items-center space-x-1"
              >
                <span>View Full Contest</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

            {loading ? (
              <div className="py-16 flex justify-center glass-card">
                <Loader2 className="w-8 h-8 text-purple-600 animate-spin" />
              </div>
            ) : filteredChallenges.length === 0 ? (
              <div className="py-12 text-center glass-card text-sm text-slate-500">
                No challenges match "{searchQuery}".
              </div>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-7 gap-3">
                {filteredChallenges.map((c) => {
                  const day = parseInt(c.day_number, 10) || 1;
                  const isUnlocked = Boolean(c.is_unlocked);
                  const isCompleted = isUnlocked && streak >= day;
                  const isCurrent = isUnlocked && !isCompleted;

                  if (!isUnlocked) {
                    return (
                      <div
                        key={c.id || day}
                        className="p-3 rounded-2xl border border-purple-100/70 bg-white/50 text-center flex flex-col justify-between opacity-65 cursor-not-allowed select-none"
                      >
                        <div className="flex justify-between items-center text-[10px] font-bold text-slate-400">
                          <span className="font-mono">D{day}</span>
                          <Lock className="w-3 h-3 text-slate-400" />
                        </div>
                        <div className="my-2">
                          <span className="text-xs font-bold truncate block text-slate-400">
                            Locked
                          </span>
                        </div>
                        <span className="text-[10px] font-semibold text-slate-400">
                          +{c.points} XP
                        </span>
                      </div>
                    );
                  }

                  return (
                    <Link
                      key={c.id || day}
                      to={`/student/contest/day/${day}`}
                      className={`p-3 rounded-2xl border text-center transition-all flex flex-col justify-between group hover:-translate-y-0.5 ${
                        isCompleted
                          ? 'bg-emerald-50/90 border-emerald-200 text-emerald-800 shadow-sm'
                          : isCurrent
                          ? 'bg-white border-purple-400 ring-2 ring-purple-300/50 shadow-lavender'
                          : 'bg-white/90 border-purple-100 text-slate-700 hover:border-purple-300 shadow-sm'
                      }`}
                    >
                      <div className="flex justify-between items-center text-[10px] font-bold">
                        <span className="font-mono text-purple-700">D{day}</span>
                        {isCompleted && <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />}
                      </div>
                      <div className="my-2">
                        <span
                          className={`text-xs font-bold truncate block ${
                            isCurrent ? 'text-purple-700' : 'text-indigo-950'
                          }`}
                        >
                          {c.difficulty || 'Easy'}
                        </span>
                      </div>
                      <span className="text-[10px] font-semibold text-slate-500 group-hover:text-purple-600 transition">
                        +{c.points} XP
                      </span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>

          {/* Right Column: Leaderboard Podium & Quick Info (4 cols) */}
          <div className="lg:col-span-4 space-y-6">
            <div className="glass-card p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-purple-100">
                <div className="flex items-center space-x-2">
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <h2 className="font-display text-sm font-bold text-indigo-950">
                    Chapter Leaderboard
                  </h2>
                </div>
                <Link
                  to="/student/leaderboard"
                  className="text-xs font-semibold text-purple-600 hover:text-purple-800"
                >
                  Full Board
                </Link>
              </div>

              <div className="space-y-2.5">
                {topStudents.map((st, index) => (
                  <div
                    key={st.id}
                    className="p-3 rounded-2xl bg-[#f7f6fd] border border-purple-100/80 flex items-center justify-between"
                  >
                    <div className="flex items-center space-x-3 min-w-0">
                      <span
                        className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold ${
                          index === 0
                            ? 'bg-amber-400 text-amber-950'
                            : index === 1
                            ? 'bg-slate-200 text-slate-800'
                            : 'bg-purple-200 text-purple-900'
                        }`}
                      >
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-indigo-950 truncate">
                          {st.name || st.full_name || 'Contestant'}
                        </p>
                        <p className="text-[11px] text-slate-500">{st.streak_count || 0}d streak</p>
                      </div>
                    </div>
                    <span className="text-xs font-bold text-purple-700 shrink-0">
                      {st.total_points || 0} pts
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-3xl p-6 bg-gradient-to-br from-purple-600 to-indigo-600 text-white shadow-lavender space-y-3">
              <div className="flex items-center space-x-2">
                <Code2 className="w-4 h-4 text-purple-200" />
                <h3 className="font-display text-sm font-bold">SQL Sandbox Playground</h3>
              </div>
              <p className="text-xs text-purple-100 leading-relaxed">
                Test custom queries, experiment with JOINs, and practice writing SQL independently.
              </p>
              <Link
                to="/student/contest"
                className="inline-flex items-center space-x-2 px-4 py-2 rounded-full bg-white text-purple-700 text-xs font-semibold hover:bg-purple-50 transition-colors"
              >
                <span>Launch Playground</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default StudentDashboard;
