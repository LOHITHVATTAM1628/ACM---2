import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import CodeMirror from '@uiw/react-codemirror';
import { sql } from '@codemirror/lang-sql';
import { oneDark } from '@codemirror/theme-one-dark';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import { useEvent } from '../context/EventContext';
import { executeChallenge, getSqlInstance, inspectSchema } from '../lib/sqlEngine';
import ThankYouScreen from '../components/ThankYouScreen';
import { 
  Play, 
  Send, 
  ArrowLeft, 
  Database, 
  Sparkles, 
  CheckCircle2, 
  XCircle, 
  RotateCcw, 
  Terminal as TerminalIcon, 
  Table as TableIcon,
  HelpCircle,
  ChevronRight,
  Loader2,
  AlertCircle,
  Video,
  BookOpen,
  Check,
  Award,
  RefreshCw,
  Tv,
  FileQuestion,
  Code2,
  ExternalLink,
  Clock,
  ShieldAlert,
  Lock
} from 'lucide-react';

function getYouTubeEmbedUrl(url) {
  if (!url) return null;
  const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(regExp);
  return (match && match[2].length === 11)
    ? `https://www.youtube-nocookie.com/embed/${match[2]}`
    : url;
}

// Persisted SQL workspace deadline per student and challenge: { deadline, expired }.
const getSqlSessionKey = (userId, challengeId) => `sql_session_${userId}_${challengeId}`;

const readSqlSession = (key) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

const writeSqlSession = (key, session) => {
  try {
    localStorage.setItem(key, JSON.stringify(session));
  } catch {
    // Storage unavailable (private mode or quota); the in-memory lock still applies.
  }
};

const clearSqlSession = (key) => {
  try {
    localStorage.removeItem(key);
  } catch {
    // Ignore storage errors.
  }
};

// True when a challenge_submissions row represents a final submission.
const isSubmittedRow = (row) => Boolean(row) && row.submitted_at !== null;

