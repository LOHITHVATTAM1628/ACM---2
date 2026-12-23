import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import {
  Flame,
  Trophy,
  Calendar,
  CheckCircle2,
  Lock,
  Play,
  Zap,
  X,
  Code2,
  Database,
  Loader2,
  AlertCircle,
  Unlock,
  Video,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import ThankYouScreen from '../components/ThankYouScreen';

const ContestHub = () => {
  const { profile } = useAuth();
  const { isEventClosed } = useEvent();
  const navigate = useNavigate();
  const [challenges, setChallenges] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [selectedChallenge, setSelectedChallenge] = useState(null);

  const currentStreak = profile?.streak_count ?? 0;
  const totalPoints = profile?.total_points ?? 0;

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

    fetchChallenges();
  }, []);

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

  const unlockedCount = challenges.filter((c) => c.is_unlocked).length;
  const totalDays = challenges.length || 21;
  const solvedPercent = challenges.length > 0
    ? Math.min(100, Math.round((currentStreak / challenges.length) * 100))
    : 0;

  if (isEventClosed) {
    return <ThankYouScreen />;
  }

  return (
    <div className="flex-1 w-full bg-[#F8F7FF] text-[#19163B] py-6">
      <div className="app-container space-y-6">
        {/* Compact Header Card */}
        <section className="mbu-enter saas-card p-5 sm:p-6">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
            <div className="space-y-2.5 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F5F3FF] border border-[#DDD6FE] text-[#6D28D9] text-xs font-semibold">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ACM Chapter 21-Day SQL Sprint</span>
              </div>

              <h1 className="font-display text-3xl sm:text-[36px] lg:text-[40px] font-bold text-[#19163B] tracking-tight leading-[1.15]">
                Daily SQL Contest Hub
              </h1>

              <p className="text-sm text-[#6B7280] leading-relaxed">
                {getMotivationalQuote(currentStreak)}
              </p>

              {/* Thin Progress Summary Bar */}
              <div className="pt-1 space-y-1.5 max-w-md">
                <div className="flex items-center justify-between text-xs font-medium text-[#6B7280]">
                  <span>
                    {unlockedCount} of {totalDays} days released
                  </span>
                  <span className="font-semibold text-[#6D28D9]">
                    {solvedPercent}% solved
                  </span>
                </div>
                <div
                  className="w-full h-2 bg-[#EFEAFE] rounded-full overflow-hidden"
                  role="progressbar"
                  aria-valuenow={solvedPercent}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  aria-label="Sprint progress"
                >
                  <div
                    className="h-full bg-[#6D28D9] rounded-full mbu-progress-fill"
                    style={{ width: `${solvedPercent}%` }}
                  />
                </div>
              </div>
            </div>

            {/* Compact Streak & XP Cards */}
            <div className="grid grid-cols-2 sm:flex sm:items-center gap-3 shrink-0">
              <div className="mbu-flame-wrap mbu-lift flex items-center gap-3 bg-[#FFFBEB] border border-[#FDE68A] px-4 py-3 rounded-xl min-w-[148px]">
                <div className="w-9 h-9 rounded-lg bg-[#FEF3C7] flex items-center justify-center shrink-0">
                  <Flame className="w-5 h-5 text-[#F59E0B] fill-[#F59E0B]/25 mbu-flame" aria-hidden="true" />
                </div>
                <div className="leading-tight">
                  <div className="text-[11px] font-medium text-[#92400E]">Active Streak</div>
                  <div className="text-lg font-bold text-[#19163B]">{currentStreak} days</div>
                </div>
              </div>

              <div className="mbu-lift flex items-center gap-3 bg-[#F5F3FF] border border-[#DDD6FE] px-4 py-3 rounded-xl min-w-[148px]">
                <div className="w-9 h-9 rounded-lg bg-[#EDE9FE] flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-[#6D28D9]" aria-hidden="true" />
                </div>
                <div className="leading-tight">
                  <div className="text-[11px] font-medium text-[#6D28D9]">Contest XP</div>
                  <div className="text-lg font-bold text-[#19163B]">{totalPoints} pts</div>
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
          <section className="space-y-4">
            {/* Grid Header + Status Legend */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <h2 className="font-display text-xl font-bold text-[#19163B]">
                Sprint Timeline ({unlockedCount} of {challenges.length} unlocked)
              </h2>
              <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[#6B7280]">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#10B981]" aria-hidden="true" />
                  <span>Completed</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#6D28D9]" aria-hidden="true" />
                  <span>Active</span>
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#D1D5DB]" aria-hidden="true" />
                  <span>Locked</span>
                </span>
              </div>
            </div>

            {/* Clean Equal-Height Responsive Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 auto-rows-fr">
              {challenges.map((item, idx) => {
                const status = getStatus(item);
                const isCompleted = status === 'completed';
                const isActive = status === 'active';
                const isLocked = status === 'locked';

                return (
                  <div
                    key={item.id || item.day_number}
                    style={{ animationDelay: `${Math.min(idx, 12) * 0.03}s` }}
                    onClick={() => !isLocked && setSelectedChallenge(item)}
                    className={`mbu-card-enter h-full rounded-2xl p-5 flex flex-col justify-between ${
                      isLocked
                        ? 'bg-[#F3F4F6] border border-[#E5E7EB] cursor-not-allowed select-none'
                        : isActive
                        ? 'mbu-lift bg-white border border-[#6D28D9]/50 hover:border-[#6D28D9] cursor-pointer'
                        : 'mbu-lift bg-white border border-[#A7F3D0] hover:border-[#10B981] cursor-pointer'
                    }`}
                  >
                    <div className="space-y-3">
                      {/* Card Top Meta */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <span
                            className={`text-[11px] font-bold px-2.5 py-0.5 rounded-md uppercase tracking-wide ${
                              isLocked
                                ? 'bg-[#E5E7EB] text-[#6B7280]'
                                : isActive
                                ? 'bg-[#6D28D9] text-white'
                                : 'bg-[#ECFDF5] text-[#059669] border border-[#A7F3D0]'
                            }`}
                          >
                            Day {String(item.day_number).padStart(2, '0')}
                          </span>
                          {!isLocked && item.is_unlocked && isActive && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#6D28D9]">
                              <Unlock className="w-3 h-3" aria-hidden="true" />
                              <span>Open</span>
                            </span>
                          )}
                        </div>

                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                            isLocked
                              ? 'bg-[#E5E7EB] text-[#6B7280]'
                              : item.difficulty === 'Easy'
                              ? 'bg-[#ECFDF5] text-[#059669]'
                              : item.difficulty === 'Medium'
                              ? 'bg-[#FFFBEB] text-[#B45309]'
                              : 'bg-rose-50 text-rose-600'
                          }`}
                        >
                          {item.difficulty || 'Easy'}
                        </span>
                      </div>

                      {/* Title & Description */}
                      <div className="space-y-1.5">
                        <h3
                          className={`text-[15px] font-semibold leading-snug line-clamp-2 ${
                            isLocked ? 'text-[#6B7280]' : 'text-[#19163B]'
                          }`}
                        >
                          {item.title}
                        </h3>
                        <p className="text-[13px] text-[#6B7280] line-clamp-2 leading-relaxed">
                          {item.description}
                        </p>
                      </div>

                      {/* Feature Badges */}
                      {!isLocked && (item.video_url || item.leetcode_url) && (
                        <div className="flex items-center gap-1.5 flex-wrap">
                          {item.video_url && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-rose-50 text-rose-600 border border-rose-100">
                              <Video className="w-3 h-3" aria-hidden="true" />
                              <span>Video</span>
                            </span>
                          )}
                          {item.leetcode_url && (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded-md bg-[#FFFBEB] text-[#B45309] border border-[#FDE68A]">
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              <span>LeetCode</span>
                            </span>
                          )}
                        </div>
                      )}
                    </div>

                    {/* Footer Action Row (consistent height) */}
                    <div
                      className={`pt-4 mt-4 border-t flex items-center justify-between gap-2 ${
                        isLocked ? 'border-[#E5E7EB]' : 'border-[#F3F0FC]'
                      }`}
                    >
                      {isLocked ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#6B7280]">
                            <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>Locked</span>
                          </span>
                          <span className="text-xs font-semibold text-[#9CA3AF]">
                            +{item.points} XP
                          </span>
                        </>
                      ) : isCompleted ? (
                        <>
                          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                            <CheckCircle2 className="w-4 h-4 text-[#10B981]" aria-hidden="true" />
                            <span>+{item.points} XP</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/student/contest/day/${item.day_number}`);
                            }}
                            className="mbu-btn-press inline-flex items-center justify-center h-9 px-3.5 rounded-lg text-[13px] font-semibold bg-[#ECFDF5] text-[#059669] hover:bg-[#D1FAE5] border border-[#A7F3D0]"
                          >
                            Review
                          </button>
                        </>
                      ) : (
                        <>
                          <span className="inline-flex items-center gap-1 text-[13px] font-bold text-[#6D28D9]">
                            <Zap className="w-3.5 h-3.5 text-[#6D28D9]" aria-hidden="true" />
                            <span>+{item.points} XP</span>
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/student/contest/day/${item.day_number}`);
                            }}
                            className="mbu-btn-press inline-flex items-center justify-center gap-1.5 h-9 px-3.5 rounded-lg text-[13px] font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6]"
                          >
                            <Play className="w-3.5 h-3.5 fill-white" aria-hidden="true" />
                            <span>Solve</span>
                          </button>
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
              className="mbu-modal-in bg-white border border-[#E9E5FA] rounded-2xl max-w-xl w-full p-6 shadow-[0_24px_56px_-16px_rgba(23,21,59,0.28)] space-y-5 relative"
            >
              <button
                type="button"
                onClick={() => setSelectedChallenge(null)}
                aria-label="Close modal"
                className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-[#F8F7FF] text-[#6B7280] hover:text-[#19163B] hover:bg-[#EFEAFE] flex items-center justify-center transition-colors"
              >
                <X className="w-4 h-4" />
              </button>

              <div className="space-y-2.5 pr-10">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wide px-2.5 py-0.5 rounded-md bg-[#6D28D9] text-white">
                    Day {selectedChallenge.day_number}
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#F5F3FF] text-[#6D28D9] border border-[#DDD6FE]">
                    +{selectedChallenge.points} XP
                  </span>
                  <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-md bg-[#F3F4F6] text-[#4B5563]">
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

              <div className="p-4 rounded-xl bg-[#F8F7FF] border border-[#E9E5FA] text-sm text-[#4B5563] leading-relaxed whitespace-pre-line">
                {selectedChallenge.description}
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#F3F0FC]">
                <button
                  type="button"
                  onClick={() => setSelectedChallenge(null)}
                  className="mbu-btn-press h-10 px-4 rounded-lg text-xs font-semibold text-[#6B7280] hover:text-[#19163B] bg-[#F3F4F6] hover:bg-[#E5E7EB]"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const dayNum = parseInt(selectedChallenge.day_number, 10) || 1;
                    setSelectedChallenge(null);
                    navigate(`/student/contest/day/${dayNum}`);
                  }}
                  className="mbu-btn-press h-10 px-5 rounded-lg text-xs font-semibold text-white bg-[#6D28D9] hover:bg-[#5B21B6] inline-flex items-center gap-2"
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
