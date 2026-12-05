import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, LogOut, Clock, ShieldAlert, CheckCircle2, Award, Lock } from 'lucide-react';
import api from '../api/axiosConfig';
import ThemeToggle from '../components/ThemeToggle';

export default function StudentDashboard() {
  const navigate = useNavigate();
  const user = JSON.parse(localStorage.getItem('user') || '{}');

  const [exams, setExams] = useState([]);
  const [submissions, setSubmissions] = useState([]);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [examsRes, subsRes] = await Promise.all([
        api.get('/student/exams'),
        api.get('/student/submissions'),
      ]);
      setExams(examsRes.data);
      setSubmissions(subsRes.data);
    } catch (err) {
      console.error(err);
    }
  };

  const hasAttempted = (examId) => {
    return submissions.some((sub) => sub.exam?.id === examId);
  };

  const logout = () => {
    localStorage.clear();
    navigate('/');
  };

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 transition-colors">
      {/* Navbar */}
      <header className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="font-semibold tracking-tight">
            ProctorVision <span className="text-xs font-normal text-zinc-400 ml-1">Candidate Portal</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />
          <span className="text-xs text-zinc-600 dark:text-zinc-300 font-medium">{user.name}</span>
          <button
            onClick={logout}
            className="text-xs text-zinc-500 dark:text-zinc-400 hover:text-red-600 dark:hover:text-red-400 flex items-center gap-1 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" /> Logout
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-6 space-y-8">
        {/* Available Exams Section */}
        <section>
          <div className="mb-4">
            <h2 className="text-lg font-semibold">Available Assessments</h2>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Each assessment can only be attempted once. Ensure webcam and mic are ready before starting.
            </p>
          </div>

          {exams.length === 0 ? (
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-10 text-center text-sm text-zinc-500 dark:text-zinc-400">
              No active assessments assigned right now.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {exams.map((exam) => {
                const attempted = hasAttempted(exam.id);

                return (
                  <div
                    key={exam.id}
                    className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 flex flex-col justify-between hover:border-zinc-300 dark:hover:border-zinc-700 transition"
                  >
                    <div>
                      <div className="flex justify-between items-start gap-2">
                        <h3 className="font-semibold">{exam.title}</h3>
                        <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 rounded-md font-medium shrink-0">
                          <Clock className="w-3 h-3" /> {exam.durationMinutes}m
                        </span>
                      </div>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1.5">{exam.description}</p>
                      <div className="mt-3 flex items-center gap-3 text-[11px] text-zinc-400 dark:text-zinc-500">
                        <span>{exam.questions?.length || 0} Questions</span>
                        <span>•</span>
                        <span>Single Attempt Only</span>
                      </div>
                    </div>

                    {attempted ? (
                      <button
                        disabled
                        className="mt-5 w-full py-2.5 bg-zinc-100 dark:bg-zinc-800/60 text-zinc-400 dark:text-zinc-500 border border-zinc-200 dark:border-zinc-800 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 cursor-not-allowed"
                      >
                        <Lock className="w-3.5 h-3.5" /> Already Attempted
                      </button>
                    ) : (
                      <button
                        onClick={() => navigate(`/exam/${exam.id}`)}
                        className="mt-5 w-full py-2.5 bg-zinc-900 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium rounded-lg flex items-center justify-center gap-1.5 transition cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" /> Start Proctored Exam
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Past Submissions Section */}
        <section>
          <h2 className="text-base font-semibold mb-3">Submission History</h2>
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-zinc-50 dark:bg-zinc-950 border-b border-zinc-200 dark:border-zinc-800 text-[11px] font-semibold uppercase text-zinc-500 dark:text-zinc-400">
                  <th className="py-3 px-4">Assessment</th>
                  <th className="py-3 px-4">Score</th>
                  <th className="py-3 px-4">Violations Logged</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800 text-xs">
                {submissions.length === 0 ? (
                  <tr>
                    <td colSpan="4" className="py-8 text-center text-zinc-400">
                      You haven't completed any exams yet.
                    </td>
                  </tr>
                ) : (
                  submissions.map((sub) => (
                    <tr key={sub.id} className="hover:bg-zinc-50 dark:hover:bg-zinc-800/50">
                      <td className="py-3 px-4 font-medium">{sub.exam?.title}</td>
                      <td className="py-3 px-4 font-semibold flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-zinc-400" />
                        {sub.score} / {sub.totalQuestions}
                      </td>
                      <td className="py-3 px-4 text-zinc-500 dark:text-zinc-400">
                        Tabs: {sub.tabSwitchCount} | Audio: {sub.audioViolationCount} | Cam: {sub.cameraOffCount}
                      </td>
                      <td className="py-3 px-4">
                        {sub.status === 'TERMINATED_CHEATING' ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border border-red-200 dark:border-red-900">
                            <ShieldAlert className="w-3 h-3" /> Terminated
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-900">
                            <CheckCircle2 className="w-3 h-3" /> Submitted
                          </span>
                        )}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </main>
    </div>
  );
}