const ChallengePlayground = () => {
  const { dayNumber } = useParams();
  const navigate = useNavigate();
  const { user, profile, refreshProfile } = useAuth();
  const { isEventClosed } = useEvent();

  // Exam fullscreen & navigation lock state
  const [showFullscreenWarning, setShowFullscreenWarning] = useState(false);
  const [showSubmitExamModal, setShowSubmitExamModal] = useState(false);
  const examSubmittedRef = useRef(false);
  const autoSubmitTriggeredRef = useRef(false);

  // Anti-Cheat: Internal clipboard tracker for on-page text copying
  const internalClipboard = useRef("");

  // Top-level learning loop tab: 'lesson' | 'quiz' | 'workspace'
  const [learningTab, setLearningTab] = useState('lesson');

  const [challenge, setChallenge] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [schemaData, setSchemaData] = useState(null);

  // Quiz State
  const [quizQuestions, setQuizQuestions] = useState([]);
  const [quizLoading, setQuizLoading] = useState(false);
  const [quizAnswers, setQuizAnswers] = useState({}); // { [questionId]: selectedOptionIndex }
  const [quizSubmitted, setQuizSubmitted] = useState(false);
  const [quizScore, setQuizScore] = useState(null);
  const [quizAttempt, setQuizAttempt] = useState(null); // null = loading, false = no attempt, object = existing attempt
  const [currentQuestionIdx, setCurrentQuestionIdx] = useState(0);
  const [isQuizActive, setIsQuizActive] = useState(false);
  const [timeLeft, setTimeLeft] = useState(10);
  const [quizSaveError, setQuizSaveError] = useState(null);
  const [isSavingQuiz, setIsSavingQuiz] = useState(false);
  const quizAttemptExistsRef = useRef(false);
  const quizStatusRequestRef = useRef(0);
  const quizQuestionsRequestRef = useRef(0);

  // SQL Workspace State (Preserved across tab switches)
  const [code, setCode] = useState('');
  const [isRunning, setIsRunning] = useState(false);
  const [editorSubTab, setEditorSubTab] = useState('output'); // 'output' | 'expected' | 'console'
  const [results, setResults] = useState(null);
  const [logs, setLogs] = useState([]);
  const [engineReady, setEngineReady] = useState(false);
  const [engineError, setEngineError] = useState(null);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);

  // SQL Workspace Countdown Timer & Locking State
  const [sqlTimeLeft, setSqlTimeLeft] = useState(300);
  const [isSqlLocked, setIsSqlLocked] = useState(false);
  // The submitted challenge_submissions row from Supabase (null = not submitted).
  // This, not browser storage, decides whether the one-time attempt is used.
  const [sqlSubmission, setSqlSubmission] = useState(null);
  const sqlSubmissionExistsRef = useRef(false);
  const sqlStatusRequestRef = useRef(0);
  const sqlSubmitInFlightRef = useRef(false);
  const sqlTimeExpiredRef = useRef(false);
  const submitSolutionRef = useRef(null);

  // Attempt fullscreen when exam is active; exit fullscreen if challenge fails to load or event is closed
  useEffect(() => {
    if (loading) return;

    if (error || !challenge || isEventClosed) {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setShowFullscreenWarning(false);
      return;
    }

    if (examSubmittedRef.current) return;

    const enterFullscreen = async () => {
      try {
        if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
          await document.documentElement.requestFullscreen();
        }
      } catch {
        setShowFullscreenWarning(true);
      }
    };
    enterFullscreen();
  }, [loading, error, challenge, isEventClosed]);

  // Pre-load sql.js WASM
  useEffect(() => {
    let isMounted = true;

    const initWasmEngine = async () => {
      try {
        setEngineError(null);
        await getSqlInstance();
        if (isMounted) {
          setEngineReady(true);
          setEngineError(null);
          setLogs((prev) => [
            ...prev,
            { type: 'info', text: 'WebAssembly SQL engine initialized successfully.' },
          ]);
        }
      } catch (error) {
        console.error('SQL Engine Init Failed:', error);
        if (isMounted) {
          setEngineReady(false);
          const errorMsg = error?.message || String(error);
          setEngineError(errorMsg);
          setLogs((prev) => [
            ...prev,
            { type: 'error', text: `SQL Engine Init Failed: ${errorMsg}` },
          ]);
        }
      }
    };

    initWasmEngine();
    return () => {
      isMounted = false;
    };
  }, []);

  const parsedDay = parseInt(dayNumber, 10);
  const activeUserId = user?.id || profile?.id;

  const fetchQuizAttemptStatus = useCallback(async (challengeId) => {
    if (!challengeId) return null;
    const requestId = ++quizStatusRequestRef.current;

    let currentUserId = activeUserId;
    if (!currentUserId) {
      const { data: authData, error: authError } = await supabase.auth.getUser();
      if (authError) throw authError;
      currentUserId = authData?.user?.id || null;
    }

    if (!currentUserId) {
      throw new Error('Could not identify the signed-in student.');
    }

    const { data: attemptRows, error: attemptError } = await supabase
      .from('quiz_attempts')
      .select('*')
      .eq('user_id', currentUserId)
      .eq('challenge_id', challengeId)
      .limit(1);

    if (attemptError) throw attemptError;
    if (requestId !== quizStatusRequestRef.current) return null;

    const attemptData = Array.isArray(attemptRows) && attemptRows.length > 0
      ? attemptRows[0]
      : null;

    if (attemptData) {
      quizAttemptExistsRef.current = true;
      setQuizAttempt(attemptData);
      setQuizSubmitted(true);
      const scoreVal = attemptData.score ?? 0;
      const totalVal = attemptData.total_questions || 1;
      const pointsVal = attemptData.score_xp ?? attemptData.points_earned ?? (scoreVal * 20);
      setQuizScore({
        correct: scoreVal,
        total: totalVal,
        percentage: Math.round((scoreVal / totalVal) * 100),
        pointsEarned: pointsVal,
      });
      setQuizSaveError(null);
      return attemptData;
    }

    const hadAttempt = quizAttemptExistsRef.current;
    quizAttemptExistsRef.current = false;
    setQuizAttempt(false);
    setQuizSubmitted(false);
    setQuizScore(null);
    setQuizSaveError(null);

    if (hadAttempt) {
      setQuizAnswers({});
      setCurrentQuestionIdx(0);
      setIsQuizActive(false);
    }

    return null;
  }, [activeUserId]);

  const fetchQuizQuestionsAndAttempt = useCallback(async (challengeId) => {
    if (!challengeId) return;
    const requestId = ++quizQuestionsRequestRef.current;

    setQuizLoading(true);
    try {
      const { data: questionsData, error: questionsError } = await supabase
        .from('quiz_questions')
        .select('*')
        .eq('challenge_id', challengeId)
        .order('id', { ascending: true });

      if (questionsError) throw questionsError;
      if (requestId !== quizQuestionsRequestRef.current) return;
      setQuizQuestions(questionsData || []);
      await fetchQuizAttemptStatus(challengeId);
    } catch (statusError) {
      if (requestId === quizQuestionsRequestRef.current) {
        console.error('Could not refresh quiz questions or attempt status:', statusError);
        setQuizSaveError(
          `Could not verify the current quiz attempt status: ${statusError?.message || statusError}`
        );
        if (!quizAttemptExistsRef.current) {
          setQuizAttempt(null);
        }
      }
    } finally {
      if (requestId === quizQuestionsRequestRef.current) {
        setQuizLoading(false);
      }
    }
  }, [fetchQuizAttemptStatus]);

  const fetchSqlSubmissionStatus = useCallback(async (challengeId, timerSeconds = 300) => {
    if (!activeUserId || !challengeId) return null;
    const requestId = ++sqlStatusRequestRef.current;

    let { data: existingSubmission, error: submissionError } = await supabase
      .from('challenge_submissions')
      .select('*')
      .eq('user_id', activeUserId)
      .eq('challenge_id', challengeId)
      .eq('is_active', true)
      .maybeSingle();

    // 42703: is_active column not migrated yet; any existing row counts as active.
    if (submissionError?.code === '42703') {
      ({ data: existingSubmission, error: submissionError } = await supabase
        .from('challenge_submissions')
        .select('*')
        .eq('user_id', activeUserId)
        .eq('challenge_id', challengeId)
        .limit(1)
        .maybeSingle());
    }
    if (submissionError) throw submissionError;
    if (requestId !== sqlStatusRequestRef.current) return null;

    // A row opened by start_challenge_session has submitted_at = null until the
    // final submit. Before the migration there is no submitted_at column
    // (undefined), and any row means the challenge was submitted.
    const hasSubmission = isSubmittedRow(existingSubmission);
    const previouslyHadSubmission = sqlSubmissionExistsRef.current;
    sqlSubmissionExistsRef.current = hasSubmission;

    if (hasSubmission) {
      setSqlSubmission(existingSubmission);
      setIsSqlLocked(true);
      setShowSuccessBanner(true);
    } else {
      setSqlSubmission(null);
      setShowSuccessBanner(false);
      if (previouslyHadSubmission) {
        // Admin reset: give the student a fresh one-time attempt.
        clearSqlSession(getSqlSessionKey(activeUserId, challengeId));
        sqlTimeExpiredRef.current = false;
        setIsSqlLocked(false);
        setSqlTimeLeft(Number(timerSeconds) || 300);
        setResults(null);
      }
    }

    return hasSubmission ? existingSubmission : null;
  }, [activeUserId]);

  useEffect(() => {
    void refreshProfile();
  }, [dayNumber, refreshProfile]);

  // Fetch Challenge & Quizzes & User Attempt from Supabase
  useEffect(() => {
    if (isNaN(parsedDay) || parsedDay < 1) {
      setError(`Invalid challenge day "${dayNumber || 'undefined'}". Please select a valid challenge from 1 to 21.`);
      setLoading(false);
      setChallenge(null);
      return;
    }

    const fetchChallengeData = async () => {
      setLoading(true);
      setError(null);
      setLearningTab('lesson');
      setShowSuccessBanner(false);
      setResults(null);
      setLogs([]);
      setIsSqlLocked(false);
      setQuizSubmitted(false);
      setQuizAnswers({});
      setQuizScore(null);
      setQuizAttempt(null);
      quizAttemptExistsRef.current = false;
      sqlSubmissionExistsRef.current = false;
      sqlTimeExpiredRef.current = false;
      setSqlSubmission(null);
      quizStatusRequestRef.current += 1;
      quizQuestionsRequestRef.current += 1;
      sqlStatusRequestRef.current += 1;
      setCurrentQuestionIdx(0);
      setIsQuizActive(false);
      setQuizSaveError(null);

      try {
        const { data, error: fetchErr } = await supabase
          .from('challenges')
          .select('*')
          .eq('day_number', parsedDay)
          .maybeSingle();

        if (fetchErr) throw fetchErr;

        if (!data) {
          setError(`Day ${parsedDay} challenge has not been published yet by the chapter administrators.`);
          setChallenge(null);
        } else {
          setChallenge(data);
          const initialQuizTimer = Number(data.quiz_timer_seconds) || 10;
          const initialSqlTimer = Number(data.sql_timer_seconds) || 300;
          setTimeLeft(initialQuizTimer);
          setSqlTimeLeft(initialSqlTimer);
          setIsSqlLocked(false);

          // Generate starter code
          const starter = `-- Day ${String(data.day_number).padStart(2, '0')}: ${data.title}\n-- Write your SQL query below:\n\nSELECT \n`;
          setCode(starter);

          // Dynamically inspect schema from init_sql
          if (data.init_sql) {
            try {
              const inspected = await inspectSchema(data.init_sql);
              setSchemaData(inspected);
            } catch (schemaErr) {
              console.error('Schema Setup Error:', schemaErr);
              const schemaErrMsg = `Schema Setup Error: ${schemaErr?.message || schemaErr}`;
              setEngineError(schemaErrMsg);
              setLogs((prev) => [
                ...prev,
                { type: 'error', text: schemaErrMsg },
              ]);
            }
          }

          setLogs((prev) => [
            ...prev,
            { 
              type: 'info', 
              text: `Loaded Day ${data.day_number} environment ("${data.title}"). Ready to execute.` 
            }
          ]);

          // Supabase is authoritative for both one-time attempt locks.
          await fetchQuizQuestionsAndAttempt(data.id);
          try {
            await fetchSqlSubmissionStatus(data.id, initialSqlTimer);
          } catch (submissionStatusError) {
            console.error('Could not refresh Commit2Query submission status:', submissionStatusError);
            setLogs((prev) => [
              ...prev,
              {
                type: 'error',
                text: `Could not verify Commit2Query status: ${submissionStatusError?.message || submissionStatusError}`,
              },
            ]);
          }
        }
      } catch (err) {
        console.error('Error loading challenge:', err);
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };

    fetchChallengeData();
  }, [dayNumber, parsedDay, fetchQuizQuestionsAndAttempt, fetchSqlSubmissionStatus]);

  // Re-check quiz attempt status whenever student switches to the Quiz tab or auth/challenge loads
  useEffect(() => {
    if (learningTab === 'quiz' && challenge?.id) {
      fetchQuizQuestionsAndAttempt(challenge.id);
    }
  }, [learningTab, challenge?.id, fetchQuizQuestionsAndAttempt]);

  // Exam Lock: block browser Back and warn on fullscreen exit until Submit Exam is confirmed
  useEffect(() => {
    if (loading || error || !challenge || isEventClosed || examSubmittedRef.current) {
      return;
    }

    window.history.pushState(null, '', window.location.href);

    const handlePopState = () => {
      if (!examSubmittedRef.current) {
        window.history.pushState(null, '', window.location.href);
      }
    };

    const handleFullscreenChange = () => {
      if (!examSubmittedRef.current && !document.fullscreenElement) {
        setShowFullscreenWarning(true);
      }
    };

    window.addEventListener('popstate', handlePopState);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [loading, error, challenge, isEventClosed]);

  // Tab-switch detection: auto-submit test if student switches browser tabs or leaves window
  useEffect(() => {
    if (loading || error || !challenge || isEventClosed || examSubmittedRef.current) {
      return;
    }

    const triggerAutoSubmit = async () => {
      if (examSubmittedRef.current || autoSubmitTriggeredRef.current) return;
      autoSubmitTriggeredRef.current = true;

      if (learningTab === 'quiz' && isQuizActive && !quizSubmitted) {
        await finalizeQuiz(quizAnswers);
      } else if (learningTab === 'workspace' && !isSqlLocked && code?.trim()) {
        await handleSubmitSolution({ auto: true });
      }

      await handleConfirmSubmitExam();
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        triggerAutoSubmit();
      }
    };

    const handleWindowBlur = () => {
      // Ignore blur caused by clicking inside the YouTube lesson iframe
      if (document.activeElement && document.activeElement.tagName === 'IFRAME') {
        return;
      }
      triggerAutoSubmit();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('blur', handleWindowBlur);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('blur', handleWindowBlur);
    };
  }, [loading, error, challenge, isEventClosed, learningTab, isQuizActive, quizSubmitted, quizAnswers, isSqlLocked, code]);

  // Copy/cut/paste restrictions during active Quiz or Commit2Query
  useEffect(() => {
    const isQuizExamActive = learningTab === 'quiz' && isQuizActive && !quizSubmitted;
    const isSqlExamActive = learningTab === 'workspace';

    if (!isQuizExamActive && !isSqlExamActive) return;

    const blockEvent = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };

    document.addEventListener('contextmenu', blockEvent, true);
    document.addEventListener('copy', blockEvent, true);
    document.addEventListener('cut', blockEvent, true);
    document.addEventListener('paste', blockEvent, true);
    document.addEventListener('drop', blockEvent, true);

    return () => {
      document.removeEventListener('contextmenu', blockEvent, true);
      document.removeEventListener('copy', blockEvent, true);
      document.removeEventListener('cut', blockEvent, true);
      document.removeEventListener('paste', blockEvent, true);
      document.removeEventListener('drop', blockEvent, true);
    };
  }, [learningTab, isQuizActive, quizSubmitted]);

  // Re-check Commit2Query from Supabase when its tab opens. Browser storage is
  // never allowed to lock a submission after an administrator deletes its row.
  useEffect(() => {
    if (learningTab !== 'workspace' || !challenge?.id) return;

    fetchSqlSubmissionStatus(challenge.id, challenge.sql_timer_seconds).catch((statusError) => {
      console.error('Could not refresh Commit2Query submission status:', statusError);
    });
  }, [learningTab, challenge?.id, challenge?.sql_timer_seconds, fetchSqlSubmissionStatus]);

  // Keep an already-open student page synchronized with admin resets. Realtime
  // gives immediate updates; focus/visibility refreshes cover disconnected or
  // unpublished Realtime channels.
  useEffect(() => {
    if (!activeUserId || !challenge?.id) return;

    let disposed = false;
    let quizRefreshTimer = null;
    let sqlRefreshTimer = null;

    const refreshQuizState = async () => {
      try {
        await fetchQuizAttemptStatus(challenge.id);
        await refreshProfile();
      } catch (statusError) {
        if (!disposed) {
          console.error('Could not synchronize quiz reset state:', statusError);
        }
      }
    };

    const refreshSqlState = async () => {
      try {
        await fetchSqlSubmissionStatus(challenge.id, challenge.sql_timer_seconds);
        await refreshProfile();
      } catch (statusError) {
        if (!disposed) {
          console.error('Could not synchronize Commit2Query reset state:', statusError);
        }
      }
    };

    const eventCanAffectCurrentChallenge = (payload) => {
      const row = payload?.new && Object.keys(payload.new).length > 0
        ? payload.new
        : payload?.old;
      if (row?.user_id && row.user_id !== activeUserId) return false;
      if (row?.challenge_id && row.challenge_id !== challenge.id) return false;
      return true;
    };

    const scheduleQuizRefresh = (payload) => {
      if (!eventCanAffectCurrentChallenge(payload)) return;
      if (quizRefreshTimer) window.clearTimeout(quizRefreshTimer);
      quizRefreshTimer = window.setTimeout(() => { void refreshQuizState(); }, 75);
    };

    const scheduleSqlRefresh = (payload) => {
      if (!eventCanAffectCurrentChallenge(payload)) return;
      if (sqlRefreshTimer) window.clearTimeout(sqlRefreshTimer);
      sqlRefreshTimer = window.setTimeout(() => { void refreshSqlState(); }, 75);
    };

    const refreshVisibleState = () => {
      if (document.visibilityState === 'visible') {
        void refreshQuizState();
        void refreshSqlState();
      }
    };

    window.addEventListener('focus', refreshVisibleState);
    document.addEventListener('visibilitychange', refreshVisibleState);

    const resetChannel = supabase
      .channel(`student-reset-sync-${activeUserId}-${challenge.id}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'quiz_attempts' },
        scheduleQuizRefresh
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'challenge_submissions' },
        scheduleSqlRefresh
      )
      .subscribe((status) => {
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
          console.error(`Student reset Realtime channel status: ${status}`);
        }
      });

    return () => {
      disposed = true;
      if (quizRefreshTimer) window.clearTimeout(quizRefreshTimer);
      if (sqlRefreshTimer) window.clearTimeout(sqlRefreshTimer);
      window.removeEventListener('focus', refreshVisibleState);
      document.removeEventListener('visibilitychange', refreshVisibleState);
      supabase.removeChannel(resetChannel);
    };
  }, [
    activeUserId,
    challenge?.id,
    challenge?.sql_timer_seconds,
    fetchQuizAttemptStatus,
    fetchSqlSubmissionStatus,
    refreshProfile,
  ]);

  // SQL Workspace Countdown Timer. Opening the workspace calls
  // start_challenge_session, which stores started_at in Supabase the first time
  // and returns the remaining seconds. Reloads, logout/login, cleared storage,
  // or another device therefore resume the same countdown. At time-up the
  // current code is auto-submitted as the one final submission.
  // The same rule applies to every day (1-21).
  useEffect(() => {
    if (learningTab !== 'workspace' || isSqlLocked || showSuccessBanner || !challenge || !activeUserId) {
      return undefined;
    }

    let disposed = false;
    let timer = null;
    let deadline = null;

    const expire = (showAlert) => {
      if (timer) clearInterval(timer);
      timer = null;
      sqlTimeExpiredRef.current = true;
      setSqlTimeLeft(0);
      setIsSqlLocked(true);
      if (showAlert) alert('Time is up! Your SQL answer has been submitted and the editor is now locked.');
      void submitSolutionRef.current?.({ auto: true });
    };

    const tick = () => {
      const remaining = Math.ceil((deadline - Date.now()) / 1000);
      if (remaining <= 0) {
        expire(true);
        return;
      }
      setSqlTimeLeft(remaining);
    };

    const startCountdown = (remainingSeconds) => {
      if (disposed) return;
      if (remainingSeconds <= 0) {
        // Time already ran out on an earlier visit or another device.
        expire(false);
        return;
      }
      deadline = Date.now() + remainingSeconds * 1000;
      setSqlTimeLeft(remainingSeconds);
      timer = setInterval(tick, 1000);
    };

    // Browser-only timer, used only while start_challenge_session is not deployed.
    const startLocalCountdown = () => {
      const key = getSqlSessionKey(activeUserId, challenge.id);
      let session = readSqlSession(key);
      if (!session || !Number.isFinite(session.deadline)) {
        session = { deadline: Date.now() + (Number(challenge.sql_timer_seconds) || 300) * 1000 };
        writeSqlSession(key, session);
      }
      startCountdown(Math.ceil((session.deadline - Date.now()) / 1000));
    };

    (async () => {
      const { data, error: startError } = await supabase.rpc('start_challenge_session', {
        p_challenge_id: challenge.id,
      });
      if (disposed) return;

      if (startError) {
        if (startError.code !== 'PGRST202') {
          console.error('Supabase RPC start_challenge_session failed:', startError);
        }
        startLocalCountdown();
        return;
      }

      const result = Array.isArray(data) ? data[0] : data;
      if (result?.submitted) {
        // Already submitted (possibly from another device): lock from the DB row.
        sqlSubmissionExistsRef.current = true;
        setSqlSubmission(result.submission);
        setIsSqlLocked(true);
        setShowSuccessBanner(true);
        return;
      }
      startCountdown(Number(result?.remaining_seconds) || 0);
    })();

    return () => {
      disposed = true;
      if (timer) clearInterval(timer);
    };
  }, [learningTab, isSqlLocked, showSuccessBanner, challenge, activeUserId]);

  // Format seconds into MM:SS format
  const formatSqlTime = (totalSecs) => {
    const mins = Math.floor(Math.max(0, totalSecs) / 60);
    const secs = Math.max(0, totalSecs) % 60;
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const timerDuration = Number(challenge?.quiz_timer_seconds) || 10;

  // Dynamic Countdown Timer per Question
  useEffect(() => {
    if (!isQuizActive || quizSubmitted || quizQuestions.length === 0 || currentQuestionIdx >= quizQuestions.length) {
      return;
    }

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          // Timeout reached: automatically mark as unanswered/timed-out and advance
          handleQuestionTimeout();
          return timerDuration;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [isQuizActive, quizSubmitted, currentQuestionIdx, quizQuestions.length, quizAnswers, timerDuration]);

  // Handle Question Timeout (Auto-Skip / Auto-Submit)
  const handleQuestionTimeout = () => {
    const currentQ = quizQuestions[currentQuestionIdx];
    if (!currentQ) return;

    const updatedAnswers = {
      ...quizAnswers,
      [currentQ.id]: -1, // -1 signifies timed out / unanswered
    };
    setQuizAnswers(updatedAnswers);

    if (currentQuestionIdx + 1 < quizQuestions.length) {
      setCurrentQuestionIdx((prev) => prev + 1);
      setTimeLeft(timerDuration);
    } else {
      // Last question finished
      finalizeQuiz(updatedAnswers);
    }
  };

  // Handle user selecting an option
  const handleOptionSelect = (optionIdx) => {
    if (!isQuizActive || quizSubmitted) return;

    const currentQ = quizQuestions[currentQuestionIdx];
    if (!currentQ) return;

    const updatedAnswers = {
      ...quizAnswers,
      [currentQ.id]: optionIdx,
    };
    setQuizAnswers(updatedAnswers);

    if (currentQuestionIdx + 1 < quizQuestions.length) {
      setCurrentQuestionIdx((prev) => prev + 1);
      setTimeLeft(timerDuration);
    } else {
      // Last question finished
      finalizeQuiz(updatedAnswers);
    }
  };

  // Fallback used only when the submit_quiz_attempt RPC is not deployed.
  // Returns the same shape as the RPC: { attempt, already_submitted, points_awarded }.
  const saveQuizAttemptDirectly = async (userId, finalAnswers) => {
    const { data: existingRows, error: existingError } = await supabase
      .from('quiz_attempts')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_id', challenge.id)
      .limit(1);
    if (existingError) throw existingError;
    if (existingRows?.length > 0) {
      return { attempt: existingRows[0], already_submitted: true, points_awarded: 0 };
    }

    const correctCount = quizQuestions.filter(
      (q) => finalAnswers[q.id] !== undefined && Number(finalAnswers[q.id]) === Number(q.correct_answer)
    ).length;
    const earnedXP = correctCount * 20;

    const { data: inserted, error: insertError } = await supabase
      .from('quiz_attempts')
      .insert([{
        user_id: userId,
        challenge_id: challenge.id,
        score: correctCount,
        score_xp: earnedXP,
        points_earned: earnedXP,
        total_questions: quizQuestions.length,
      }])
      .select()
      .single();
    if (insertError) throw insertError;

    if (earnedXP > 0) {
      const { data: profRow, error: profReadError } = await supabase
        .from('profiles')
        .select('total_points')
        .eq('id', userId)
        .maybeSingle();
      if (profReadError) throw profReadError;
      const { error: profUpdateError } = await supabase
        .from('profiles')
        .update({ total_points: (profRow?.total_points ?? 0) + earnedXP })
        .eq('id', userId);
      if (profUpdateError) throw profUpdateError;
    }

    return { attempt: inserted, already_submitted: false, points_awarded: earnedXP };
  };

  // Fallback used only when the submit_challenge_solution RPC is not deployed.
  // Returns the same shape as the RPC: { submission, already_submitted, points_awarded }.
  const saveChallengeSubmissionDirectly = async (userId, isCorrect) => {
    const { data: existingRows, error: existingError } = await supabase
      .from('challenge_submissions')
      .select('*')
      .eq('user_id', userId)
      .eq('challenge_id', challenge.id)
      .limit(1);
    if (existingError) throw existingError;

    // A row already exists: reactivate it if an admin reset it, but never award XP twice.
    if (existingRows?.length > 0) {
      const existing = existingRows[0];
      if (existing.is_active === false) {
        const { data: reactivated, error: reactivateError } = await supabase
          .from('challenge_submissions')
          .update({ is_active: true })
          .eq('id', existing.id)
          .select('id');
        if (reactivateError) throw reactivateError;
        // RLS can silently block the update (0 rows). Do not report a lock that
        // was never saved, or the attempt reopens on every reload.
        if (!reactivated || reactivated.length === 0) {
          throw new Error(
            'The database blocked saving this submission after an admin reset. '
            + 'Ask the admin to run supabase/migrations/20261231100000_strict_one_time_sql_submission.sql.'
          );
        }
      }
      return {
        submission: { ...existing, is_active: true },
        already_submitted: existing.is_active !== false,
        points_awarded: 0,
      };
    }

    const { data: inserted, error: insertError } = await supabase
      .from('challenge_submissions')
      .insert([{ user_id: userId, challenge_id: challenge.id }])
      .select()
      .single();
    if (insertError) throw insertError;

    // Incorrect submissions are recorded (and lock the attempt) but earn no XP.
    if (!isCorrect) {
      return {
        submission: { ...inserted, is_active: true, is_correct: false },
        already_submitted: false,
        points_awarded: 0,
      };
    }

    const challengePoints = Number(challenge.points) || 100;
    const { data: profRow, error: profReadError } = await supabase
      .from('profiles')
      .select('total_points, streak_count')
      .eq('id', userId)
      .maybeSingle();
    if (profReadError) throw profReadError;
    const { error: profUpdateError } = await supabase
      .from('profiles')
      .update({
        total_points: (profRow?.total_points ?? 0) + challengePoints,
        streak_count: Math.max(profRow?.streak_count ?? 0, Number(challenge.day_number) || 1),
      })
      .eq('id', userId);
    if (profUpdateError) throw profUpdateError;

    return {
      submission: { ...inserted, is_active: true },
      already_submitted: false,
      points_awarded: challengePoints,
    };
  };

  // Finalize Quiz & Calculate Points
  const finalizeQuiz = async (finalAnswers) => {
    if (quizSubmitted || isSavingQuiz) return;
    setIsQuizActive(false);
    setQuizSaveError(null);
    if (quizQuestions.length === 0 || !challenge) return;

    // The database RPC grades finalAnswers against quiz_questions and derives
    // both the score and XP. Client-calculated values are not trusted.

    let validUserId = user?.id || profile?.id;
    if (!validUserId) {
      try {
        const { data: authData } = await supabase.auth.getUser();
        if (authData?.user?.id) {
          validUserId = authData.user.id;
        }
      } catch (authLookupErr) {
        console.warn("Auth lookup fallback error:", authLookupErr);
      }
    }

    if (!validUserId) {
      console.error("Missing User ID. Cannot save quiz.");
      alert("Authentication error: Could not identify your user profile. Please refresh the page.");
      setQuizSaveError("Authentication error: Could not identify your user profile. Please refresh the page.");
      return;
    }

    if (!challenge?.id) {
      console.error("Missing Challenge ID. Cannot save quiz.");
      alert("Error: Challenge ID is missing. Please refresh the page.");
      setQuizSaveError("Error: Challenge ID is missing. Please refresh the page.");
      return;
    }

    setIsSavingQuiz(true);
    try {
      const rpcArguments = {
        p_challenge_id: challenge.id,
        p_answers: finalAnswers,
      };
      let { data, error: submitError } = await supabase.rpc(
        'submit_quiz_attempt',
        rpcArguments
      );

      // PGRST202: the RPC is not deployed in this Supabase project yet. Fall back
      // to direct table writes so students can still save their quiz.
      if (submitError?.code === 'PGRST202') {
        console.warn('submit_quiz_attempt RPC is missing; using direct table writes.');
        data = await saveQuizAttemptDirectly(validUserId, finalAnswers);
        submitError = null;
      }

      if (submitError) {
        console.error('Supabase RPC submit_quiz_attempt failed:', {
          arguments: rpcArguments,
          error: submitError,
        });
        throw new Error(submitError.message || 'Failed to save quiz results.');
      }

      const result = Array.isArray(data) ? data[0] : data;
      const savedAttempt = result?.attempt;
      if (!savedAttempt || savedAttempt.challenge_id !== challenge.id) {
        console.error('Supabase RPC submit_quiz_attempt returned an unexpected result:', data);
        throw new Error('The database returned an invalid quiz-attempt confirmation.');
      }

      setQuizSaveError(null);
      await fetchQuizAttemptStatus(challenge.id);
      await refreshProfile();

    } catch (err) {
      console.error("Quiz Save Failed:", err.message || err);
      const errMsg = err?.message || "Failed to save quiz results to database. Please check your connection.";
      setQuizSaveError(errMsg);
    } finally {
      setIsSavingQuiz(false);
    }
  };

  const handleStartQuiz = () => {
    if (quizLoading || quizAttempt === null) {
      alert('Quiz attempt status is still being verified. Please wait and try again.');
      return;
    }
    if (quizSubmitted || quizAttempt) {
      alert("⚠️ 1-Time Attempt Limit: You have already completed this Knowledge Check.");
      return;
    }
    const duration = Number(challenge?.quiz_timer_seconds) || 10;
    setIsQuizActive(true);
    setCurrentQuestionIdx(0);
    setTimeLeft(duration);
    setQuizAnswers({});
    setQuizSubmitted(false);
  };

  // Execute a repeatable preview. This never consumes the submission attempt,
  // changes the timer, writes to Supabase, or awards points.
  const handleRunCode = async () => {
    if (!challenge) {
      console.warn("No active challenge loaded.");
      return;
    }
    if (!code || !code.trim()) {
      const emptyMsg = "Please enter a SQL query before running.";
      setResults({
        studentOutput: { columns: [], values: [] },
        expectedOutput: null,
        isCorrect: false,
        error: emptyMsg,
        testStatus: 'error',
      });
      setEditorSubTab('output');
      setLogs((prev) => [...prev, { type: 'warn', text: `[Query Warning] ${emptyMsg}` }]);
      return;
    }

    setIsRunning(true);
    setShowSuccessBanner(false);

    try {
      // Use the same local grader as final submission so preview feedback is
      // meaningful, while keeping this path completely side-effect free.
      const testResult = await executeChallenge({
        initSql: challenge.init_sql,
        studentQuery: code,
        solutionQuery: challenge.solution_query,
      });
      const testStatus = testResult.error
        ? 'error'
        : testResult.isCorrect
        ? 'passed'
        : 'failed';

      setResults({ ...testResult, testStatus });
      setEditorSubTab('output');

      if (testResult.error) {
        setLogs((prev) => [
          ...prev,
          { type: 'error', text: `[Test Failed] ${testResult.error}` },
        ]);
      } else if (testResult.isCorrect) {
        setLogs((prev) => [
          ...prev,
          { type: 'success', text: 'Test case passed! You can submit the code.' },
        ]);
      } else {
        setLogs((prev) => [
          ...prev,
          { type: 'warn', text: 'Test case failed: output mismatch. Edit your query and try again.' },
        ]);
      }
    } catch (err) {
      const errorMessage = err.message || String(err);
      console.log("SQL Test Error:", err);
      setResults({
        studentOutput: { columns: [], values: [] },
        expectedOutput: null,
        isCorrect: false,
        error: errorMessage,
        testStatus: 'error',
      });
      setEditorSubTab('output');
      setLogs((prev) => [...prev, { type: 'error', text: `[Test Error] ${errorMessage}` }]);
    } finally {
      // Run Code is preview-only. Do not lock the editor, timer, local attempt,
      // submission row, or points here.
      setIsRunning(false);
    }
  };

  // Final, one-time Commit2Query submission ("Submit Solution", "Submit Exam",
  // time-up, or tab-switch auto-submit). Every final submission is recorded in
  // challenge_submissions, correct or not, and permanently locks the attempt
  // until an admin resets it. "Run Code" stays preview-only.
  const handleSubmitSolution = async ({ auto = false } = {}) => {
    if (sqlSubmitInFlightRef.current || sqlSubmissionExistsRef.current) return;
    if (!auto && isSqlLocked) return;
    if (isEventClosed) {
      const closedMsg = "The 21-day event has been concluded by the administrators. Submissions are closed.";
      setResults({ studentOutput: { columns: [], values: [] }, error: closedMsg });
      setEditorSubTab('console');
      setLogs((prev) => [...prev, { type: 'error', text: `[Submission Locked] ${closedMsg}` }]);
      return;
    }
    if (!challenge) {
      console.warn("No active challenge loaded.");
      return;
    }
    const submittedCode = code || '';
    if (!auto && !submittedCode.trim()) {
      const emptyMsg = "Please enter a SQL query before submitting.";
      setResults({ studentOutput: { columns: [], values: [] }, error: emptyMsg });
      setEditorSubTab('console');
      setLogs((prev) => [...prev, { type: 'warn', text: `[Submission Warning] ${emptyMsg}` }]);
      return;
    }
    if (!auto && !window.confirm(
      'Submit your final SQL answer?\n\nYou get only ONE submission for this day. After submitting, the editor locks permanently, even if the answer is wrong. Use "Run Code" to test first.'
    )) {
      return;
    }

    const submittingUserId = profile?.id || user?.id;
    if (!submittingUserId) {
      setEditorSubTab('console');
      setLogs((prev) => [...prev, { type: 'error', text: '[Submission Exception] Authentication error: could not identify the submitting student.' }]);
      return;
    }

    sqlSubmitInFlightRef.current = true;
    setIsRunning(true);
    setIsSqlLocked(true);
    let recorded = false;

    try {
      let gradeResult = null;
      let isCorrect = false;
      if (submittedCode.trim()) {
        gradeResult = await executeChallenge({
          initSql: challenge.init_sql,
          studentQuery: submittedCode,
          solutionQuery: challenge.solution_query,
        });
        setResults(gradeResult);
        isCorrect = !gradeResult.error && Boolean(gradeResult.isCorrect);
      }

      const rpcArguments = {
        p_challenge_id: challenge.id,
        p_is_correct: isCorrect,
        p_query: submittedCode,
      };
      let { data: submissionResult, error: submissionError } = await supabase.rpc(
        'submit_challenge_solution',
        rpcArguments
      );

      // PGRST202: the RPC is not deployed in this Supabase project yet. Fall back
      // to direct table writes so students can still submit on every day.
      if (submissionError?.code === 'PGRST202') {
        console.warn('submit_challenge_solution RPC is missing; using direct table writes.');
        submissionResult = await saveChallengeSubmissionDirectly(submittingUserId, isCorrect);
        submissionError = null;
      }

      if (submissionError) {
        console.error('Supabase RPC submit_challenge_solution failed:', {
          arguments: { ...rpcArguments, p_query: `[${submittedCode.length} chars]` },
          error: submissionError,
        });
        throw new Error(submissionError.message || 'Could not record the challenge submission.');
      }

      const confirmedResult = Array.isArray(submissionResult)
        ? submissionResult[0]
        : submissionResult;
      const submission = confirmedResult?.submission;
      if (!submission || submission.challenge_id !== challenge.id) {
        console.error('Supabase RPC submit_challenge_solution returned an unexpected result:', submissionResult);
        throw new Error('The database returned an invalid challenge-submission confirmation.');
      }
      recorded = true;

      // Lock immediately from the confirmed row, then re-read it from Supabase.
      sqlSubmissionExistsRef.current = true;
      setSqlSubmission(submission);
      setShowSuccessBanner(true);

      const awardedPoints = Number(confirmedResult.points_awarded) || 0;
      const timeText = gradeResult?.executionTimeMs !== undefined ? ` (${gradeResult.executionTimeMs}ms)` : '';
      let logEntry;
      if (confirmedResult.already_submitted) {
        logEntry = { type: 'warn', text: '[Already Submitted] This challenge was already submitted. Only one submission is allowed.' };
      } else if (isCorrect && submission.is_correct !== false) {
        logEntry = {
          type: 'success',
          text: awardedPoints > 0
            ? `🎉 [ACCEPTED] All test cases passed! +${awardedPoints} XP earned.${timeText} Exam locked.`
            : `🎉 [ACCEPTED] All test cases passed. XP for this challenge was already awarded earlier.${timeText} Exam locked.`,
        };
      } else if (!submittedCode.trim()) {
        logEntry = { type: 'error', text: '[Submission Recorded] No SQL was written before the exam closed. 0 XP. Exam locked.' };
      } else if (gradeResult?.error) {
        logEntry = { type: 'error', text: `[Submission Recorded] Your query failed with an error: ${gradeResult.error}. 0 XP. Exam locked.` };
      } else if (isCorrect) {
        logEntry = { type: 'error', text: '[Submission Recorded] The time limit had passed, so no XP was awarded. Exam locked.' };
      } else {
        logEntry = { type: 'error', text: '[Submission Recorded] ❌ Output does not match the expected results. 0 XP. Exam locked.' };
      }
      setEditorSubTab(isCorrect ? 'output' : (gradeResult?.error || !submittedCode.trim() ? 'console' : 'expected'));
      setLogs((prev) => [...prev, logEntry]);

      await fetchSqlSubmissionStatus(challenge.id, challenge.sql_timer_seconds);
      await refreshProfile();
    } catch (err) {
      console.log("SQL Submission Error:", err);
      setEditorSubTab('console');
      setLogs((prev) => [
        ...prev,
        {
          type: 'error',
          text: recorded
            ? `[Submission Recorded] ${err.message || String(err)}`
            : `[Submission Not Saved] ${err.message || String(err)}${sqlTimeExpiredRef.current ? '' : ' You can try submitting again.'}`,
        },
      ]);
      // Nothing was recorded: unlock again unless the time limit has passed.
      if (!recorded && !sqlTimeExpiredRef.current) {
        setIsSqlLocked(false);
      }
    } finally {
      sqlSubmitInFlightRef.current = false;
      setIsRunning(false);
    }
  };
  submitSolutionRef.current = handleSubmitSolution;

  const handleEditorReset = () => {
    if (challenge) {
      setCode(`-- Day ${String(challenge.day_number).padStart(2, '0')}: ${challenge.title}\n-- Write your SQL query below:\n\nSELECT \n`);
    }
    setResults(null);
    setShowSuccessBanner(false);
  };

  // Anti-Cheat: Strictly block all copy, cut, paste, and drag-drop in Commit2Query
  const handleBlockClipboard = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleEditorKeyDown = (e) => {
    const isMod = e.ctrlKey || e.metaKey;
    const key = e.key?.toLowerCase();
    if (
      (isMod && (key === 'c' || key === 'v' || key === 'x')) ||
      (e.shiftKey && e.key === 'Insert') ||
      (isMod && e.key === 'Insert')
    ) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  const handleReturnToFullscreen = async () => {
    try {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
      setShowFullscreenWarning(false);
    } catch {
      // Keep warning open if fullscreen request fails
    }
  };

  const handleConfirmSubmitExam = async () => {
    examSubmittedRef.current = true;
    setShowSubmitExamModal(false);
    setShowFullscreenWarning(false);
    if (document.fullscreenElement && document.exitFullscreen) {
      await document.exitFullscreen().catch(() => {});
    }
    navigate('/student/contest', { replace: true });
  };

  // "Submit Exam" is final: record the current SQL as the one submission
  // (if not submitted yet), then leave the exam.
  const handleFinalSubmitExam = async () => {
    setShowSubmitExamModal(false);
    if (!sqlSubmissionExistsRef.current && challenge && !isEventClosed) {
      await handleSubmitSolution({ auto: true });
    }
    await handleConfirmSubmitExam();
  };

  // If kill switch is active, immediately lock challenge playground and show Thank You screen with return option
  if (isEventClosed) {
    return (
      <div className="relative min-h-screen bg-slate-950">
        <div className="absolute top-4 left-4 z-50">
          <Link
            to="/student/contest"
            className="inline-flex items-center space-x-2 px-4 py-2 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-bold shadow-lg transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Contest</span>
          </Link>
        </div>
        <ThankYouScreen />
      </div>
    );
  }

  // Loading State
  if (loading) {
    return (
      <div className="min-h-screen bg-[#f7f6fd] flex flex-col items-center justify-center space-y-4 text-slate-600">
        <div className="relative flex items-center justify-center">
          <div className="w-16 h-16 rounded-full border-4 border-indigo-500/20 border-t-cyan-400 animate-spin" />
          <Loader2 className="w-6 h-6 text-purple-600 absolute animate-pulse" />
        </div>
        <p className="text-sm font-semibold text-slate-500 animate-pulse">
          Loading Day {dayNumber} Learning Loop...
        </p>
      </div>
    );
  }

  // Not Found / Error State
  if (error || !challenge) {
    return (
      <div className="min-h-screen bg-[#f7f6fd] flex items-center justify-center p-6">
        <div className="bg-white/90 border border-purple-100 rounded-3xl p-8 max-w-md w-full text-center space-y-5 shadow-2xl">
          <div className="w-14 h-14 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-rose-400">
            <AlertCircle className="w-7 h-7" />
          </div>
          <div>
            <h2 className="text-xl font-black text-indigo-950">Challenge Not Found</h2>
            <p className="text-xs text-slate-500 mt-2 leading-relaxed">
              {error || `Day ${dayNumber} challenge has not been published yet by the chapter administrators.`}
            </p>
          </div>
          <Link
            to="/student/contest"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-indigo-950 text-xs font-bold shadow-md transition"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Return to Contest Hub</span>
          </Link>
        </div>
      </div>
    );
  }

  const embedVideoUrl = getYouTubeEmbedUrl(challenge.video_url);

  return (
    <div 
      onCopy={() => { internalClipboard.current = window.getSelection()?.toString() || ''; }}
      className="min-h-screen bg-[#f7f6fd] text-indigo-950 flex flex-col"
    >
      
      {/* Top Header Bar & Learning Loop Tab Switcher */}
      <div className="border-b border-purple-100 bg-white/90 backdrop-blur-md px-4 sm:px-6 py-3 flex flex-col md:flex-row md:items-center justify-between gap-4 z-20">
        
        {/* Left: Day info & Title */}
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 min-w-0">
            <span className="text-xs font-black px-2.5 py-1 rounded-md bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 shrink-0">
              DAY {String(challenge.day_number).padStart(2, '0')}
            </span>
            <h1 className="text-sm sm:text-base font-bold text-indigo-950 truncate max-w-[200px] sm:max-w-md">
              {challenge.title}
            </h1>
          </div>
        </div>

        {/* Center: Learning Loop 3-Step Tabs */}
        <div className="flex items-center p-1 rounded-2xl bg-[#f7f6fd] border border-purple-100 self-center md:self-auto shadow-inner">
          <button
            onClick={() => setLearningTab('lesson')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              learningTab === 'lesson'
                ? 'bg-gradient-to-r from-rose-600 to-indigo-600 text-indigo-950 shadow-md shadow-rose-600/30'
                : 'text-slate-500 hover:text-indigo-950 hover:bg-white/90'
            }`}
          >
            <Tv className="w-4 h-4" />
            <span>📺 Lesson</span>
          </button>

          <button
            onClick={() => setLearningTab('quiz')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all relative ${
              learningTab === 'quiz'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-indigo-950 shadow-md shadow-emerald-600/30'
                : 'text-slate-500 hover:text-indigo-950 hover:bg-white/90'
            }`}
          >
            <FileQuestion className="w-4 h-4" />
            <span>📝 Knowledge Check</span>
            {quizQuestions.length > 0 && (
              <span className="ml-1 px-1.5 py-0.2 rounded-full bg-purple-50/80 text-[10px] font-black">
                {quizQuestions.length}
              </span>
            )}
          </button>

          <button
            onClick={() => setLearningTab('workspace')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
              learningTab === 'workspace'
                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-indigo-950 shadow-md shadow-indigo-600/30'
                : 'text-slate-500 hover:text-indigo-950 hover:bg-white/90'
            }`}
          >
            <Code2 className="w-4 h-4" />
            <span>💻 Commit2Query</span>
          </button>
        </div>

        {/* Right: Points & Difficulty */}
        <div className="hidden lg:flex items-center space-x-3">
          <div className="flex items-center space-x-1.5 px-3 py-1 rounded-full bg-purple-100/70 border border-purple-200 text-purple-700 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>+{challenge.points} XP</span>
          </div>

          <span
            className={`text-xs font-bold px-2.5 py-1 rounded-md ${
              challenge.difficulty === 'Easy'
                ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20'
                : challenge.difficulty === 'Medium'
                ? 'bg-amber-500/10 text-amber-400 border border-amber-500/20'
                : 'bg-rose-500/10 text-rose-400 border border-rose-500/20'
            }`}
          >
            {challenge.difficulty || 'Easy'}
          </span>
        </div>
      </div>

      {/* TAB 1: 📺 LESSON (YouTube Video Embed & Key Concept Overview) */}
      <div className={`flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto ${learningTab === 'lesson' ? 'block' : 'hidden'}`}>
        <div className="max-w-5xl mx-auto space-y-6">
          <div className="bg-white/90 border border-purple-100 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-purple-100 pb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-rose-400 flex items-center space-x-1.5">
                  <Video className="w-4 h-4" />
                  <span>Day {challenge.day_number} Video Lecture</span>
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-indigo-950 mt-1">
                  {challenge.title}
                </h2>
              </div>

              <button
                onClick={() => setLearningTab('quiz')}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-indigo-950 text-xs font-bold flex items-center space-x-2 shadow-lg shadow-emerald-600/30 transition self-start sm:self-auto"
              >
                <span>Take Knowledge Check</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Video Player Frame */}
            {embedVideoUrl ? (
              <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-[#f7f6fd] border border-purple-100 shadow-2xl">
                <iframe
                  src={embedVideoUrl}
                  title={`Day ${challenge.day_number} Video Lesson`}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              </div>
            ) : (
              <div className="p-12 text-center bg-[#f7f6fd] border border-dashed border-purple-100 rounded-2xl space-y-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center mx-auto border border-rose-500/20">
                  <Video className="w-6 h-6" />
                </div>
                <h3 className="text-base font-bold text-indigo-950">No Video Lecture Attached</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  A video lecture has not been assigned for this challenge yet. You can review the challenge requirements and proceed to the Knowledge Check or SQL Workspace!
                </p>
                <div className="pt-2 flex justify-center space-x-3">
                  <button
                    onClick={() => setLearningTab('quiz')}
                    className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-indigo-950 text-xs font-bold transition"
                  >
                    Go to Knowledge Check
                  </button>
                  <button
                    onClick={() => setLearningTab('workspace')}
                    className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-indigo-950 text-xs font-bold transition"
                  >
                    Open SQL Workspace
                  </button>
                </div>
              </div>
            )}

            {/* Problem Overview Description */}
            <div className="bg-[#f7f6fd] border border-purple-100 rounded-2xl p-5 space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center space-x-2">
                <BookOpen className="w-4 h-4 text-purple-600" />
                <span>Lecture Synopsis & SQL Target</span>
              </h3>
              <p className="text-xs sm:text-sm text-indigo-950 leading-relaxed whitespace-pre-line">
                {challenge.description}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* TAB 2: 📝 KNOWLEDGE CHECK (Interactive 10s Rapid-Fire MCQ Evaluation) */}
      <div className={`flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto ${learningTab === 'quiz' ? 'block' : 'hidden'}`}>
        <div className="max-w-4xl mx-auto space-y-6">
          <div className="bg-white/90 border border-purple-100 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            
            {/* Header / Score Banner */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-purple-100 pb-5">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center space-x-1.5">
                  <FileQuestion className="w-4 h-4" />
                  <span>Day {challenge.day_number} Knowledge Check</span>
                </span>
                <h2 className="text-xl sm:text-2xl font-black text-indigo-950 mt-1">
                  Validate Your SQL Mastery
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Test your understanding under time pressure (10s per question) before writing SQL.
                </p>
              </div>

              {quizSubmitted && quizScore && (
                <div className="flex items-center space-x-3 px-4 py-2 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 text-xs font-bold shrink-0">
                  <Award className="w-5 h-5 text-emerald-400" />
                  <span>Score: {quizScore.correct} / {quizScore.total} ({quizScore.percentage}%) • +{quizScore.pointsEarned} XP</span>
                </div>
              )}
            </div>

            {/* Quiz Save Error Alert Banner */}
            {quizSaveError && (
              <div className="p-4 rounded-2xl bg-rose-50 border border-rose-500/50 text-rose-700 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg animate-in slide-in-from-top duration-300">
                <div className="flex items-center space-x-2.5">
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                  <span>{quizSaveError}</span>
                </div>
                <div className="flex items-center space-x-2 shrink-0">
                  {!quizSubmitted && Object.keys(quizAnswers).length > 0 && (
                    <button
                      type="button"
                      disabled={isSavingQuiz}
                      onClick={() => finalizeQuiz(quizAnswers)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-indigo-950 text-xs font-bold transition flex items-center space-x-1"
                    >
                      {isSavingQuiz ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                      <span>Retry Saving Quiz</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setQuizSaveError(null)}
                    className="px-3 py-1 rounded-lg bg-rose-900/80 hover:bg-rose-800 text-indigo-950 text-xs font-bold transition"
                  >
                    Dismiss
                  </button>
                </div>
              </div>
            )}

            {quizLoading ? (
              <div className="py-20 flex flex-col items-center justify-center space-y-3">
                <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
                <p className="text-xs text-slate-500">Loading knowledge check questions & attempt records...</p>
              </div>
            ) : quizQuestions.length === 0 ? (
              <div className="p-12 text-center bg-[#f7f6fd] border border-dashed border-purple-100 rounded-2xl space-y-3">
                <FileQuestion className="w-10 h-10 text-slate-600 mx-auto" />
                <h3 className="text-base font-bold text-indigo-950">No Quiz Questions Configured Yet</h3>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  There are currently no quiz questions assigned to Day {challenge.day_number}. You can proceed directly to the SQL query workspace!
                </p>
                <button
                  onClick={() => setLearningTab('workspace')}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-indigo-950 text-xs font-bold shadow-md transition inline-flex items-center space-x-2"
                >
                  <span>Launch Commit2Query Workspace</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            ) : quizSubmitted || quizAttempt ? (
              /* VIEW 1: LOCKED ATTEMPT REVIEW */
              <div className="space-y-6">
                <div className="p-4 rounded-2xl bg-[#f7f6fd] border border-emerald-500/30 flex items-center justify-between">
                  <div className="flex items-center space-x-3">
                    <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40 shrink-0">
                      <CheckCircle2 className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-xs sm:text-sm font-bold text-indigo-950">
                        You have already taken this test and you got{' '}
                        <span className="text-emerald-600">{quizScore?.correct ?? 0}</span>{' '}
                        {(quizScore?.correct ?? 0) === 1 ? 'mark' : 'marks'}.
                      </h4>
                      <p className="text-[11px] text-slate-500">
                        Score: <strong className="text-emerald-600">{quizScore?.correct ?? 0} / {quizScore?.total ?? quizQuestions.length}</strong> ({quizScore?.percentage ?? 0}%) • Points Earned: <strong className="text-purple-600">+{quizScore?.pointsEarned ?? 0} XP</strong>
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setLearningTab('workspace')}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-indigo-950 text-xs font-bold shadow-md transition flex items-center space-x-1.5 shrink-0"
                  >
                    <span>Proceed to Commit2Query</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Review Questions List */}
                <div className="space-y-4">
                  {quizQuestions.map((q, qIdx) => {
                    let parsedOpts = q.options;
                    if (typeof parsedOpts === 'string') {
                      try { parsedOpts = JSON.parse(parsedOpts); } catch (e) { parsedOpts = []; }
                    }

                    const selectedIdx = quizAnswers[q.id];
                    const correctIdx = q.correct_answer !== undefined 
                      ? Number(q.correct_answer) 
                      : (q.correct_option_index !== undefined ? Number(q.correct_option_index) : 0);

                    const isCorrect = selectedIdx === correctIdx;
                    const isTimedOut = selectedIdx === -1 || selectedIdx === undefined;

                    return (
                      <div
                        key={q.id}
                        className={`p-5 rounded-2xl border transition shadow-lg space-y-3 ${
                          isCorrect
                            ? 'bg-emerald-50 border-emerald-500/40'
                            : 'bg-rose-50 border-rose-500/40'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center space-x-2">
                            <span className="w-6 h-6 rounded-full bg-purple-50/80 text-slate-600 text-xs font-bold flex items-center justify-center shrink-0">
                              {qIdx + 1}
                            </span>
                            <h3 className="text-sm font-bold text-indigo-950 leading-snug">
                              {q.question}
                            </h3>
                          </div>

                          <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-500/20 text-emerald-600 border border-emerald-500/30'
                              : 'bg-rose-500/20 text-rose-600 border border-rose-500/30'
                          }`}>
                            {isCorrect ? 'Correct (+20 XP)' : isTimedOut ? 'Timed Out (0 XP)' : 'Incorrect (0 XP)'}
                          </span>
                        </div>

                        {/* Options */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {Array.isArray(parsedOpts) && parsedOpts.map((opt, optIdx) => {
                            const isAnswerKey = correctIdx === optIdx;
                            const isSelected = selectedIdx === optIdx;

                            let optStyle = 'bg-[#f7f6fd] border-slate-900 text-slate-500 opacity-60';
                            if (isAnswerKey) {
                              optStyle = 'bg-emerald-50 border-emerald-500/60 text-emerald-700 font-bold ring-1 ring-emerald-500/40';
                            } else if (isSelected && !isAnswerKey) {
                              optStyle = 'bg-rose-50 border-rose-500/60 text-rose-700 font-bold';
                            }

                            return (
                              <div
                                key={optIdx}
                                className={`p-2.5 rounded-xl text-xs flex items-center space-x-2 border ${optStyle}`}
                              >
                                <span className="w-5 h-5 rounded text-[10px] font-bold flex items-center justify-center bg-purple-50/80 text-slate-500 shrink-0">
                                  {String.fromCharCode(65 + optIdx)}
                                </span>
                                <span className="flex-1 truncate">{opt}</span>
                              </div>
                            );
                          })}
                        </div>

                        {q.explanation && (
                          <div className="p-3 rounded-xl bg-white/90 border border-purple-100 text-xs text-slate-600 space-y-1">
                            <span className="font-bold text-purple-700 uppercase text-[10px] tracking-wider block">
                              💡 Explanation:
                            </span>
                            <p>{q.explanation}</p>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : !isQuizActive ? (
              /* VIEW 2: QUIZ START / RULES LOBBY */
              <div className="p-8 text-center bg-[#f7f6fd] border border-purple-100 rounded-3xl space-y-6 shadow-2xl">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-emerald-600 to-indigo-600 flex items-center justify-center mx-auto text-indigo-950 shadow-xl shadow-emerald-500/20">
                  <FileQuestion className="w-8 h-8" />
                </div>

                <div className="space-y-2 max-w-md mx-auto">
                  <h3 className="text-xl font-extrabold text-indigo-950">
                    Ready for the Rapid-Fire Challenge?
                  </h3>
                  <p className="text-xs text-slate-500 leading-relaxed">
                    Test your understanding of the concepts covered in Day {challenge.day_number}.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 max-w-xl mx-auto text-left">
                  <div className="p-3.5 rounded-2xl bg-white/90 border border-purple-100 space-y-1">
                    <div className="flex items-center space-x-2 text-xs font-bold text-amber-400">
                      <span>⏱️ {challenge?.quiz_timer_seconds || 10}s Per Question</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Automatic advance when timer hits zero.</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/90 border border-purple-100 space-y-1">
                    <div className="flex items-center space-x-2 text-xs font-bold text-purple-600">
                      <span>⚡ 1-Time Attempt</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Score permanently counts towards leaderboard.</p>
                  </div>

                  <div className="p-3.5 rounded-2xl bg-white/90 border border-purple-100 space-y-1">
                    <div className="flex items-center space-x-2 text-xs font-bold text-emerald-400">
                      <span>🏆 +20 XP / Answer</span>
                    </div>
                    <p className="text-[11px] text-slate-500">Up to +{quizQuestions.length * 20} bonus chapter XP.</p>
                  </div>
                </div>

                <div className="pt-2">
                  <button
                    type="button"
                    onClick={handleStartQuiz}
                    className="px-8 py-3.5 rounded-2xl bg-gradient-to-r from-emerald-600 via-teal-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-indigo-950 font-extrabold text-sm shadow-xl shadow-emerald-600/30 transition transform hover:scale-105 active:scale-95 inline-flex items-center space-x-2.5"
                  >
                    <span>Start Knowledge Check ({quizQuestions.length} Questions)</span>
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              /* VIEW 3: ACTIVE QUESTION STEPPER WITH COUNTDOWN TIMER */
              <div className="space-y-6">
                
                {/* Stepper Top Bar with Timer */}
                <div className="flex items-center justify-between p-4 rounded-2xl bg-[#f7f6fd] border border-purple-100 shadow-inner">
                  <div className="flex items-center space-x-3">
                    <span className="px-3 py-1 rounded-xl bg-indigo-500/20 text-indigo-300 font-mono text-xs font-black">
                      Question {currentQuestionIdx + 1} of {quizQuestions.length}
                    </span>
                    <div className="w-32 sm:w-48 h-2 rounded-full bg-purple-50/80 overflow-hidden">
                      <div 
                        className="h-full bg-gradient-to-r from-indigo-500 to-cyan-400 transition-all duration-300"
                        style={{ width: `${((currentQuestionIdx + 1) / quizQuestions.length) * 100}%` }}
                      />
                    </div>
                  </div>

                  {/* Countdown Timer Display */}
                  <div className={`flex items-center space-x-2 px-3.5 py-1.5 rounded-xl font-mono text-xs font-black border transition-all ${
                    timeLeft <= 3 
                      ? 'bg-rose-500/20 border-rose-500/60 text-rose-600 animate-pulse shadow-lg shadow-rose-500/20'
                      : timeLeft <= 6
                      ? 'bg-amber-500/20 border-amber-500/50 text-amber-300'
                      : 'bg-cyan-500/20 border-cyan-500/40 text-purple-700'
                  }`}>
                    <span>⏱️ {timeLeft}s remaining</span>
                  </div>
                </div>

                {/* Active Question Card */}
                {quizQuestions[currentQuestionIdx] && (() => {
                  const q = quizQuestions[currentQuestionIdx];
                  let parsedOpts = q.options;
                  if (typeof parsedOpts === 'string') {
                    try { parsedOpts = JSON.parse(parsedOpts); } catch (e) { parsedOpts = []; }
                  }

                  return (
                    <div className="p-6 sm:p-8 rounded-3xl bg-[#f7f6fd] border border-purple-100 shadow-2xl space-y-6 animate-in fade-in zoom-in-95 duration-200">
                      <div className="flex items-start space-x-3">
                        <span className="w-8 h-8 rounded-xl bg-gradient-to-tr from-purple-600 to-indigo-600 text-indigo-950 text-xs font-black flex items-center justify-center shrink-0 shadow-md">
                          Q{currentQuestionIdx + 1}
                        </span>
                        <h3 className="text-base sm:text-lg font-bold text-indigo-950 leading-relaxed">
                          {q.question}
                        </h3>
                      </div>

                      {/* 4 Option Buttons (Instant Click Selection) */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                        {Array.isArray(parsedOpts) && parsedOpts.map((opt, optIdx) => (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() => handleOptionSelect(optIdx)}
                            className="p-4 rounded-2xl text-xs sm:text-sm font-semibold text-left flex items-center space-x-3 bg-white/90 border border-purple-100 hover:border-cyan-400 hover:bg-purple-50/80 text-indigo-950 hover:text-indigo-950 transition shadow-md group active:scale-95"
                          >
                            <span className="w-7 h-7 rounded-xl text-xs font-black flex items-center justify-center bg-purple-50/80 text-slate-500 group-hover:bg-cyan-500 group-hover:text-slate-950 transition shrink-0">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span className="flex-1 leading-snug">{opt}</span>
                          </button>
                        ))}
                      </div>

                      <div className="pt-2 text-center text-[11px] text-slate-500 font-medium">
                        💡 Selecting an answer or reaching 0s immediately advances to the next question.
                      </div>
                    </div>
                  );
                })()}

              </div>
            )}

          </div>
        </div>
      </div>

      {/* TAB 3: 💻 COMMIT2QUERY (Preserved Interactive WebAssembly SQL Workspace) */}
      <div className={`flex-1 flex flex-col ${learningTab === 'workspace' ? 'flex' : 'hidden'}`}>
        
        {/* Accepted Reward Banner */}
        {showSuccessBanner && sqlSubmission && (
          sqlSubmission.is_correct === false ? (
            <div className="bg-gradient-to-r from-rose-950 via-slate-900 to-slate-900 border-b border-rose-500/40 px-6 py-3 flex items-center justify-between animate-in slide-in-from-top duration-300">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/40">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-sm font-black text-rose-400">
                    Already Submitted: Exam Completed
                  </span>
                  <p className="text-xs text-rose-300/80">
                    Your one submission for Day {challenge.day_number} did not match the expected output (0 XP). The editor is locked.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirmSubmitExam}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-rose-500 hover:bg-rose-400 text-slate-950 shadow-md transition flex items-center space-x-1"
              >
                <span>Exit to Contest</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="bg-gradient-to-r from-emerald-950 via-teal-900 to-slate-900 border-b border-emerald-500/40 px-6 py-3 flex items-center justify-between animate-in slide-in-from-top duration-300">
              <div className="flex items-center space-x-3">
                <div className="w-8 h-8 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center border border-emerald-500/40">
                  <CheckCircle2 className="w-5 h-5" />
                </div>
                <div>
                  <span className="text-sm font-black text-emerald-600">
                    Already Submitted: Challenge Solved!
                  </span>
                  <p className="text-xs text-emerald-400/80">
                    You earned +{sqlSubmission.points_awarded || challenge.points} XP for Day {challenge.day_number}. The editor is locked.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleConfirmSubmitExam}
                className="px-3.5 py-1.5 rounded-lg text-xs font-bold bg-emerald-500 hover:bg-emerald-400 text-slate-950 shadow-md transition flex items-center space-x-1"
              >
                <span>Exit to Contest</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )
        )}

        {/* Engine Error Alert Banner */}
        {engineError && (
          <div className="bg-rose-50 border-b border-rose-500/60 px-6 py-3 flex items-center justify-between text-rose-700 text-xs shadow-lg animate-in slide-in-from-top duration-300">
            <div className="flex items-center space-x-3">
              <div className="w-7 h-7 rounded-lg bg-rose-500/20 text-rose-400 flex items-center justify-center border border-rose-500/40 shrink-0">
                <AlertCircle className="w-4 h-4" />
              </div>
              <div>
                <span className="font-bold text-rose-600 block">
                  WebAssembly Engine Error Detected
                </span>
                <span className="text-[11px] text-rose-600/80 font-mono">
                  {engineError}
                </span>
              </div>
            </div>
            <button
              onClick={() => setEditorSubTab('console')}
              className="px-3 py-1.5 rounded-lg bg-rose-900/60 hover:bg-rose-900 text-rose-700 border border-rose-500/40 text-xs font-bold transition shrink-0 ml-4"
            >
              View Console Logs
            </button>
          </div>
        )}

        {/* Main Split-Screen Workspace (Left 40% / Right 60%) */}
        <div className="flex-1 flex flex-col lg:flex-row overflow-hidden">
          
          {/* LEFT PANE: Problem Context & Schema (40%) */}
          <div className="w-full lg:w-[40%] border-b lg:border-b-0 lg:border-r border-purple-100 bg-white/90 p-5 sm:p-6 overflow-y-auto space-y-6">
            
            {/* Problem Statement */}
            <div className="space-y-3">
              <div className="flex items-center space-x-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                <Database className="w-4 h-4 text-purple-600" />
                <span>Problem Description</span>
              </div>
              <div className="bg-[#f7f6fd] border border-purple-100 rounded-2xl p-4 sm:p-5 text-sm text-indigo-950 leading-relaxed whitespace-pre-line shadow-inner">
                {challenge.description}
              </div>
            </div>

            {/* External LeetCode Practice Link */}
            {challenge.leetcode_url && (
              <div className="pt-1">
                <a
                  href={challenge.leetcode_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-2xl bg-gradient-to-r from-amber-500/15 via-amber-500/10 to-orange-500/15 hover:from-amber-500/25 hover:to-orange-500/25 border border-amber-500/30 hover:border-amber-400 text-amber-300 text-xs font-extrabold flex items-center justify-between shadow-lg shadow-amber-500/5 group transition duration-200"
                >
                  <div className="flex items-center space-x-2.5">
                    <span className="p-1.5 rounded-lg bg-amber-500/20 text-amber-400 group-hover:scale-110 transition-transform">
                      <ExternalLink className="w-4 h-4" />
                    </span>
                    <span>🔗 Solve on LeetCode</span>
                  </div>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-200 uppercase tracking-widest border border-amber-400/30">
                    External Practice ↗
                  </span>
                </a>
              </div>
            )}

            {/* Database Schema & Seed Data Table (Dynamically Inspected from init_sql) */}
            {schemaData && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
                    <TableIcon className="w-4 h-4 text-indigo-400" />
                    <span>Table: `{schemaData.tableName}`</span>
                  </span>
                  <span className="text-[11px] text-slate-500 font-mono">WASM SQLite</span>
                </div>

                <div className="bg-[#f7f6fd] border border-purple-100 rounded-xl overflow-hidden shadow-lg">
                  <div className="overflow-x-auto max-h-56">
                    <table className="w-full text-left text-xs font-mono">
                      <thead className="bg-white/90 text-purple-600 border-b border-purple-100 sticky top-0">
                        <tr>
                          {schemaData.columns.map((col, idx) => (
                            <th key={idx} className="py-2.5 px-3 font-semibold whitespace-nowrap">
                              {col}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-600">
                        {schemaData.sampleRows.map((row, rIdx) => (
                          <tr key={rIdx} className="hover:bg-white/90 transition">
                            {row.map((cell, cIdx) => (
                              <td key={cIdx} className="py-2 px-3 whitespace-nowrap">
                                {cell === null ? <span className="text-slate-500 italic">NULL</span> : String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* Schema Hint context */}
            {challenge.schema_hint && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-slate-500 uppercase tracking-wider flex items-center space-x-1.5">
                  <HelpCircle className="w-4 h-4 text-amber-400" />
                  <span>Schema Context</span>
                </span>
                <div className="p-3 rounded-xl bg-[#f7f6fd] border border-purple-100 text-xs font-mono text-purple-700">
                  {challenge.schema_hint}
                </div>
              </div>
            )}
          </div>

          {/* RIGHT PANE: Code Editor & Terminal (60%) */}
          <div className="w-full lg:w-[60%] flex flex-col bg-[#f7f6fd] justify-between">
            
            {/* Top Editor Toolbar & Action Buttons */}
            <div className="bg-white/90 border-b border-purple-100 px-4 py-2.5 flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center space-x-3">
                <div className="flex items-center space-x-1.5">
                  <span className="w-3 h-3 rounded-full bg-rose-500/80" />
                  <span className="w-3 h-3 rounded-full bg-amber-500/80" />
                  <span className="w-3 h-3 rounded-full bg-emerald-500/80" />
                  <span className="ml-2 text-xs font-mono text-slate-500 font-semibold">
                    query.sql
                  </span>
                </div>

                {/* Prominent SQL Workspace Countdown Timer */}
                <div 
                  title={sqlSubmission ? 'Already submitted: SQL Editor is locked' : isSqlLocked ? 'Time expired: SQL Editor is locked' : 'SQL Workspace Challenge Timer'}
                  className={`px-2.5 py-1 rounded-lg text-xs font-mono font-bold flex items-center space-x-1.5 border transition-all ${
                    isSqlLocked
                      ? 'bg-rose-50 text-rose-600 border-rose-500/60 shadow-lg shadow-rose-950/40'
                      : sqlTimeLeft <= 60
                      ? 'bg-rose-500/20 text-rose-400 border-rose-500/50 animate-pulse'
                      : sqlTimeLeft <= 120
                      ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                      : 'bg-purple-50/80 text-purple-700 border-purple-200'
                  }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{sqlSubmission ? '🔒 Submitted (Locked)' : isSqlLocked ? '🔒 Time Up (Locked)' : `⏱️ ${formatSqlTime(sqlTimeLeft)}`}</span>
                </div>
              </div>

              <div className="flex items-center space-x-2">
                <button
                  onClick={handleEditorReset}
                  disabled={isSqlLocked}
                  title="Reset to Starter Code"
                  className="p-2 rounded-lg bg-purple-50/80 hover:bg-slate-700 text-slate-500 hover:text-indigo-950 transition disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>

                <button
                  onClick={handleRunCode}
                  disabled={isRunning || !engineReady || Boolean(engineError) || isSqlLocked}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold shadow flex items-center space-x-1.5 transition ${
                    isSqlLocked
                      ? 'bg-purple-50/80 text-slate-500 border border-purple-100 cursor-not-allowed opacity-50'
                      : engineError
                      ? 'bg-rose-50 text-rose-600 border border-rose-500/50 cursor-not-allowed opacity-90'
                      : 'bg-purple-50/80 hover:bg-slate-700 text-indigo-950 hover:text-indigo-950 border border-purple-200 disabled:opacity-50'
                  }`}
                >
                  {isRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-600" />
                  ) : engineError ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  ) : !engineReady ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-500" />
                  ) : (
                    <Play className="w-3.5 h-3.5 text-purple-600 fill-cyan-400" />
                  )}
                  <span>
                    {sqlSubmission
                      ? 'Locked (Submitted)'
                      : isSqlLocked
                      ? 'Locked (Time Expired)'
                      : engineError
                      ? 'Engine Error (Check Console)'
                      : !engineReady
                      ? 'Loading Engine...'
                      : isRunning
                      ? 'Running...'
                      : 'Run Code'}
                  </span>
                </button>

                <button
                  onClick={() => handleSubmitSolution()}
                  disabled={isRunning || !engineReady || Boolean(engineError) || isSqlLocked || isEventClosed}
                  className={`px-4 py-1.5 rounded-lg text-xs font-bold shadow-lg flex items-center space-x-1.5 transition ${
                    isEventClosed
                      ? 'bg-rose-50 text-rose-600 border border-rose-500/60 cursor-not-allowed opacity-90'
                      : isSqlLocked
                      ? 'bg-purple-50/80 text-slate-500 border border-purple-100 cursor-not-allowed opacity-50'
                      : engineError
                      ? 'bg-rose-50 text-rose-600 border border-rose-500/50 cursor-not-allowed opacity-90'
                      : 'bg-gradient-to-r from-emerald-600 via-emerald-500 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 text-indigo-950 shadow-emerald-600/30 disabled:opacity-50'
                  }`}
                  title={isEventClosed ? 'Submissions are disabled: 21-Day program is closed' : 'Submit Solution'}
                >
                  {isRunning ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-950" />
                  ) : isEventClosed ? (
                    <ShieldAlert className="w-3.5 h-3.5 text-rose-400" />
                  ) : engineError ? (
                    <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  ) : !engineReady ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-indigo-950" />
                  ) : (
                    <Send className="w-3.5 h-3.5 text-indigo-950" />
                  )}
                  <span>
                    {isEventClosed
                      ? 'Closed by Admin'
                      : sqlSubmission
                      ? 'Already Submitted'
                      : isRunning
                      ? 'Submitting...'
                      : isSqlLocked
                      ? 'Locked'
                      : engineError
                      ? 'Engine Error (Check Console)'
                      : !engineReady
                      ? 'Loading Engine...'
                      : isRunning
                      ? 'Evaluating...'
                      : 'Submit Solution'}
                  </span>
                </button>

                {sqlSubmission ? (
                  <button
                    type="button"
                    onClick={handleConfirmSubmitExam}
                    title="Exam already submitted. Return to the contest page."
                    className="px-4 py-1.5 rounded-lg text-xs font-bold shadow-lg flex items-center space-x-1.5 transition bg-slate-200 hover:bg-slate-300 text-slate-700"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Exam Completed: Exit</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowSubmitExamModal(true)}
                    disabled={isRunning}
                    className="px-4 py-1.5 rounded-lg text-xs font-bold shadow-lg flex items-center space-x-1.5 transition bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Submit Exam</span>
                  </button>
                )}
              </div>
            </div>

            {/* Interactive CodeMirror Editor with Strict Copy/Paste Disabled & Lock */}
            <div 
              onPasteCapture={handleBlockClipboard}
              onCopyCapture={handleBlockClipboard}
              onCutCapture={handleBlockClipboard}
              onDropCapture={handleBlockClipboard}
              onContextMenu={handleBlockClipboard}
              onKeyDownCapture={handleEditorKeyDown}
              className="flex-1 min-h-[260px] bg-[#282c34] overflow-y-auto relative"
            >
              {isSqlLocked && (
                <div className="absolute top-3 right-3 z-10 px-3 py-1 rounded-lg bg-rose-50 border border-rose-500/60 text-rose-600 text-xs font-bold flex items-center space-x-1.5 shadow-lg backdrop-blur-md">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-400" />
                  <span>{sqlSubmission ? 'Editor Locked (Already Submitted)' : 'Editor Locked (Time Expired)'}</span>
                </div>
              )}
              <CodeMirror
                value={code}
                height="100%"
                theme={oneDark}
                extensions={[sql()]}
                onChange={(value) => setCode(value)}
                readOnly={isSqlLocked}
                editable={!isSqlLocked}
                className="text-sm font-mono"
              />
            </div>

            {/* Bottom Tabbed Terminal Results Area */}
            <div className="h-64 border-t border-purple-100 bg-white/90 flex flex-col">
              
              {/* Sub-tab Navigation Headers */}
              <div className="flex items-center justify-between border-b border-purple-100 px-4 bg-[#f7f6fd]">
                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => setEditorSubTab('output')}
                    className={`px-3 py-2 text-xs font-bold border-b-2 transition flex items-center space-x-1.5 ${
                      editorSubTab === 'output'
                        ? 'border-cyan-400 text-purple-600'
                        : 'border-transparent text-slate-500 hover:text-indigo-950'
                    }`}
                  >
                    <TableIcon className="w-3.5 h-3.5" />
                    <span>Query Output</span>
                  </button>

                  <button
                    onClick={() => setEditorSubTab('expected')}
                    className={`px-3 py-2 text-xs font-bold border-b-2 transition flex items-center space-x-1.5 ${
                      editorSubTab === 'expected'
                        ? 'border-amber-400 text-amber-400'
                        : 'border-transparent text-slate-500 hover:text-indigo-950'
                    }`}
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Expected Output</span>
                  </button>

                  <button
                    onClick={() => setEditorSubTab('console')}
                    className={`px-3 py-2 text-xs font-bold border-b-2 transition flex items-center space-x-1.5 ${
                      editorSubTab === 'console'
                        ? 'border-indigo-400 text-indigo-300'
                        : 'border-transparent text-slate-500 hover:text-indigo-950'
                    }`}
                  >
                    <TerminalIcon className="w-3.5 h-3.5" />
                    <span>Console Logs ({logs.length})</span>
                  </button>
                </div>

                {results?.executionTimeMs !== undefined && (
                  <span className="text-[11px] font-mono text-slate-500">
                    Execution: {results.executionTimeMs}ms
                  </span>
                )}
              </div>

              {/* Sub-tab Content Panes */}
              <div className="flex-1 p-3 overflow-auto font-mono text-xs">
                {/* OUTPUT SUB-TAB */}
                {editorSubTab === 'output' && (
                  <div>
                    {results?.testStatus === 'passed' && (
                      <div className="mb-3 p-3 rounded-xl bg-emerald-50 border border-emerald-500/40 text-emerald-700 font-bold flex items-center space-x-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>Test case passed! You can submit the code.</span>
                      </div>
                    )}
                    {results?.testStatus === 'failed' && (
                      <div className="mb-3 p-3 rounded-xl bg-amber-50 border border-amber-500/40 text-amber-700 font-bold flex items-center space-x-2">
                        <AlertCircle className="w-4 h-4 shrink-0" />
                        <span>Test case failed. Output mismatch. Edit your query and try again.</span>
                      </div>
                    )}
                    {results?.error ? (
                      <div className="p-3 rounded-xl bg-rose-50 border border-rose-500/40 text-rose-600 space-y-1">
                        <div className="font-bold flex items-center space-x-1.5">
                          <XCircle className="w-4 h-4 text-rose-400 shrink-0" />
                          <span>SQL Query Execution Error</span>
                        </div>
                        <p className="text-[11px] leading-relaxed">{results.error}</p>
                      </div>
                    ) : results?.studentOutput?.values?.length > 0 ? (
                      <table className="w-full text-left border border-purple-100">
                        <thead className="bg-[#f7f6fd] text-purple-600 border-b border-purple-100 sticky top-0">
                          <tr>
                            {results.studentOutput.columns.map((col, idx) => (
                              <th key={idx} className="py-2 px-3 whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 text-slate-600">
                          {results.studentOutput.values.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-purple-50/80">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="py-1.5 px-3 whitespace-nowrap">
                                  {cell === null ? <span className="text-slate-500 italic">NULL</span> : String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : results?.studentOutput?.values ? (
                      <p className="text-slate-500 italic p-3">Query returned 0 rows.</p>
                    ) : (
                      <p className="text-slate-500 italic p-3">
                        Click "Run Code" or "Submit Solution" to inspect query results.
                      </p>
                    )}
                  </div>
                )}

                {/* EXPECTED OUTPUT SUB-TAB */}
                {editorSubTab === 'expected' && (
                  <div>
                    {results?.expectedOutput?.values?.length > 0 ? (
                      <table className="w-full text-left border border-purple-100">
                        <thead className="bg-[#f7f6fd] text-amber-400 border-b border-purple-100 sticky top-0">
                          <tr>
                            {results.expectedOutput.columns.map((col, idx) => (
                              <th key={idx} className="py-2 px-3 whitespace-nowrap">
                                {col}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/60 text-slate-600">
                          {results.expectedOutput.values.map((row, rIdx) => (
                            <tr key={rIdx} className="hover:bg-purple-50/80">
                              {row.map((cell, cIdx) => (
                                <td key={cIdx} className="py-1.5 px-3 whitespace-nowrap">
                                  {cell === null ? <span className="text-slate-500 italic">NULL</span> : String(cell)}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <p className="text-slate-500 italic p-3">
                        Click "Run Code" to compare your query output against the expected result.
                      </p>
                    )}
                  </div>
                )}

                {/* CONSOLE LOGS SUB-TAB */}
                {editorSubTab === 'console' && (
                  <div className="space-y-2 font-mono">
                    {logs.length === 0 ? (
                      <p className="text-slate-500 italic p-3">Console initialized. No messages.</p>
                    ) : (
                      logs.map((log, idx) => (
                        <div
                          key={idx}
                          className={`p-2.5 rounded-xl text-xs leading-relaxed flex items-start space-x-2.5 ${
                            log.type === 'error'
                              ? 'bg-rose-50 text-rose-700 border border-rose-500/40 shadow-sm'
                              : log.type === 'warn'
                              ? 'bg-amber-50 text-amber-200 border border-amber-500/40 shadow-sm'
                              : log.type === 'success'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-500/40 shadow-sm'
                              : 'bg-[#f7f6fd] text-slate-600 border border-purple-100'
                          }`}
                        >
                          {log.type === 'error' ? (
                            <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                          ) : log.type === 'warn' ? (
                            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                          ) : log.type === 'success' ? (
                            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                          ) : (
                            <TerminalIcon className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
                          )}
                          <span className="break-all flex-1 whitespace-pre-wrap">{log.text}</span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            </div>

          </div>
        </div>

      </div>

      {/* Fullscreen Exit Warning Popup */}
      {showFullscreenWarning && (
        <div className="fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-rose-200 rounded-3xl max-w-md w-full p-6 shadow-2xl text-center space-y-5">
            <div className="w-12 h-12 rounded-2xl bg-rose-500/10 border border-rose-500/20 flex items-center justify-center mx-auto text-rose-500">
              <ShieldAlert className="w-6 h-6" />
            </div>
            <div className="space-y-2">
              <h3 className="text-lg font-black text-indigo-950">Fullscreen Mode Required</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                You exited fullscreen mode. Please return to fullscreen to continue the exam. You cannot leave until you click Submit Exam.
              </p>
            </div>
            <button
              type="button"
              onClick={handleReturnToFullscreen}
              className="w-full py-2.5 px-5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold shadow-lg transition"
            >
              Return to fullscreen
            </button>
          </div>
        </div>
      )}

      {/* Submit Exam Confirmation Modal */}
      {showSubmitExamModal && (
        <div className="fixed inset-0 z-[100] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white border border-purple-100 rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-5">
            <div className="space-y-2">
              <h3 className="text-lg font-black text-indigo-950">Submit Exam?</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to finish and submit the exam? Your current SQL answer will be submitted as your one final submission, even if it is incomplete. The editor locks permanently, fullscreen mode will exit, and you will return to the contest page.
              </p>
            </div>
            <div className="flex items-center justify-end space-x-3">
              <button
                type="button"
                onClick={() => setShowSubmitExamModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleFinalSubmitExam}
                className="px-4 py-2 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white text-xs font-bold shadow-md transition"
              >
                Confirm Submit
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
};

export default ChallengePlayground;
