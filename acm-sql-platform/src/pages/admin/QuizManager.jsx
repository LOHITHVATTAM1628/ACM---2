import React, { useState, useEffect, useCallback } from 'react';
import { supabase } from '../../lib/supabase';
import { 
  HelpCircle, 
  Plus, 
  Edit3, 
  Trash2, 
  Save, 
  RotateCcw, 
  CheckCircle2, 
  AlertCircle, 
  Loader2, 
  Search, 
  Layers, 
  X,
  Calendar
} from 'lucide-react';

const initialQuizForm = {
  id: null,
  topic_id: '',
  challenge_id: '',
  question: '',
  options: ['', '', '', ''],
  correct_option_index: 0,
  explanation: '',
};

const getSupabaseErrorMessage = (error, fallback) => {
  const parts = [
    error?.message || fallback,
    error?.details,
    error?.hint ? `Hint: ${error.hint}` : null,
    error?.code ? `Code: ${error.code}` : null,
  ];

  return [...new Set(parts.filter(Boolean))].join(' ');
};

const QuizManager = () => {
  const [activeTab, setActiveTab] = useState('questions'); // 'questions' | 'reset'
  const [formData, setFormData] = useState(initialQuizForm);
  const [isEditing, setIsEditing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);

  const [questions, setQuestions] = useState([]);
  const [topics, setTopics] = useState([]);
  const [challenges, setChallenges] = useState([]);
  const [challengeLoadError, setChallengeLoadError] = useState(null);
  const [isLoadingChallenges, setIsLoadingChallenges] = useState(true);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedChallengeFilter, setSelectedChallengeFilter] = useState('ALL');
  const [deletingId, setDeletingId] = useState(null);

  // Reset Quiz Attempt State
  const [studentsList, setStudentsList] = useState([]);
  const [studentsLoadError, setStudentsLoadError] = useState(null);
  const [isLoadingStudents, setIsLoadingStudents] = useState(true);
  const [resetStudentId, setResetStudentId] = useState('');
  const [resetChallengeId, setResetChallengeId] = useState('');
  const [resettingAction, setResettingAction] = useState(null);
  const [resetNotice, setResetNotice] = useState(null);

  const isResetting = resettingAction !== null;
  const isResettingQuizDay = resettingAction === 'quiz-day';
  const isResettingQuery = resettingAction === 'query';

  const fetchStudentsList = useCallback(async () => {
    setIsLoadingStudents(true);
    setStudentsLoadError(null);
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('role', 'student');

      if (error) {
        const message = getSupabaseErrorMessage(error, 'Failed to load students.');
        console.error('Supabase profiles query failed while loading reset controls:', error);
        setStudentsLoadError(message);
        setStudentsList([]);
      } else {
        const list = data || [];
        setStudentsList(list);
        if (list.length > 0) {
          setResetStudentId((prev) => prev || list[0].id);
        }
      }
    } catch (err) {
      const message = getSupabaseErrorMessage(err, 'Failed to load students.');
      console.error('Unexpected error while loading students for reset controls:', err);
      setStudentsLoadError(message);
      setStudentsList([]);
    } finally {
      setIsLoadingStudents(false);
    }
  }, []);

  const fetchInitialData = useCallback(async () => {
    setLoading(true);
    setIsLoadingChallenges(true);
    setChallengeLoadError(null);
    try {
      const loadErrors = [];

      // 1. Fetch 21-Day challenges for dropdown & lookup
      const { data: challengesData, error: challengesError } = await supabase
        .from('challenges')
        .select('id, day_number, title')
        .order('day_number', { ascending: true });

      if (challengesError) {
        const message = getSupabaseErrorMessage(challengesError, 'Failed to load challenge days.');
        console.error('Supabase challenges query failed in QuizManager:', challengesError);
        setChallenges([]);
        setResetChallengeId('');
        setChallengeLoadError(message);
        loadErrors.push(`Challenge days: ${message}`);
      } else {
        const challengeRows = challengesData || [];
        setChallenges(challengeRows);
        setChallengeLoadError(
          challengeRows.length === 0 ? 'No challenge days are available to reset.' : null
        );
        setResetChallengeId((currentId) => (
          challengeRows.some((challenge) => challenge.id === currentId)
            ? currentId
            : (challengeRows[0]?.id || '')
        ));

        if (challengeRows.length > 0) {
          setFormData((prev) => (
            prev.challenge_id ? prev : { ...prev, challenge_id: challengeRows[0].id }
          ));
        }
      }
      setIsLoadingChallenges(false);

      // 2. Fetch curriculum topics
      const { data: topicsData, error: topicsError } = await supabase
        .from('topics')
        .select('id, title')
        .order('order_index', { ascending: true });

      if (topicsError) {
        const message = getSupabaseErrorMessage(topicsError, 'Failed to load curriculum topics.');
        console.error('Supabase topics query failed in QuizManager:', topicsError);
        setTopics([]);
        loadErrors.push(`Topics: ${message}`);
      } else {
        setTopics(topicsData || []);
      }

      // 3. Fetch questions from Supabase
      const { data: qData, error: questionsError } = await supabase
        .from('quiz_questions')
        .select('*')
        .order('id', { ascending: true });

      if (questionsError) {
        const message = getSupabaseErrorMessage(questionsError, 'Failed to load quiz questions.');
        console.error('Supabase quiz_questions query failed in QuizManager:', questionsError);
        setQuestions([]);
        loadErrors.push(`Questions: ${message}`);
      } else {
        setQuestions(qData || []);
      }

      if (loadErrors.length > 0) {
        setNotice({ type: 'error', text: loadErrors.join(' ') });
      }
    } catch (err) {
      const message = getSupabaseErrorMessage(err, 'Failed to load quiz manager data.');
      console.error('Unexpected QuizManager data-loading error:', err);
      setNotice({ type: 'error', text: message });
    } finally {
      setIsLoadingChallenges(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInitialData();
    fetchStudentsList();
  }, [fetchInitialData, fetchStudentsList]);

  // Reset every student's knowledge-check attempt for the selected contest day.
  // The RPC performs authorization, point calculation, deletion, and deduction
  // in one database transaction.
  const handleResetStudentQuiz = async () => {
    if (!resetChallengeId) {
      setResetNotice({ type: 'error', message: 'Please select a challenge day.' });
      return;
    }

    const challengeObj = challenges.find((challenge) => challenge.id === resetChallengeId);
    const dayNum = Number(challengeObj?.day_number);
    if (!Number.isInteger(dayNum) || dayNum < 1) {
      setResetNotice({ type: 'error', message: 'The selected challenge has no valid contest day.' });
      return;
    }

    const confirmed = window.confirm(
      `Reset all quiz attempts for Day ${dayNum}? This will deduct only that day's quiz XP from affected students.`
    );
    if (!confirmed) return;

    setResettingAction('quiz-day');
    setResetNotice(null);

    try {
      const rpcArguments = { p_day: dayNum };
      const { data, error } = await supabase.rpc('reset_quiz_for_day', rpcArguments);

      if (error) {
        const message = getSupabaseErrorMessage(error, 'The quiz-day reset RPC failed.');
        console.error('Supabase RPC reset_quiz_for_day failed:', {
          arguments: rpcArguments,
          error,
        });
        setResetNotice({
          type: 'error',
          message: `Day ${dayNum} was not reset. ${message}`,
        });
        return;
      }

      // A scalar JSON/JSONB function returns an object. Accept a one-row table result
      // too, so an older compatible function does not produce a false zero-count notice.
      const result = Array.isArray(data) ? data[0] : data;
      const summaryFields = ['deleted_attempts', 'affected_students', 'deducted_points'];
      const hasValidSummary = result && typeof result === 'object' && summaryFields.every((field) => (
        typeof result[field] === 'number'
        && Number.isFinite(result[field])
        && result[field] >= 0
      ));

      if (!hasValidSummary) {
        console.error('Supabase RPC reset_quiz_for_day returned an unexpected result:', data);
        setResetNotice({
          type: 'error',
          message: `The Day ${dayNum} reset outcome could not be verified because the RPC returned an invalid summary. Check Supabase before retrying.`,
        });
        return;
      }

      setResetNotice({
        type: 'success',
        message: `Reset Day ${dayNum}: deleted ${result.deleted_attempts ?? 0} quiz attempt(s) for ${result.affected_students ?? 0} student(s) and deducted ${result.deducted_points ?? 0} XP. Students can retake the quiz.`,
      });

      // Reload profiles so any displayed point totals reflect the deduction.
      await fetchStudentsList();
    } catch (err) {
      const message = getSupabaseErrorMessage(
        err,
        'Failed to reset quiz attempts for this day. No changes were applied.'
      );
      console.error('Unexpected error while resetting a quiz day:', err);
      setResetNotice({
        type: 'error',
        message: `Day ${dayNum} was not reset. ${message}`,
      });
    } finally {
      setResettingAction(null);
    }
  };

  const handleResetStudentQuery = async () => {
    if (!resetStudentId || !resetChallengeId) {
      setResetNotice({ type: 'error', message: 'Please select both a student and a challenge day.' });
      return;
    }

    setResettingAction('query');
    setResetNotice(null);

    try {
      const rpcArguments = {
        p_student_id: resetStudentId,
        p_challenge_id: resetChallengeId,
      };
      const { data, error: resetError } = await supabase.rpc(
        'reset_challenge_submission',
        rpcArguments
      );

      if (resetError) {
        const message = getSupabaseErrorMessage(resetError, 'Failed to reset the SQL submission.');
        console.error('Supabase RPC reset_challenge_submission failed:', {
          arguments: rpcArguments,
          error: resetError,
        });
        setResetNotice({
          type: 'error',
          message: `Commit2Query attempt was not reset. ${message}`,
        });
        return;
      }

      const result = Array.isArray(data) ? data[0] : data;
      if (!result || typeof result.reset_submissions !== 'number') {
        console.error('Supabase RPC reset_challenge_submission returned an unexpected result:', data);
        setResetNotice({
          type: 'error',
          message: 'The Commit2Query reset completed with an unverified response. Refresh before retrying.',
        });
        return;
      }

      const studentProfile = studentsList.find(s => s.id === resetStudentId);
      const studentName = studentProfile?.name || studentProfile?.full_name || studentProfile?.email || 'Student';
      const challengeObj = challenges.find(c => c.id === resetChallengeId);
      const dayNum = challengeObj?.day_number || '?';

      setResetNotice({
        type: 'success',
        message: `Commit2Query attempt reset for ${studentName} (Day ${dayNum}). They can now submit a new SQL query.`,
      });
    } catch (err) {
      const message = getSupabaseErrorMessage(err, 'Failed to reset Commit2Query attempt.');
      console.error('Unexpected error while resetting Commit2Query attempt:', err);
      setResetNotice({
        type: 'error',
        message,
      });
    } finally {
      setResettingAction(null);
    }
  };

  const handleOptionChange = (idx, value) => {
    const newOptions = [...formData.options];
    newOptions[idx] = value;
    setFormData({ ...formData, options: newOptions });
  };

  const handleEdit = (item) => {
    setIsEditing(true);
    setNotice(null);
    let parsedOpts = item.options;
    if (typeof parsedOpts === 'string') {
      try { parsedOpts = JSON.parse(parsedOpts); } catch { parsedOpts = ['', '', '', '']; }
    }
    
    // Support both correct_answer and correct_option_index schema variants
    const resolvedCorrectIndex = item.correct_answer !== undefined 
      ? Number(item.correct_answer) 
      : (item.correct_option_index !== undefined ? Number(item.correct_option_index) : 0);

    setFormData({
      id: item.id,
      challenge_id: item.challenge_id || '',
      topic_id: item.topic_id || '',
      question: item.question || '',
      options: Array.isArray(parsedOpts) && parsedOpts.length >= 4 ? parsedOpts : ['', '', '', ''],
      correct_option_index: resolvedCorrectIndex,
      explanation: item.explanation || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleReset = () => {
    setIsEditing(false);
    setNotice(null);
    setFormData({
      ...initialQuizForm,
      challenge_id: challenges[0]?.id || '',
      topic_id: topics[0]?.id || '',
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setNotice(null);

    try {
      if (!formData.question.trim()) throw new Error('Please enter the question text.');
      if (formData.options.some(opt => !opt.trim())) throw new Error('Please fill in all 4 multiple choice options.');

      // Map payload key to correct_answer & challenge_id in Supabase
      const payload = {
        challenge_id: formData.challenge_id || null,
        topic_id: formData.topic_id || null,
        question: formData.question.trim(),
        options: formData.options.map(o => o.trim()),
        correct_answer: Number(formData.correct_option_index),
        explanation: formData.explanation.trim(),
      };

      if (isEditing && formData.id) {
        const { error } = await supabase
          .from('quiz_questions')
          .update(payload)
          .eq('id', formData.id);
        if (error) throw error;
        setNotice({ type: 'success', text: 'Quiz question updated successfully in Supabase!' });
      } else {
        const { error } = await supabase
          .from('quiz_questions')
          .insert([payload]);
        if (error) throw error;
        setNotice({ type: 'success', text: 'Quiz question published successfully to Supabase!' });
      }

      handleReset();
      await fetchInitialData();
    } catch (err) {
      console.error('Submit quiz error:', err);
      setNotice({ type: 'error', text: `Failed to save question: ${err.message}` });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (item) => {
    const confirmDelete = window.confirm('Delete this quiz question?');
    if (!confirmDelete) return;

    setDeletingId(item.id);
    try {
      const { error } = await supabase.from('quiz_questions').delete().eq('id', item.id);
      if (error) throw error;

      setNotice({ type: 'success', text: 'Quiz question deleted.' });
      setQuestions(prev => prev.filter(q => q.id !== item.id));
      if (formData.id === item.id) handleReset();
    } catch (err) {
      console.error('Delete quiz error:', err);
      setNotice({ type: 'error', text: `Delete failed: ${err.message}` });
    } finally {
      setDeletingId(null);
    }
  };

  const filteredQuestions = questions.filter(q => {
    const matchesSearch = q.question && q.question.toLowerCase().includes(search.toLowerCase());
    const matchesChallenge = selectedChallengeFilter === 'ALL' || q.challenge_id === selectedChallengeFilter;
    return matchesSearch && matchesChallenge;
  });

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      
      {/* Header & Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white/90 border border-purple-100 p-5 sm:p-6 rounded-3xl backdrop-blur-xl">
        <div>
          <div className="flex items-center space-x-2.5 mb-1">
            <span className="p-2 rounded-xl bg-gradient-to-tr from-emerald-600 to-indigo-600 text-indigo-950 shadow-md">
              <HelpCircle className="w-5 h-5" />
            </span>
            <h1 className="text-xl sm:text-2xl font-black text-indigo-950">
              Quiz & Knowledge Check Manager
            </h1>
          </div>
          <p className="text-xs sm:text-sm text-slate-500">
            Author conceptual multiple-choice questions and manage student attempt records & point integrity.
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="flex items-center space-x-2 bg-[#f7f6fd] p-1.5 rounded-2xl border border-purple-100 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeTab === 'questions'
                ? 'bg-gradient-to-r from-emerald-600 to-indigo-600 text-indigo-950 shadow-md'
                : 'text-slate-500 hover:text-indigo-950'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span>Question Bank ({questions.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('reset')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-2 ${
              activeTab === 'reset'
                ? 'bg-gradient-to-r from-rose-600 to-amber-600 text-indigo-950 shadow-md'
                : 'text-slate-500 hover:text-indigo-950'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Quiz Day</span>
          </button>
        </div>
      </div>

      {/* TAB 1: QUESTION BANK MANAGEMENT */}
      {activeTab === 'questions' && (
        <div className="space-y-6">
          {notice && (
            <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs sm:text-sm font-semibold animate-in fade-in duration-200 ${
              notice.type === 'success' ? 'bg-teal-950/80 border-teal-500/40 text-teal-200' : 'bg-rose-50 border-rose-500/40 text-rose-700'
            }`}>
              <div className="flex items-center space-x-2.5">
                {notice.type === 'success' ? <CheckCircle2 className="w-5 h-5 text-teal-400 shrink-0" /> : <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                <span>{notice.text}</span>
              </div>
              <button onClick={() => setNotice(null)} className="p-1 text-slate-500 hover:text-indigo-950">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* Split Layout */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            
            {/* Left: Form */}
            <div className="lg:col-span-6 bg-white/90 border border-purple-100 rounded-3xl p-6 sm:p-7 shadow-2xl backdrop-blur-xl sticky top-6">
              <div className="flex items-center justify-between pb-4 border-b border-purple-100 mb-5">
                <div className="flex items-center space-x-2">
                  <div className="w-8 h-8 rounded-xl bg-emerald-600/20 text-emerald-400 flex items-center justify-center font-bold">
                    {isEditing ? <Edit3 className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
                  </div>
                  <h2 className="text-sm font-bold text-indigo-950 uppercase tracking-wider">
                    {isEditing ? 'Edit Knowledge Check' : 'Create Knowledge Check Question'}
                  </h2>
                </div>
                {isEditing && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="px-2.5 py-1 rounded-lg bg-purple-50/80 hover:bg-slate-700 text-slate-500 hover:text-indigo-950 text-xs font-semibold flex items-center space-x-1"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Cancel</span>
                  </button>
                )}
              </div>

              <form onSubmit={handleSubmit} className="space-y-4">
                
                {/* Target 21-Day Challenge Selection */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center space-x-1.5">
                    <Calendar className="w-3.5 h-3.5 text-purple-600" />
                    <span>Target Contest Day (<code className="text-purple-700 font-mono">challenge_id</code>) *</span>
                  </label>
                  <select
                    value={formData.challenge_id}
                    onChange={(e) => setFormData({ ...formData, challenge_id: e.target.value })}
                    className="w-full px-3.5 py-2.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs font-bold text-indigo-950 focus:outline-none focus:border-cyan-400"
                  >
                    <option value="">-- Optional: Link to Contest Day --</option>
                    {challenges.map(ch => (
                      <option key={ch.id} value={ch.id}>
                        Day {ch.day_number}: {ch.title}
                      </option>
                    ))}
                  </select>
                </div>

                {topics.length > 0 && (
                  <div>
                    <label className="block text-xs font-semibold text-slate-600 mb-1 flex items-center space-x-1.5">
                      <Layers className="w-3.5 h-3.5 text-indigo-400" />
                      <span>Curriculum Topic</span>
                    </label>
                    <select
                      value={formData.topic_id}
                      onChange={(e) => setFormData({ ...formData, topic_id: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs font-semibold text-indigo-950 focus:outline-none focus:border-cyan-400"
                    >
                      <option value="">-- None / General Challenge --</option>
                      {topics.map(t => (
                        <option key={t.id} value={t.id}>{t.title}</option>
                      ))}
                    </select>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Question Statement *</label>
                  <textarea
                    rows={3}
                    required
                    value={formData.question}
                    onChange={(e) => setFormData({ ...formData, question: e.target.value })}
                    placeholder="What is the result of applying an INNER JOIN between two tables when..."
                    className="w-full px-3.5 py-2.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs text-indigo-950 focus:outline-none focus:border-cyan-400 leading-relaxed"
                  />
                </div>

                {/* Options List */}
                <div className="space-y-2.5">
                  <label className="block text-xs font-semibold text-slate-600">
                    Options & Correct Answer Selection (<code className="text-emerald-400 font-mono">correct_answer</code>) *
                  </label>
                  {formData.options.map((opt, idx) => {
                    const isCorrect = Number(formData.correct_option_index) === idx;
                    return (
                      <div key={idx} className="flex items-center space-x-2">
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, correct_option_index: idx })}
                          className={`w-8 h-8 rounded-xl font-bold text-xs flex items-center justify-center border transition shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-500 border-emerald-400 text-slate-950 shadow-md shadow-emerald-500/30'
                              : 'bg-[#f7f6fd] border-purple-100 text-slate-500 hover:border-purple-200'
                          }`}
                          title={isCorrect ? 'Correct Option (Selected)' : 'Mark as Correct Answer'}
                        >
                          {String.fromCharCode(65 + idx)}
                        </button>
                        <input
                          type="text"
                          required
                          value={opt}
                          onChange={(e) => handleOptionChange(idx, e.target.value)}
                          placeholder={`Option ${String.fromCharCode(65 + idx)} text`}
                          className={`w-full px-3 py-2 bg-[#f7f6fd] border rounded-xl text-xs text-indigo-950 focus:outline-none transition ${
                            isCorrect ? 'border-emerald-500/60 ring-1 ring-emerald-500/30' : 'border-purple-100 focus:border-cyan-400'
                          }`}
                        />
                      </div>
                    );
                  })}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Answer Explanation</label>
                  <textarea
                    rows={2}
                    value={formData.explanation}
                    onChange={(e) => setFormData({ ...formData, explanation: e.target.value })}
                    placeholder="Explain why the marked option is correct..."
                    className="w-full px-3.5 py-2.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs text-indigo-950 focus:outline-none focus:border-cyan-400"
                  />
                </div>

                <div className="pt-2 flex items-center space-x-2">
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm text-indigo-950 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-500 hover:to-indigo-500 shadow-md shadow-emerald-600/30 flex items-center justify-center space-x-2 transition disabled:opacity-50"
                  >
                    {submitting ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Saving to Supabase...</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>{isEditing ? 'Update Question' : 'Save Question'}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={handleReset}
                    className="p-2.5 rounded-xl bg-purple-50/80 hover:bg-slate-700 text-slate-500 hover:text-indigo-950 border border-purple-200 transition"
                    title="Reset form"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>

            {/* Right: List */}
            <div className="lg:col-span-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/90 border border-purple-100 p-4 rounded-2xl">
                <select
                  value={selectedChallengeFilter}
                  onChange={(e) => setSelectedChallengeFilter(e.target.value)}
                  className="px-3 py-1.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs font-bold text-slate-600 focus:outline-none focus:border-cyan-400"
                >
                  <option value="ALL">All Days & Questions ({questions.length})</option>
                  {challenges.map(ch => (
                    <option key={ch.id} value={ch.id}>
                      Day {ch.day_number}: {ch.title}
                    </option>
                  ))}
                </select>

                <div className="relative w-full sm:w-56">
                  <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search questions..."
                    className="w-full pl-8 pr-3 py-1.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs text-indigo-950 placeholder-slate-500 focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>

              {loading ? (
                <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white/90 border border-purple-100 rounded-3xl">
                  <Loader2 className="w-8 h-8 text-emerald-400 animate-spin" />
                  <p className="text-xs text-slate-500">Loading question bank from Supabase...</p>
                </div>
              ) : filteredQuestions.length === 0 ? (
                <div className="p-12 text-center bg-white/90 border border-dashed border-purple-100 rounded-3xl space-y-2">
                  <HelpCircle className="w-8 h-8 text-slate-600 mx-auto" />
                  <h3 className="text-xs font-bold text-slate-600">No Questions Found</h3>
                  <p className="text-[11px] text-slate-500">Create multiple choice questions on the left for this day.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredQuestions.map((q) => {
                    const isCurrent = isEditing && formData.id === q.id;
                    let parsedOpts = q.options;
                    if (typeof parsedOpts === 'string') {
                      try { parsedOpts = JSON.parse(parsedOpts); } catch { parsedOpts = []; }
                    }

                    const resolvedCorrect = q.correct_answer !== undefined 
                      ? Number(q.correct_answer) 
                      : (q.correct_option_index !== undefined ? Number(q.correct_option_index) : 0);

                    const linkedChallenge = challenges.find(c => c.id === q.challenge_id);
                    const linkedTopic = topics.find(t => t.id === q.topic_id);

                    return (
                      <div
                        key={q.id}
                        className={`bg-white/90 border rounded-2xl p-4 sm:p-5 transition flex flex-col gap-3 shadow-lg ${
                          isCurrent ? 'border-cyan-400 bg-white/90 ring-1 ring-cyan-400/40' : 'border-purple-100 hover:border-purple-200'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex items-center space-x-2 flex-wrap gap-1">
                              {linkedChallenge ? (
                                <span className="text-[10px] font-black px-2.5 py-0.5 rounded-md bg-cyan-500/20 text-purple-700 border border-purple-200 flex items-center space-x-1">
                                  <Calendar className="w-3 h-3" />
                                  <span>Day {linkedChallenge.day_number}: {linkedChallenge.title}</span>
                                </span>
                              ) : (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-purple-50/80 text-slate-500">
                                  Unassigned Day
                                </span>
                              )}
                              {linkedTopic && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-500/20 text-purple-600">
                                  {linkedTopic.title}
                                </span>
                              )}
                            </div>
                            <h3 className="text-xs sm:text-sm font-bold text-indigo-950 leading-snug">{q.question}</h3>
                          </div>

                          <div className="flex items-center space-x-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleEdit(q)}
                              className="px-2.5 py-1 rounded-lg bg-purple-50/80 hover:bg-slate-700 text-indigo-950 text-xs font-bold flex items-center space-x-1 border border-purple-200 transition"
                            >
                              <Edit3 className="w-3.5 h-3.5 text-purple-600" />
                              <span>Edit</span>
                            </button>

                            <button
                              type="button"
                              disabled={deletingId === q.id}
                              onClick={() => handleDelete(q)}
                              className="p-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-400 border border-rose-500/20 text-xs transition"
                              title="Delete question"
                            >
                              {deletingId === q.id ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Trash2 className="w-3.5 h-3.5" />}
                            </button>
                          </div>
                        </div>

                        {/* Render options preview */}
                        {Array.isArray(parsedOpts) && (
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 pt-1">
                            {parsedOpts.map((opt, idx) => {
                              const isCorrect = resolvedCorrect === idx;
                              return (
                                <div
                                  key={idx}
                                  className={`p-2 rounded-xl text-[11px] flex items-center space-x-2 border ${
                                    isCorrect
                                      ? 'bg-emerald-50 border-emerald-500/40 text-emerald-600 font-bold'
                                      : 'bg-[#f7f6fd] border-purple-100 text-slate-500'
                                  }`}
                                >
                                  <span className="w-4 h-4 rounded-full bg-purple-50/80 text-[10px] flex items-center justify-center font-mono">
                                    {String.fromCharCode(65 + idx)}
                                  </span>
                                  <span className="truncate">{opt}</span>
                                  {isCorrect && (
                                    <span className="ml-auto text-[9px] font-bold text-emerald-400 uppercase tracking-widest">
                                      CORRECT
                                    </span>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

          </div>
        </div>
      )}

      {/* TAB 2: RESET QUIZ ATTEMPTS BY DAY */}
      {activeTab === 'reset' && (
        <div className="max-w-4xl mx-auto space-y-6 animate-in fade-in duration-200">
          
          {resetNotice && (
            <div className={`p-4 rounded-2xl border flex items-center justify-between text-xs sm:text-sm font-semibold ${
              resetNotice.type === 'success' 
                ? 'bg-emerald-50 border-emerald-500/40 text-emerald-700' 
                : 'bg-rose-50 border-rose-500/40 text-rose-700'
            }`}>
              <div className="flex items-center space-x-2.5">
                {resetNotice.type === 'success' ? (
                  <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                ) : (
                  <AlertCircle className="w-5 h-5 text-rose-400 shrink-0" />
                )}
                <span>{resetNotice.message}</span>
              </div>
              <button onClick={() => setResetNotice(null)} className="p-1 text-slate-500 hover:text-indigo-950">
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="bg-white/90 border border-purple-100 rounded-3xl p-6 sm:p-8 shadow-2xl space-y-6">
            <div className="flex items-center space-x-3 pb-4 border-b border-purple-100">
              <div className="w-10 h-10 rounded-2xl bg-rose-500/10 text-rose-400 flex items-center justify-center border border-rose-500/20">
                <RotateCcw className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base sm:text-lg font-black text-indigo-950">
                  Reset Quiz Attempts by Day
                </h2>
                <p className="text-xs text-slate-500">
                  Reset all students&apos; Knowledge Check attempts for one day. Deducts only the XP awarded by those attempts.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              
              {/* Student selection used by the separate SQL attempt reset */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  1. Student for Commit2Query reset *
                </label>
                <select
                  value={resetStudentId}
                  onChange={(e) => setResetStudentId(e.target.value)}
                  disabled={isLoadingStudents || studentsList.length === 0 || isResetting}
                  aria-describedby={studentsLoadError ? 'students-load-error' : undefined}
                  className="w-full px-3.5 py-2.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs font-semibold text-indigo-950 focus:outline-none focus:border-cyan-400 disabled:opacity-60"
                >
                  {isLoadingStudents ? (
                    <option value="">Loading students...</option>
                  ) : studentsLoadError ? (
                    <option value="">Unable to load students</option>
                  ) : studentsList.length === 0 ? (
                    <option value="">No students found</option>
                  ) : (
                    studentsList.map((student) => (
                      <option key={student.id} value={student.id}>
                        {student.name || student.full_name || student.email || 'Student'} ({student.email || 'No email'})
                      </option>
                    ))
                  )}
                </select>
                {studentsLoadError && (
                  <div id="students-load-error" role="alert" className="mt-1.5 text-[11px] text-rose-600">
                    <span>{studentsLoadError}</span>{' '}
                    <button
                      type="button"
                      onClick={fetchStudentsList}
                      disabled={isLoadingStudents || isResetting}
                      className="font-bold underline disabled:opacity-50"
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>

              {/* Select Challenge */}
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1.5">
                  2. Select Contest Challenge Day *
                </label>
                <select
                  value={resetChallengeId}
                  onChange={(e) => setResetChallengeId(e.target.value)}
                  disabled={isLoadingChallenges || challenges.length === 0 || isResetting}
                  aria-describedby={challengeLoadError ? 'challenge-load-error' : undefined}
                  className="w-full px-3.5 py-2.5 bg-[#f7f6fd] border border-purple-100 rounded-xl text-xs font-semibold text-indigo-950 focus:outline-none focus:border-cyan-400 disabled:opacity-60"
                >
                  {isLoadingChallenges && challenges.length === 0 ? (
                    <option value="">Loading challenge days...</option>
                  ) : challengeLoadError ? (
                    <option value="">No challenge day available</option>
                  ) : (
                    challenges.map((c) => (
                      <option key={c.id} value={c.id}>
                        Day {c.day_number}: {c.title}
                      </option>
                    ))
                  )}
                </select>
                {challengeLoadError && (
                  <div id="challenge-load-error" role="alert" className="mt-1.5 text-[11px] text-rose-600">
                    <span>{challengeLoadError}</span>{' '}
                    <button
                      type="button"
                      onClick={fetchInitialData}
                      disabled={isLoadingChallenges || isResetting}
                      className="font-bold underline disabled:opacity-50"
                    >
                      Retry
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Day-wide reset confirmation */}
            <div className="p-5 rounded-2xl bg-[#f7f6fd] border border-purple-100 space-y-4">
              <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                Day Reset Scope
              </span>
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-500/30 text-amber-700 text-xs flex items-start space-x-2">
                <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
                <span>
                  This resets <strong>all quiz attempts for the selected day</strong>. The database will deduct only the XP awarded by those attempts from each affected student. SQL challenge points and other quiz-day points remain unchanged.
                </span>
              </div>
              <button
                type="button"
                disabled={isResetting || isLoadingChallenges || Boolean(challengeLoadError) || !resetChallengeId}
                aria-busy={isResettingQuizDay}
                onClick={handleResetStudentQuiz}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-rose-600 via-rose-500 to-amber-600 hover:from-rose-500 hover:to-amber-500 text-indigo-950 text-xs font-extrabold shadow-lg shadow-rose-600/30 flex items-center justify-center space-x-2 transition disabled:opacity-50"
              >
                {isResettingQuizDay ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Resetting Day & Adjusting XP...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset All Quiz Attempts for Selected Day</span>
                  </>
                )}
              </button>
            </div>

            {/* Commit2Query Attempt Reset */}
            <div className="bg-[#f7f6fd] border border-purple-100 rounded-2xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h4 className="text-xs font-bold text-indigo-950">Reset Commit2Query (SQL) Attempt</h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  Clears the student&apos;s SQL submission and lock for this day so they can write and submit a new query.
                </p>
              </div>
              <button
                type="button"
                disabled={isResetting || !resetStudentId || !resetChallengeId}
                aria-busy={isResettingQuery}
                onClick={handleResetStudentQuery}
                className="px-4 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-bold shadow-sm flex items-center justify-center space-x-2 transition disabled:opacity-50 shrink-0"
              >
                {isResettingQuery ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Resetting Query...</span>
                  </>
                ) : (
                  <>
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset Query Attempt</span>
                  </>
                )}
              </button>
            </div>

          </div>
        </div>
      )}

    </div>
  );
};

export default QuizManager;
