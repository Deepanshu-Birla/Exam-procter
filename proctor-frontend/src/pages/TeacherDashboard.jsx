import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Plus,
  Trash2,
  LogOut,
  Eye,
  FileText,
  AlertTriangle,
  CheckCircle2,
  Pencil,
  X,
} from 'lucide-react';
import api from '../api/axiosConfig';
import ThemeToggle from '../components/ThemeToggle';

export default function TeacherDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [activeTab, setActiveTab] = useState('exams');
  const [exams, setExams] = useState([]);
  const [submissions, setSubmissions] = useState([]);
  const [selectedExam, setSelectedExam] = useState(null);

  const [editingExamId, setEditingExamId] = useState(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState(15);
  const [questions, setQuestions] = useState([
    {
      questionType: 'MCQ',
      questionText: '',
      optionA: '',
      optionB: '',
      optionC: '',
      optionD: '',
      correctOption: 'A',
    },
  ]);

  const [reviewSub, setReviewSub] = useState(null);
  const [editedScore, setEditedScore] = useState(0);
  const [videoChunks, setVideoChunks] = useState([]);

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const { data } = await api.get('/teacher/exams');
      setExams(data);
    } catch (err) {
      console.error(err);
    }
  };

  const openCreateForm = () => {
    setEditingExamId(null);
    setTitle('');
    setDescription('');
    setDurationMinutes(15);
    setQuestions([
      {
        questionType: 'MCQ',
        questionText: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctOption: 'A',
      },
    ]);
    setActiveTab('form');
  };

  const openEditForm = (exam) => {
    setEditingExamId(exam.id);
    setTitle(exam.title);
    setDescription(exam.description);
    setDurationMinutes(exam.durationMinutes);
    setQuestions(
      exam.questions && exam.questions.length > 0
        ? exam.questions.map((q) => ({
            questionType: q.questionType || 'MCQ',
            questionText: q.questionText || '',
            optionA: q.optionA || '',
            optionB: q.optionB || '',
            optionC: q.optionC || '',
            optionD: q.optionD || '',
            correctOption: q.correctOption || 'A',
          }))
        : [
            {
              questionType: 'MCQ',
              questionText: '',
              optionA: '',
              optionB: '',
              optionC: '',
              optionD: '',
              correctOption: 'A',
            },
          ]
    );
    setActiveTab('form');
  };

  const handleDeleteExam = async (examId) => {
    if (!window.confirm('Are you sure you want to delete this entire assessment and its logs?')) return;
    try {
      await api.delete(`/teacher/exams/${examId}`);
      fetchExams();
    } catch (err) {
      alert('Failed to delete exam');
    }
  };

  const viewSubmissions = async (exam) => {
    try {
      const { data } = await api.get(`/teacher/exams/${exam.id}/submissions`);
      setSubmissions(data);
      setSelectedExam(exam);
      setActiveTab('logs');
    } catch (err) {
      console.error(err);
    }
  };

  const addQuestion = (type = 'MCQ') => {
    setQuestions([
      ...questions,
      {
        questionType: type,
        questionText: '',
        optionA: '',
        optionB: '',
        optionC: '',
        optionD: '',
        correctOption: 'A',
      },
    ]);
  };

  const updateQuestion = (index, field, value) => {
    const updated = [...questions];
    updated[index][field] = value;
    setQuestions(updated);
  };

  const removeQuestion = (index) => {
    if (questions.length > 1) {
      setQuestions(questions.filter((_, i) => i !== index));
    } else {
      alert('At least one question is required in an exam.');
    }
  };

  const handleSaveExam = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        title,
        description,
        durationMinutes: Number(durationMinutes),
        questions,
      };

      if (editingExamId) {
        await api.put(`/teacher/exams/${editingExamId}`, payload);
      } else {
        await api.post('/teacher/exams', payload);
      }

      fetchExams();
      setActiveTab('exams');
    } catch (err) {
      alert('Error saving exam');
    }
  };

  const openReviewModal = async (sub) => {
    setReviewSub(sub);
    setEditedScore(sub.score);
    setVideoChunks([]);
    try {
      const { data } = await api.get(`/videos/exam/${selectedExam.id}/student/${sub.student.id}`);
      setVideoChunks(data);
    } catch (err) {
      console.error('Failed to load video chunks', err);
    }
  };

  const handleUpdateScore = async () => {
    try {
      await api.put(`/teacher/submissions/${reviewSub.id}/score`, {
        score: Number(editedScore),
      });
      setReviewSub(null);
      if (selectedExam) viewSubmissions(selectedExam);
    } catch (err) {
      alert('Failed to update score');
    }
  };

  const logout = () => {
    localStorage.clear();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Top Navbar */}
      <header className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-6">
          <span className="font-semibold tracking-tight">
            ProctorVision <span className="text-xs font-normal text-zinc-400 ml-1">Instructor</span>
          </span>
          <nav className="flex gap-1">
            <button
              onClick={() => setActiveTab('exams')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                activeTab === 'exams'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              My Exams
            </button>
            <button
              onClick={openCreateForm}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition cursor-pointer ${
                activeTab === 'form' && !editingExamId
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-white'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white'
              }`}
            >
              + Create Exam
            </button>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <span className="text-xs text-zinc-600 dark:text-zinc-300">{user.name}</span>
          <button
            onClick={logout}
            className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6">
        {/* TAB 1: EXAMS LIST */}
        {activeTab === 'exams' && (
          <div>
            <div className="flex justify-between items-center mb-5">
              <h2 className="text-lg font-semibold">Published Assessments</h2>
              <button
                onClick={openCreateForm}
                className="px-3.5 py-2 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" /> New Assessment
              </button>
            </div>

            {exams.length === 0 ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-12 text-center">
                <FileText className="w-8 h-8 text-zinc-300 dark:text-zinc-600 mx-auto mb-2" />
                <p className="text-sm text-zinc-500 dark:text-zinc-400">
                  No exams created yet. Click "New Assessment" to start.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {exams.map((exam) => (
                  <div
                    key={exam.id}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-semibold">{exam.title}</h3>
                        <div className="flex items-center gap-1.5 shrink-0">
                          <span className="text-xs px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-md font-medium">
                            {exam.durationMinutes}m
                          </span>
                          <button
                            onClick={() => openEditForm(exam)}
                            title="Edit Exam / Questions"
                            className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-md cursor-pointer"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => handleDeleteExam(exam.id)}
                            title="Delete Exam"
                            className="p-1.5 text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-md cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{exam.description}</p>
                      <p className="text-xs text-zinc-400 dark:text-zinc-500 mt-3">
                        {exam.questions?.length || 0} Questions
                      </p>
                    </div>

                    <button
                      onClick={() => viewSubmissions(exam)}
                      className="mt-4 w-full py-2 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" /> View Results & Proctoring Logs
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CREATE OR EDIT EXAM FORM */}
        {activeTab === 'form' && (
          <form onSubmit={handleSaveExam} className="space-y-6">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="text-base font-semibold">
                  {editingExamId ? 'Update Assessment' : 'Create New Assessment'}
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab('exams')}
                  className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
                >
                  Cancel
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">Exam Title</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g., Operating Systems Mid-Term"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                    Duration (Minutes)
                  </label>
                  <input
                    type="number"
                    required
                    min="1"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(e.target.value)}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-700 dark:text-zinc-300 mb-1">
                  Instructions / Description
                </label>
                <input
                  type="text"
                  required
                  placeholder="Camera and Microphone must remain active throughout the test."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                />
              </div>
            </div>

            {questions.map((q, idx) => (
              <div
                key={idx}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6 space-y-4"
              >
                <div className="flex justify-between items-center">
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                      Question {idx + 1}
                    </span>
                    <select
                      value={q.questionType}
                      onChange={(e) => updateQuestion(idx, 'questionType', e.target.value)}
                      className="px-2.5 py-1 text-xs font-medium border border-zinc-300 dark:border-zinc-700 rounded-md bg-zinc-50 dark:bg-zinc-950"
                    >
                      <option value="MCQ">Multiple Choice (MCQ)</option>
                      <option value="SUBJECTIVE">Subjective / Descriptive</option>
                    </select>
                  </div>

                  <button
                    type="button"
                    onClick={() => removeQuestion(idx)}
                    className="text-zinc-400 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1 text-xs cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" /> Remove
                  </button>
                </div>

                <textarea
                  rows={q.questionType === 'SUBJECTIVE' ? 3 : 2}
                  required
                  placeholder={
                    q.questionType === 'SUBJECTIVE'
                      ? 'Enter descriptive / subjective question...'
                      : 'Enter MCQ question text...'
                  }
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                  value={q.questionText}
                  onChange={(e) => updateQuestion(idx, 'questionText', e.target.value)}
                />

                {q.questionType === 'MCQ' ? (
                  <>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {['A', 'B', 'C', 'D'].map((opt) => (
                        <input
                          key={opt}
                          type="text"
                          required
                          placeholder={`Option ${opt}`}
                          className="w-full px-3 py-2 text-sm bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 rounded-lg"
                          value={q[`option${opt}`]}
                          onChange={(e) => updateQuestion(idx, `option${opt}`, e.target.value)}
                        />
                      ))}
                    </div>

                    <div className="flex items-center gap-3">
                      <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Correct Answer:</label>
                      <select
                        className="px-3 py-1.5 text-xs border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-950"
                        value={q.correctOption}
                        onChange={(e) => updateQuestion(idx, 'correctOption', e.target.value)}
                      >
                        <option value="A">Option A</option>
                        <option value="B">Option B</option>
                        <option value="C">Option C</option>
                        <option value="D">Option D</option>
                      </select>
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-zinc-400 italic">
                    Students will see a text editor box to write their detailed answer for this question.
                  </p>
                )}
              </div>
            ))}

            <div className="flex flex-wrap justify-between gap-3">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => addQuestion('MCQ')}
                  className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  + Add MCQ Question
                </button>
                <button
                  type="button"
                  onClick={() => addQuestion('SUBJECTIVE')}
                  className="px-4 py-2 border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
                >
                  + Add Subjective Question
                </button>
              </div>

              <button
                type="submit"
                className="px-6 py-2 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
              >
                {editingExamId ? 'Save Changes' : 'Publish Exam'}
              </button>
            </div>
          </form>
        )}

        {/* TAB 3: PROCTORING LOGS & RESULTS */}
        {activeTab === 'logs' && selectedExam && (
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
              <div>
                <h2 className="text-base font-semibold">Proctoring & Score Report: {selectedExam.title}</h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Click "Review Answers" to watch recorded videos, check responses & grade
                </p>
              </div>
              <button
                onClick={() => setActiveTab('exams')}
                className="text-xs text-zinc-600 dark:text-zinc-400 hover:underline cursor-pointer"
              >
                ← Back to Exams
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                    <th className="py-3 px-4">Student</th>
                    <th className="py-3 px-4">Score</th>
                    <th className="py-3 px-4">Violations (Tab / Multi-Face / Audio / Cam)</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                  {submissions.length === 0 ? (
                    <tr>
                      <td colSpan="5" className="py-8 text-center text-zinc-400">
                        No students have attempted this exam yet.
                      </td>
                    </tr>
                  ) : (
                    submissions.map((sub) => (
                      <tr key={sub.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                        <td className="py-3 px-4 font-medium">{sub.student?.name}</td>
                        <td className="py-3 px-4 font-semibold">
                          {sub.score} / {sub.totalQuestions}
                        </td>
                        <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400">
                          {sub.tabSwitchCount} / {sub.multipleFaceCount || 0} / {sub.audioViolationCount} /{' '}
                          {sub.cameraOffCount}
                        </td>
                        <td className="py-3 px-4">
                          {sub.status === 'TERMINATED_CHEATING' ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900">
                              <AlertTriangle className="w-3 h-3" /> Terminated
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900">
                              <CheckCircle2 className="w-3 h-3" /> Completed
                            </span>
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <button
                            onClick={() => openReviewModal(sub)}
                            className="px-2.5 py-1 border border-zinc-300 dark:border-zinc-700 rounded-md text-[11px] font-medium hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                          >
                            Review Answers & Video
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>

      {/* ANSWER REVIEW, VIDEO PLAYER & GRADING MODAL */}
      {reviewSub && selectedExam && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl max-w-3xl w-full max-h-[88vh] flex flex-col shadow-xl">
            <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex justify-between items-center">
              <div>
                <h3 className="text-base font-semibold">Submission Review: {reviewSub.student?.name}</h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Watch recorded 5-min proctoring chunks, review answers & update score
                </p>
              </div>
              <button
                onClick={() => setReviewSub(null)}
                className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-6 flex-1">
              {/* Recorded 5-Minute Proctoring Video Chunks */}
              <div className="space-y-2">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Recorded Proctoring Video Chunks ({videoChunks.length})
                </h4>
                {videoChunks.length === 0 ? (
                  <p className="text-xs text-zinc-400 italic">No video chunks recorded for this session.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {videoChunks.map((chunk) => (
                      <div
                        key={chunk.id}
                        className="border border-zinc-200 dark:border-zinc-800 rounded-lg p-2.5 bg-zinc-50 dark:bg-zinc-950"
                      >
                        <p className="text-[11px] font-medium mb-1.5">Part {chunk.chunkIndex} (5-Min Segment)</p>
                        <video
                          controls
                          className="w-full rounded-md bg-black aspect-video"
                          src={`http://localhost:8081/api/videos/stream/${chunk.fileName}`}
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Student Written & MCQ Answers */}
              <div className="space-y-3">
                <h4 className="text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
                  Candidate Responses
                </h4>
                {(() => {
                  let parsedAnswers = {};
                  try {
                    parsedAnswers = JSON.parse(reviewSub.answersJson || '{}');
                  } catch {}

                  return selectedExam.questions.map((q, idx) => {
                    const ans = parsedAnswers[q.id] || 'Not Answered';
                    return (
                      <div
                        key={q.id}
                        className="p-4 border border-zinc-200 dark:border-zinc-800 rounded-xl bg-zinc-50 dark:bg-zinc-950 space-y-2"
                      >
                        <div className="flex justify-between items-center">
                          <span className="text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                            Q{idx + 1} • {q.questionType || 'MCQ'}
                          </span>
                          {q.questionType === 'MCQ' && (
                            <span className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                              Correct: {q.correctOption}
                            </span>
                          )}
                        </div>
                        <p className="text-sm font-medium">{q.questionText}</p>
                        <div className="p-3 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs text-zinc-800 dark:text-zinc-200 whitespace-pre-wrap">
                          <span className="font-semibold text-zinc-500 dark:text-zinc-400 block mb-1">
                            Student's Response:
                          </span>
                          {ans}
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 flex items-center justify-between rounded-b-2xl">
              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-zinc-700 dark:text-zinc-300">Final Total Score:</label>
                <input
                  type="number"
                  min="0"
                  max={reviewSub.totalQuestions}
                  value={editedScore}
                  onChange={(e) => setEditedScore(e.target.value)}
                  className="w-20 px-2.5 py-1 text-sm border border-zinc-300 dark:border-zinc-700 rounded-lg bg-white dark:bg-zinc-900"
                />
                <span className="text-xs text-zinc-500 dark:text-zinc-400">/ {reviewSub.totalQuestions}</span>
              </div>

              <button
                onClick={handleUpdateScore}
                className="px-4 py-2 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer"
              >
                Save Score
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}