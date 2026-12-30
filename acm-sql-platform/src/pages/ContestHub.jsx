import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import {
  Trophy,
  CalendarDays,
  Check,
  Lock,
  Play,
  Zap,
  X,
  Code2,
  Database,
  Loader2,
  AlertCircle,
  Video,
  ExternalLink,
  ShieldAlert,
  ArrowRight,
  Star,
} from 'lucide-react';
import ThankYouScreen from '../components/ThankYouScreen';

// Compact SVG ring used inside the Overall Progress purple pill
const ProgressRing = ({ percent }) => {
  const size = 46;
  const strokeWidth = 5;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, percent));
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="-rotate-90 shrink-0"
      aria-hidden="true"
    >
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="rgba(255, 255, 255, 0.28)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#FFFFFF"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        style={{ transition: 'stroke-dashoffset 0.8s cubic-bezier(0.22, 1, 0.36, 1)' }}
      />
    </svg>
  );
};

const ContestHub = () => {
  const { profile, refreshProfile } = useAuth();
  const { isEventClosed } = useEvent();
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedChallenge, setSelectedChallenge] = useState(null);

  const currentStreak = profile?.streak_count ?? 0;

  useEffect(() => {
    const fetchChallenges = async () => {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchErr } = await supabase
          .from('challenges')
          .select('*')
          .order('day_number', { ascending: true });

        if (fetchErr) throw fetchErr;
        setChallenges(data || []);
      } catch (err) {
        console.error('Error fetching live challenges:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    void refreshProfile();
    fetchChallenges();
  }, [refreshProfile]);

  // Strict dynamic status: locked/unlocked state depends on database is_unlocked and global kill switch
  const getStatus = (challenge) => {
    if (isEventClosed) {
      const dayNum = Number(challenge.day_number);
      if (currentStreak >= dayNum) return 'completed';
      return 'locked';
    }
    if (!challenge.is_unlocked) {
      return 'locked';
    }
    const dayNum = Number(challenge.day_number);
    if (currentStreak >= dayNum) {
      return 'completed';
    }
    return 'active';
  };

  const getMotivationalQuote = (streak) => {
    if (isEventClosed) {
      return 'The 21-Day SQL Marathon is officially closed by the Chapter Leadership. Submissions are paused.';
    }
    if (streak >= 21) return 'You conquered the entire 21-Day SQL Marathon!';
    if (streak >= 14) return 'Two-thirds finished! Keep your query streak going strong.';
    if (streak >= 7) return 'One full week completed! You have built great momentum.';
    if (streak >= 3) return '3-day streak active! Solve today’s problem to keep the flame alive.';
    return 'Consistency beats intensity. Solve unlocked daily challenges to build your chapter streak.';
  };

  const totalDays = challenges.length || 21;
  const unlockedCount = challenges.filter((c) => c.is_unlocked).length;
  const completedCount = challenges.filter((c) => getStatus(c) === 'completed').length;
  const availableCount = challenges.filter((c) => getStatus(c) === 'active').length;
  const remainingCount = Math.max(0, challenges.length - completedCount - availableCount);
  const solvedPercent = challenges.length > 0
    ? Math.min(100, Math.round((completedCount / challenges.length) * 100))
    : 0;

  if (isEventClosed) {
    return <ThankYouScreen />;
  }

  const getDifficultyClasses = (difficulty, isLocked) => {
    if (isLocked) {
      return 'bg-[#E9E4F8] text-[#4B5563]';
    }
    if (difficulty === 'Hard') {
      return 'bg-[#FFE4E6] text-[#E11D48]';
    }
    if (difficulty === 'Medium') {
      return 'bg-[#FEF3C7] text-[#B45309]';
    }
    return 'bg-[#D1FAE5] text-[#047857]';
  };

  return (
    <div className="relative flex-1 w-full bg-[#F8F7FF] text-[#19163B] overflow-x-clip">
      {/* Hero Banner with Soft Flowing Lavender Waves */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#F3EFFF] via-[#F7F5FF] to-[#EAE3FF] -mt-[90px] pt-[110px] pb-8 sm:pb-10">
        {/* Decorative Flowing Waves (matching reference hero backdrop) */}
        <div
          className="pointer-events-none select-none absolute inset-0 overflow-hidden"
          aria-hidden="true"
        >
          <svg
            viewBox="0 0 1440 420"
            preserveAspectRatio="xMaxYMin slice"
            className="absolute top-0 right-0 w-full min-w-[780px] h-full"
          >
            <defs>
              <linearGradient id="ch-wave-1" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#DDD6FE" stopOpacity="0.22" />
                <stop offset="60%" stopColor="#C4B5FD" stopOpacity="0.34" />
                <stop offset="100%" stopColor="#A78BFA" stopOpacity="0.32" />
              </linearGradient>
              <linearGradient id="ch-wave-2" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#EDE9FE" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#8B5CF6" stopOpacity="0.2" />
              </linearGradient>
            </defs>
            <path
              d="M680,0 C820,100 980,30 1140,140 C1260,222 1355,210 1440,175 L1440,0 Z"
              fill="url(#ch-wave-1)"
            />
            <path
              d="M820,0 C950,130 1110,95 1255,220 C1340,292 1400,315 1440,305 L1440,420 L760,420 C940,350 1120,255 1440,235 Z"
              fill="url(#ch-wave-2)"
            />
            <path
              d="M0,380 C240,340 500,405 780,360 C1050,315 1260,340 1440,310 L1440,420 L0,420 Z"
              fill="#F8F7FF"
              opacity="0.85"
            />
          </svg>
        </div>

        <div className="relative z-10 app-container">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6 lg:gap-10">
            {/* Left: Badge, Title, Subtitle, Progress Bar Card */}
            <div className="flex-1 min-w-0 max-w-2xl space-y-4">
              <div className="mbu-enter">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#8B5CF6] text-white text-xs font-semibold shadow-[0_6px_16px_-6px_rgba(109,40,217,0.5)]">
                  <CalendarDays className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ACM Chapter 21-Day SQL Sprint</span>
                </span>
              </div>

              <div className="space-y-2">
                <h1
                  className="mbu-enter font-display text-3xl sm:text-[40px] lg:text-[44px] font-extrabold tracking-tight text-[#19163B] leading-[1.12]"
                  style={{ animationDelay: '0.06s' }}
                >
                  Daily{' '}
                  <span className="bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] bg-clip-text text-transparent">
                    SQL
                  </span>{' '}
                  Contest Hub
                </h1>

                <p
                  className="mbu-enter text-sm sm:text-[15px] text-[#4B5563] leading-relaxed max-w-lg"
                  style={{ animationDelay: '0.12s' }}
                >
                  {getMotivationalQuote(currentStreak)}
                </p>
              </div>

              {/* Released / Solved Progress Bar Pill */}
              <div
                className="mbu-enter max-w-md bg-white/95 backdrop-blur-md border border-[#E6DFFD] rounded-2xl px-4 py-3 shadow-[0_8px_22px_-12px_rgba(109,40,217,0.18)] space-y-2"
                style={{ animationDelay: '0.18s' }}
              >
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-[#19163B]">
                    {unlockedCount} of {totalDays} days released
                  </span>
                  <span className="font-bold text-[#6D28D9]">
                    {solvedPercent}% solved
                  </span>
                </div>
                <div
                  className="w-full h-2.5 bg-[#EDE9FE] rounded-full overflow-hidden"
                  role="progressbar"
                  aria-valuenow={solvedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Sprint progress"
                >
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#6D28D9] to-[#8B5CF6] mbu-progress-fill"
                    style={{ width: `${Math.max(solvedPercent, solvedPercent > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Right: 3D SQL Database Illustration with gentle float, subtle rotate & purple/blue glow */}
            <div className="hidden md:flex items-center justify-center shrink-0 pr-2 lg:pr-6">
              <div className="relative flex items-center justify-center">
                <div
                  aria-hidden="true"
                  className="mbu-hero-aura pointer-events-none absolute -inset-6 rounded-full"
                />
                <img
                  src="/hero-sql.png"
                  alt="3D SQL database illustration"
                  className="mbu-hero-img relative z-10 h-[185px] lg:h-[225px] w-auto max-w-[330px] object-contain"
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <div className="relative z-10 app-container -mt-2 pb-12 space-y-6">
        {/* Horizontal Statistics Summary Strip */}
        <section
          aria-label="Contest statistics"
          className="mbu-enter bg-white/95 backdrop-blur-md border border-[#E9E5FA] rounded-3xl shadow-[0_12px_32px_-14px_rgba(109,40,217,0.16)] overflow-hidden"
          style={{ animationDelay: '0.16s' }}
        >
          <div className="grid grid-cols-2 lg:grid-cols-[1fr_1fr_1fr_1fr_1.2fr] items-stretch">
            {/* Total Challenges */}
            <div className="flex items-center gap-3.5 px-5 py-4 border-b lg:border-b-0 border-r border-[#EFEAFE]">
              <div className="w-11 h-11 rounded-2xl bg-[#F3EEFF] flex items-center justify-center shrink-0">
                <Trophy className="w-5 h-5 text-[#6D28D9] fill-[#C4B5FD]/60" aria-hidden="true" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="text-[11px] font-medium text-[#6B7280] truncate">Total Challenges</div>
                <div className="font-display text-xl font-extrabold text-[#19163B] mt-0.5">
                  {totalDays}
                </div>
              </div>
            </div>

            {/* Completed */}
            <div className="flex items-center gap-3.5 px-5 py-4 border-b lg:border-b-0 lg:border-r border-[#EFEAFE]">
              <div className="w-11 h-11 rounded-full bg-[#D1FAE5]/70 flex items-center justify-center shrink-0">
                <div className="w-8 h-8 rounded-full bg-[#10B981] text-white flex items-center justify-center shadow-sm">
                  <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" />
                </div>
              </div>
              <div className="leading-tight min-w-0">
                <div className="text-[11px] font-medium text-[#6B7280] truncate">Completed</div>
                <div className="font-display text-xl font-extrabold text-[#19163B] mt-0.5">
                  {completedCount}
                </div>
              </div>
            </div>

            {/* Available */}
            <div className="flex items-center gap-3.5 px-5 py-4 border-r border-[#EFEAFE]">
              <div className="w-11 h-11 rounded-full bg-[#F3EEFF] flex items-center justify-center shrink-0">
                <Play className="w-5 h-5 text-[#6D28D9] fill-[#6D28D9] ml-0.5" aria-hidden="true" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="text-[11px] font-medium text-[#6B7280] truncate">Available</div>
                <div className="font-display text-xl font-extrabold text-[#19163B] mt-0.5">
                  {availableCount}
                </div>
              </div>
            </div>

            {/* Remaining */}
            <div className="flex items-center gap-3.5 px-5 py-4">
              <div className="w-11 h-11 rounded-2xl bg-[#F3EEFF] flex items-center justify-center shrink-0">
                <Lock className="w-5 h-5 text-[#6D28D9]" aria-hidden="true" />
              </div>
              <div className="leading-tight min-w-0">
                <div className="text-[11px] font-medium text-[#6B7280] truncate">Remaining</div>
                <div className="font-display text-xl font-extrabold text-[#19163B] mt-0.5">
                  {remainingCount}
                </div>
              </div>
            </div>

            {/* Overall Progress Purple Pill */}
            <div className="col-span-2 lg:col-span-1 p-2 lg:p-2.5 flex items-center">
              <div className="w-full h-full min-h-[60px] rounded-full bg-gradient-to-r from-[#8B5CF6] via-[#7C3AED] to-[#6D28D9] px-5 py-2 flex items-center justify-center gap-3.5 text-white shadow-[0_8px_22px_-8px_rgba(109,40,217,0.5)]">
                <ProgressRing percent={solvedPercent} />
                <div className="leading-tight">
                  <div className="font-display text-xl font-extrabold tracking-tight">
                    {solvedPercent}%
                  </div>
                  <div className="text-[11px] font-medium text-white/90 whitespace-nowrap">
                    Overall Progress
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Event Concluded Notice */}
        {isEventClosed && (
          <div className="rounded-2xl bg-rose-50 border border-rose-200 p-5 flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div className="space-y-0.5">
              <h2 className="text-sm font-bold text-[#19163B]">21-Day Sprint Submissions Closed</h2>
              <p className="text-xs text-[#6B7280]">
                The chapter administrators have locked the 21-day contest. No new submissions or XP will be recorded until re-opened.
              </p>
            </div>
          </div>
        )}

        {/* Loading State */}
        {loading ? (
          <div className="saas-card py-20 flex flex-col items-center justify-center gap-3">
            <Loader2 className="w-8 h-8 text-[#6D28D9] animate-spin motion-reduce:animate-none" />
            <p className="text-sm font-medium text-[#6B7280]">
              Loading 21-Day challenges from Supabase...
            </p>
          </div>
        ) : error && challenges.length === 0 ? (
          <div className="saas-card p-10 text-center space-y-3 max-w-lg mx-auto border-rose-200">
            <AlertCircle className="w-9 h-9 text-rose-500 mx-auto" />
            <h2 className="text-base font-bold text-[#19163B]">Failed to load challenges</h2>
            <p className="text-xs text-rose-600 leading-relaxed">{error}</p>
          </div>
        ) : challenges.length === 0 ? (
          <div className="saas-card p-14 text-center space-y-3 max-w-xl mx-auto border-dashed border-[#DDD6FE]">
            <div className="w-12 h-12 rounded-xl bg-[#F5F3FF] flex items-center justify-center mx-auto text-[#6D28D9]">
              <Database className="w-6 h-6" />
            </div>
            <h2 className="text-base font-bold text-[#19163B]">Challenges in Progress</h2>
            <p className="text-sm text-[#6B7280] leading-relaxed">
              Daily challenges are being prepared by the chapter lead. Check back shortly!
            </p>
          </div>
        ) : (
          /* 4-Column Challenge Card Grid */
          <section aria-label="21-Day challenge grid">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 auto-rows-fr">
              {challenges.map((item, idx) => {
                const status = getStatus(item);
                const isCompleted = status === 'completed';
                const isActive = status === 'active';
                const isLocked = status === 'locked';
                const dayLabel = `DAY ${String(item.day_number).padStart(2, '0')}`;
                const delay = `${Math.min(idx, 12) * 0.03}s`;

                return (
                  <div
                    key={item.id || item.day_number}
                    style={{ animationDelay: delay }}
                    onClick={() => !isLocked && setSelectedChallenge(item)}
                    className={`mbu-card-enter h-full rounded-2xl p-4 sm:p-5 flex flex-col justify-between ${
                      isCompleted
                        ? 'mbu-lift bg-gradient-to-b from-[#EFFDF6] to-[#E6FBF0] border border-[#A7F3D0] hover:border-[#10B981] shadow-[0_6px_18px_-12px_rgba(16,185,129,0.28)] cursor-pointer'
                        : isActive
                        ? 'mbu-lift bg-white border-2 border-[#7C3AED] hover:border-[#6D28D9] shadow-[0_10px_26px_-10px_rgba(109,40,217,0.28)] cursor-pointer'
                        : 'bg-[#F4F1FC] border border-[#E6DFFD] cursor-not-allowed select-none'
                    }`}
                  >
                    {/* Card Top: Day Badge + Difficulty Pill */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {isCompleted ? (
                            <>
                              <span className="w-7 h-7 rounded-full bg-[#059669] text-white flex items-center justify-center shrink-0 shadow-sm">
                                <Check className="w-4 h-4" strokeWidth={3} aria-hidden="true" />
                              </span>
                              <span className="text-xs font-extrabold tracking-wide text-[#047857] uppercase">
                                {dayLabel}
                              </span>
                            </>
                          ) : isActive ? (
                            <>
                              <span className="w-7 h-7 rounded-full bg-gradient-to-br from-[#7C3AED] to-[#6D28D9] text-white flex items-center justify-center shrink-0 shadow-[0_4px_10px_-3px_rgba(109,40,217,0.5)]">
                                <Play className="w-3.5 h-3.5 fill-white ml-0.5" aria-hidden="true" />
                              </span>
                              <span className="text-xs font-extrabold tracking-wide text-[#6D28D9] uppercase">
                                {dayLabel}
                              </span>
                            </>
                          ) : (
                            <>
                              <Lock className="w-4 h-4 text-[#6B7280] shrink-0" aria-hidden="true" />
                              <span className="text-xs font-bold tracking-wide text-[#4B5563] uppercase">
                                {dayLabel}
                              </span>
                            </>
                          )}
                        </div>

                        <span
                          className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full shrink-0 ${getDifficultyClasses(
                            item.difficulty || 'Easy',
                            isLocked
                          )}`}
                        >
                          {item.difficulty || 'Easy'}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <div className="space-y-1.5">
                        <h3 className="text-[15px] font-bold text-[#19163B] leading-snug line-clamp-2">
                          {item.title}
                        </h3>
                        <p
                          className={`text-xs line-clamp-2 leading-relaxed ${
                            isLocked ? 'text-[#6B7280]' : 'text-[#4B5563]'
                          }`}
                        >
                          {item.description}
                        </p>
                      </div>

                      {/* Feature badges on available cards when space above footer */}
                      {isActive && (item.video_url || item.leetcode_url) && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.video_url && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FFE4E6] text-[#E11D48]">
                              <Video className="w-3 h-3" aria-hidden="true" />
                              <span>Video</span>
                            </span>
                          )}
                          {item.leetcode_url && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-[#FEF3C7] text-[#B45309]">
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              <span>LeetCode</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Card Bottom Footer */}
                    <div
                      className={`pt-3 mt-4 flex items-center justify-between gap-2 ${
                        isLocked ? 'border-t border-[#E6DFFD]' : isActive ? 'border-t border-[#F3F0FC]' : ''
                      }`}
                    >
                      {isCompleted ? (
                        <>
                          <div className="flex items-center gap-1.5 flex-wrap min-w-0">
                            {item.video_url && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-[#FFE4E6] text-[#E11D48]">
                                <Video className="w-3 h-3" aria-hidden="true" />
                                <span>Video</span>
                              </span>
                            )}
                            {item.leetcode_url && (
                              <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-1 rounded-full bg-[#FEF3C7] text-[#B45309]">
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                <span>LeetCode</span>
                              </span>
                            )}
                            {!item.video_url && !item.leetcode_url && (
                              <span className="inline-flex items-center gap-1 text-xs font-bold text-[#047857]">
                                <Star className="w-3.5 h-3.5 fill-[#10B981] text-[#059669]" aria-hidden="true" />
                                <span>+{item.points} XP</span>
                              </span>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                                document.documentElement.requestFullscreen().catch(() => {});
                              }
                              navigate(`/student/contest/day/${item.day_number}`);
                            }}
                            className="mbu-btn-press group inline-flex items-center justify-center gap-1 h-8 px-3.5 rounded-full text-xs font-bold bg-[#059669] hover:bg-[#047857] text-white shadow-[0_4px_12px_-4px_rgba(5,150,105,0.45)] shrink-0"
                          >
                            <span>Review</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : isActive ? (
                        <>
                          <span className="inline-flex items-center gap-1 text-xs font-extrabold text-[#6D28D9]">
                            <Zap className="w-4 h-4 text-[#7C3AED] fill-[#C4B5FD]" aria-hidden="true" />
                            <span>+{item.points} XP</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                                document.documentElement.requestFullscreen().catch(() => {});
                              }
                              navigate(`/student/contest/day/${item.day_number}`);
                            }}
                            className="mbu-btn-press group inline-flex items-center justify-center gap-1 h-8 px-4 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#6D28D9] hover:to-[#5B21B6] shadow-[0_6px_16px_-6px_rgba(109,40,217,0.5)] shrink-0"
                          >
                            <span>Solve</span>
                            <ArrowRight className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-0.5" aria-hidden="true" />
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B7280]">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Locked</span>
                          </span>
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-[#4B5563]">
                            <Star className="w-3.5 h-3.5 text-[#8B5CF6] fill-[#C4B5FD]" aria-hidden="true" />
                            <span>+{item.points} XP</span>
                          </span>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Quick View Modal (Only for unlocked challenges) */}
        {selectedChallenge && selectedChallenge.is_unlocked && (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="contest-modal-title"
            onClick={() => setSelectedChallenge(null)}
            className="mbu-fade-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#19163B]/40 backdrop-blur-sm"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="mbu-modal-in bg-white border border-[#E9E5FA] rounded-3xl max-w-xl w-full p-6 shadow-[0_24px_56px_-16px_rgba(25,22,59,0.28)] space-y-5 relative"
            >
              <button
                type="button"
                onClick={() => setSelectedChallenge(null)}
                aria-label="Close modal"
                className="absolute top-4 right-4 w-8 h-8 rounded-full bg-[#F8F7FF] text-[#6B7280] hover:text-[#19163B] hover:bg-[#EFEAFE] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-2.5 pr-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-full bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] text-white">
                    Day {selectedChallenge.day_number}
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                    +{selectedChallenge.points} XP
                  </span>
                  <span className={`text-[11px] font-bold px-2.5 py-0.5 rounded-full ${getDifficultyClasses(selectedChallenge.difficulty || 'Easy', false)}`}>
                    {selectedChallenge.difficulty || 'Easy'}
                  </span>
                </div>
                <h3
                  id="contest-modal-title"
                  className="font-display text-xl font-bold text-[#19163B]"
                >
                  {selectedChallenge.title}
                </h3>
              </div>

              <div className="p-4 rounded-2xl bg-[#F8F7FF] border border-[#E9E5FA] text-sm text-[#4B5563] leading-relaxed whitespace-pre-line">
                {selectedChallenge.description}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F3F0FC]">
                <button
                  type="button"
                  onClick={() => setSelectedChallenge(null)}
                  className="mbu-btn-press h-10 px-4 rounded-full text-xs font-semibold text-[#6B7280] hover:text-[#19163B] bg-[#F3F4F6] hover:bg-[#E5E7EB]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dayNum = parseInt(selectedChallenge.day_number, 10) || 1;
                    setSelectedChallenge(null);
                    if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
                      document.documentElement.requestFullscreen().catch(() => {});
                    }
                    navigate(`/student/contest/day/${dayNum}`);
                  }}
                  className="mbu-btn-press h-10 px-5 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#7C3AED] to-[#6D28D9] hover:from-[#6D28D9] hover:to-[#5B21B6] shadow-[0_6px_16px_-6px_rgba(109,40,217,0.5)] inline-flex items-center gap-2"
                >
                  <Code2 className="w-4 h-4" />
                  <span>Launch Learning Loop</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default ContestHub;
