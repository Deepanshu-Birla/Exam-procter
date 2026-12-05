import { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Camera, Mic, AlertTriangle, Clock, ShieldCheck, Send, Maximize, Users } from 'lucide-react';
import * as tf from '@tensorflow/tfjs';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import api from '../api/axiosConfig';
import ThemeToggle from '../components/ThemeToggle';

export default function ExamRoom() {
  const { examId } = useParams();
  const navigate = useNavigate();

  const [exam, setExam] = useState(null);
  const [answers, setAnswers] = useState({});
  const [currentIdx, setCurrentIdx] = useState(0);
  const [timeLeft, setTimeLeft] = useState(0);

  const [permissionsGranted, setPermissionsGranted] = useState(false);
  const [isLoadingAI, setIsLoadingAI] = useState(false);
  const [permissionError, setPermissionError] = useState('');
  const [audioLevel, setAudioLevel] = useState(0);
  const [warningBanner, setWarningBanner] = useState('');
  const [strictAlertModal, setStrictAlertModal] = useState(false);
  const [detectedPeople, setDetectedPeople] = useState(1);

  // Mutable counters
  const tabSwitchesRef = useRef(0);
  const audioViolationsRef = useRef(0);
  const cameraDropsRef = useRef(0);
  const multipleFacesRef = useRef(0);
  const answersRef = useRef({});
  const isSubmittingRef = useRef(false);
  const mediaRecorderRef = useRef(null);
  const chunkIndexRef = useRef(1);

  // UI display states
  const [tabSwitches, setTabSwitches] = useState(0);
  const [audioViolations, setAudioViolations] = useState(0);
  const [cameraDrops, setCameraDrops] = useState(0);
  const [multipleFaces, setMultipleFaces] = useState(0);

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const audioContextRef = useRef(null);
  const aiModelRef = useRef(null);

  useEffect(() => {
    const loadExam = async () => {
      try {
        const { data } = await api.get(`/student/exams/${examId}`);
        setExam(data);
        setTimeLeft(data.durationMinutes * 60);
      } catch (err) {
        alert(err.response?.data || 'You have already attempted this exam or it is unavailable.');
        navigate('/student');
      }
    };
    loadExam();
  }, [examId, navigate]);

  const enterFullscreen = async () => {
    try {
      const elem = document.documentElement;
      if (elem.requestFullscreen) {
        await elem.requestFullscreen();
      } else if (elem.webkitRequestFullscreen) {
        await elem.webkitRequestFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen request blocked:', err);
    }
  };

  const uploadVideoBlob = async (blob, index) => {
  if (!blob || blob.size === 0) return;
  const formData = new FormData();
  formData.append('file', blob, `chunk_${index}.webm`);
  formData.append('examId', examId);
  formData.append('chunkIndex', index);

  try {
    await api.post('/videos/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  } catch (err) {
    console.error('Chunk upload failed:', err);
  }
};

  const startChunkRecording = (stream) => {
    const recordNextSegment = () => {
      if (isSubmittingRef.current || !stream.active) return;

      const recorder = new MediaRecorder(stream, { mimeType: 'video/webm' });
      mediaRecorderRef.current = recorder;
      const chunks = [];

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) chunks.push(e.data);
      };

      recorder.onstop = async () => {
        const fullBlob = new Blob(chunks, { type: 'video/webm' });
        const currentChunkNum = chunkIndexRef.current;
        chunkIndexRef.current += 1;
        await uploadVideoBlob(fullBlob, currentChunkNum);

        // Start next 5-minute chunk automatically if exam is still running
        if (!isSubmittingRef.current && stream.active) {
          recordNextSegment();
        }
      };

      recorder.start();

      // Stop after 5 minutes (300,000 ms) so each file is a standalone playable 5-min video
      setTimeout(() => {
        if (recorder.state === 'recording') {
          recorder.stop();
        }
      }, 5 * 60 * 1000);
    };

    recordNextSegment();
  };

  const startProctoring = async () => {
    setPermissionError('');
    setIsLoadingAI(true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 320, height: 240 },
        audio: true,
      });

      // Load TensorFlow COCO-SSD model for person detection
      await tf.ready();
      aiModelRef.current = await cocoSsd.load();

      await enterFullscreen();

      streamRef.current = stream;
      startChunkRecording(stream);
      setPermissionsGranted(true);
      setIsLoadingAI(false);

      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 100);

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.onended = () => handleCameraDrop();
        videoTrack.onmute = () => handleCameraDrop();
      }

      // Microphone Audio Monitor
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      audioContextRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 256;
      source.connect(analyser);

      const dataArray = new Uint8Array(analyser.frequencyBinCount);
      let lastAudioAlertTime = 0;

      const checkAudio = () => {
        if (isSubmittingRef.current) return;
        analyser.getByteFrequencyData(dataArray);
        const avg = dataArray.reduce((a, b) => a + b, 0) / dataArray.length;
        setAudioLevel(Math.min(100, Math.round(avg * 1.5)));

        if (avg > 45 && Date.now() - lastAudioAlertTime > 4000) {
          lastAudioAlertTime = Date.now();
          audioViolationsRef.current += 1;
          setAudioViolations(audioViolationsRef.current);
          triggerWarning('High background noise / speaking detected via microphone!');
        }
        requestAnimationFrame(checkAudio);
      };
      checkAudio();
    } catch (err) {
      setIsLoadingAI(false);
      setPermissionError(
        'Camera, Microphone, and AI Proctoring initialization failed. Please allow permissions and check internet.'
      );
    }
  };

  // AI Multiple Person Detection Loop (Runs every 2.5 seconds)
  useEffect(() => {
    if (!permissionsGranted || !aiModelRef.current) return;

    const detectInterval = setInterval(async () => {
      if (isSubmittingRef.current || !videoRef.current || videoRef.current.readyState !== 4) return;

      try {
        const predictions = await aiModelRef.current.detect(videoRef.current);
        const persons = predictions.filter((p) => p.class === 'person' && p.score > 0.55);
        setDetectedPeople(persons.length);

        if (persons.length >= 2) {
          multipleFacesRef.current += 1;
          setMultipleFaces(multipleFacesRef.current);

          if (multipleFacesRef.current >= 2) {
            submitExam('TERMINATED_CHEATING');
          } else {
            triggerWarning(
              `ALERT (${multipleFacesRef.current}/2): ${persons.length} people detected in camera frame! Only candidate is allowed.`
            );
          }
        } else if (persons.length === 0) {
          triggerWarning('Warning: No person detected in front of camera! Stay visible in the frame.');
        }
      } catch (err) {
        console.error('AI Detection error:', err);
      }
    }, 2500);

    return () => clearInterval(detectInterval);
  }, [permissionsGranted]);

  const handleCameraDrop = () => {
    if (isSubmittingRef.current) return;
    cameraDropsRef.current += 1;
    setCameraDrops(cameraDropsRef.current);
    triggerWarning('Webcam feed interrupted or turned off!');
  };

  const triggerWarning = (msg) => {
    setWarningBanner(msg);
    setTimeout(() => setWarningBanner(''), 4000);
  };

  // Tab-Switch & Fullscreen Exit Detection
  useEffect(() => {
    if (!permissionsGranted) return;

    const handleViolation = () => {
      if (isSubmittingRef.current) return;

      tabSwitchesRef.current += 1;
      setTabSwitches(tabSwitchesRef.current);

      if (tabSwitchesRef.current === 1) {
        setStrictAlertModal(true);
      } else if (tabSwitchesRef.current >= 2) {
        submitExam('TERMINATED_CHEATING');
      }
    };

    const handleVisibilityChange = () => {
      if (document.hidden) handleViolation();
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement && !isSubmittingRef.current) handleViolation();
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    document.addEventListener('fullscreenchange', handleFullscreenChange);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [permissionsGranted]);

  // Countdown Timer
  useEffect(() => {
    if (!permissionsGranted || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          submitExam('COMPLETED');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [permissionsGranted, timeLeft]);

  // Cleanup on Unmount
  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, []);

  const handleSelectOption = (questionId, option) => {
    const updated = { ...answersRef.current, [questionId]: option };
    answersRef.current = updated;
    setAnswers(updated);
  };

  const submitExam = async (finalStatus = 'COMPLETED') => {
    if (isSubmittingRef.current) return;
    isSubmittingRef.current = true;

    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    setStrictAlertModal(false);

    try {
      await api.post('/student/submit', {
        examId: Number(examId),
        answers: answersRef.current,
        tabSwitchCount: tabSwitchesRef.current,
        audioViolationCount: audioViolationsRef.current,
        cameraOffCount: cameraDropsRef.current,
        multipleFaceCount: multipleFacesRef.current,
        status: finalStatus,
      });

      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
      if (document.fullscreenElement) {
        await document.exitFullscreen().catch(() => {});
      }

      if (finalStatus === 'TERMINATED_CHEATING') {
        alert('CHEATING DETECTED: Proctoring rules violated (Multiple people / Tab switch). You have been removed from the test!');
      }
      navigate('/student');
    } catch (err) {
      isSubmittingRef.current = false;
      alert('Submission failed. Please try again.');
    }
  };

  const acknowledgeWarningAndResume = async () => {
    setStrictAlertModal(false);
    await enterFullscreen();
  };

  const formatTime = (secs) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  if (!exam) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 flex items-center justify-center text-sm text-zinc-500 dark:text-zinc-400">
        Loading assessment...
      </div>
    );
  }

  // Pre-Exam Permission Gate Screen
  if (!permissionsGranted) {
    return (
      <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex items-center justify-center p-4 relative transition-colors">
        <div className="absolute top-5 right-5">
          <ThemeToggle />
        </div>

        <div className="max-w-md w-full bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-8 shadow-sm">
          <div className="p-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 rounded-lg w-fit mb-4">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <h1 className="text-lg font-semibold">{exam.title}</h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">{exam.description}</p>

          <div className="mt-5 p-4 bg-zinc-50 dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 rounded-lg space-y-2 text-xs text-zinc-600 dark:text-zinc-400">
            <p className="font-semibold text-zinc-800 dark:text-zinc-200">AI Proctoring Rules:</p>
            <ul className="list-disc pl-4 space-y-1">
              <li>As soon as the test begins, the screen will automatically switch to <strong>Fullscreen</strong> mode.</li>
              <li><strong>AI Multi-Person Detection:</strong> Only you should be visible in the camera frame. If two or more people are detected, the test will be immediately terminated upon the second violation.</li>
              <li><strong>Tab Switch:</strong> You will receive only one warning. If you switch tabs again, you will be immediately disqualified from the test!</li>
            </ul>
          </div>

          {permissionError && (
            <div className="mt-4 p-3 bg-red-50 dark:bg-red-950/60 border border-red-200 dark:border-red-900 text-red-700 dark:text-red-400 text-xs rounded-lg">
              {permissionError}
            </div>
          )}

          <div className="mt-6 flex gap-3">
            <button
              onClick={() => navigate('/student')}
              disabled={isLoadingAI}
              className="flex-1 py-2.5 border border-zinc-300 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 text-xs font-medium rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              onClick={startProctoring}
              disabled={isLoadingAI}
              className="flex-1 py-2.5 bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 text-xs font-medium rounded-lg hover:bg-zinc-800 dark:hover:bg-zinc-200 cursor-pointer disabled:opacity-60"
            >
              {isLoadingAI ? 'Initializing AI Proctor...' : 'Enable Camera & Start'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  const currentQuestion = exam.questions[currentIdx];

  return (
    <div className="min-h-screen bg-zinc-50 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 flex flex-col relative select-none transition-colors">
      {/* STRICT 1ST STRIKE WARNING MODAL */}
      {strictAlertModal && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-zinc-900 border-2 border-red-600 rounded-2xl max-w-md w-full p-6 text-center shadow-2xl">
            <div className="w-12 h-12 rounded-full bg-red-100 dark:bg-red-950 text-red-600 dark:text-red-400 flex items-center justify-center mx-auto mb-4">
              <AlertTriangle className="w-6 h-6" />
            </div>
            <h2 className="text-lg font-bold">FINAL WARNING (1 / 1)</h2>
            <p className="text-sm text-zinc-700 dark:text-zinc-300 mt-2 leading-relaxed">
              Tumne tab switch kiya ya fullscreen mode exit kiya hai! <br />
              <span className="font-semibold text-red-600 dark:text-red-400">
                Ab agar dobara tab change kiya toh tumhe seedha test se OUT kar diya jayega!
              </span>
            </p>
            <button
              onClick={acknowledgeWarningAndResume}
              className="mt-6 w-full py-2.5 bg-red-600 hover:bg-red-700 text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-2 cursor-pointer"
            >
              <Maximize className="w-4 h-4" /> Return to Fullscreen & Continue Test
            </button>
          </div>
        </div>
      )}

      {/* Top Bar */}
      <header className="bg-white dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800 px-6 py-3 flex items-center justify-between">
        <div>
          <h1 className="text-sm font-semibold">{exam.title}</h1>
          <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
            Question {currentIdx + 1} of {exam.questions.length}
          </p>
        </div>

        <div className="flex items-center gap-3">
          <ThemeToggle />

          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-zinc-100 dark:bg-zinc-800 rounded-lg text-xs font-mono font-semibold">
            <Clock className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
            {formatTime(timeLeft)}
          </div>

          <button
            onClick={() => submitExam('COMPLETED')}
            className="px-4 py-1.5 bg-zinc-900 dark:bg-white hover:bg-zinc-800 dark:hover:bg-zinc-200 text-white dark:text-zinc-900 text-xs font-medium rounded-lg flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3 h-3" /> Submit Exam
          </button>
        </div>
      </header>

      {/* Live Warning Banner (Multiple people / Audio / Camera) */}
      {warningBanner && (
        <div className="bg-red-600 text-white px-6 py-2.5 text-xs font-medium flex items-center justify-center gap-2 animate-pulse">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{warningBanner}</span>
        </div>
      )}

      {/* Main Split Workspace */}
      <div className="flex-1 max-w-6xl w-full mx-auto p-6 grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Columns: Question Area */}
        <div className="lg:col-span-2 flex flex-col justify-between bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-6">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Question {currentIdx + 1}
            </span>
            <h2 className="text-base font-medium mt-2 leading-relaxed">{currentQuestion?.questionText}</h2>

            {currentQuestion?.questionType === 'SUBJECTIVE' ? (
              <div className="mt-6">
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-2">
                  Write your detailed answer below:
                </label>
                <textarea
                  rows={8}
                  placeholder="Type your subjective answer here..."
                  className="w-full p-3.5 rounded-lg bg-white dark:bg-zinc-950 border border-zinc-300 dark:border-zinc-700 focus:outline-none focus:border-zinc-900 dark:focus:border-zinc-400 text-sm leading-relaxed"
                  value={answers[currentQuestion?.id] || ''}
                  onChange={(e) => handleSelectOption(currentQuestion.id, e.target.value)}
                />
              </div>
            ) : (
              <div className="mt-6 space-y-3">
                {['A', 'B', 'C', 'D'].map((opt) => {
                  const optionText = currentQuestion?.[`option${opt}`];
                  const isSelected = answers[currentQuestion?.id] === opt;

                  return (
                    <button
                      key={opt}
                      onClick={() => handleSelectOption(currentQuestion.id, opt)}
                      className={`w-full text-left p-3.5 rounded-lg border text-sm transition flex items-center gap-3 cursor-pointer ${
                        isSelected
                          ? 'border-zinc-900 dark:border-white bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                          : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 bg-white dark:bg-zinc-950 text-zinc-800 dark:text-zinc-200'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-md flex items-center justify-center text-xs font-semibold ${
                          isSelected
                            ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-white'
                            : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300'
                        }`}
                      >
                        {opt}
                      </span>
                      <span>{optionText}</span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Navigation Footer */}
          <div className="mt-8 pt-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-between items-center">
            <button
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => i - 1)}
              className="px-4 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 disabled:opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Previous
            </button>

            <div className="flex gap-1.5 flex-wrap justify-center">
              {exam.questions.map((q, i) => (
                <button
                  key={q.id}
                  onClick={() => setCurrentIdx(i)}
                  className={`w-7 h-7 rounded-md text-xs font-medium cursor-pointer ${
                    i === currentIdx
                      ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900'
                      : answers[q.id]
                      ? 'bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                      : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                  }`}
                >
                  {i + 1}
                </button>
              ))}
            </div>

            <button
              disabled={currentIdx === exam.questions.length - 1}
              onClick={() => setCurrentIdx((i) => i + 1)}
              className="px-4 py-2 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-700 dark:text-zinc-300 disabled:opacity-40 hover:bg-zinc-50 dark:hover:bg-zinc-800 cursor-pointer"
            >
              Next
            </button>
          </div>
        </div>

        {/* Right Column: Live Proctoring Monitor */}
        <div className="space-y-4">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <Camera className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" /> AI Proctoring
              </span>
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${
                  detectedPeople === 1
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900'
                    : 'bg-red-50 dark:bg-red-950/60 text-red-700 dark:text-red-400 border-red-200 dark:border-red-900'
                }`}
              >
                <Users className="w-3 h-3" /> {detectedPeople} {detectedPeople === 1 ? 'Person' : 'People'}
              </span>
            </div>

            <div
              className={`aspect-video bg-zinc-950 rounded-lg overflow-hidden relative border-2 ${
                detectedPeople >= 2 ? 'border-red-600' : 'border-transparent'
              }`}
            >
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className="w-full h-full object-cover scale-x-[-1]"
              />
            </div>

            {/* Microphone Audio Meter */}
            <div className="mt-4">
              <div className="flex justify-between items-center text-[11px] text-zinc-500 dark:text-zinc-400 mb-1">
                <span className="flex items-center gap-1">
                  <Mic className="w-3 h-3" /> Microphone Input
                </span>
                <span>{audioLevel > 45 ? 'High Noise!' : 'Normal'}</span>
              </div>
              <div className="w-full h-2 bg-zinc-100 dark:bg-zinc-800 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-150 ${
                    audioLevel > 45 ? 'bg-red-500' : 'bg-emerald-500'
                  }`}
                  style={{ width: `${audioLevel}%` }}
                />
              </div>
            </div>
          </div>

          {/* Violation Counters Card */}
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-4 space-y-2.5">
            <h3 className="text-xs font-semibold">Session Integrity Logs</h3>
            <div className="flex justify-between text-xs py-1.5 border-b border-zinc-100 dark:border-zinc-800">
              <span className="text-zinc-500 dark:text-zinc-400">Multiple People Alerts</span>
              <span className={`font-semibold ${multipleFaces > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                {multipleFaces} / 2 Max
              </span>
            </div>
            <div className="flex justify-between text-xs py-1.5 border-b border-zinc-100 dark:border-zinc-800">
              <span className="text-zinc-500 dark:text-zinc-400">Tab / Fullscreen Violations</span>
              <span className={`font-semibold ${tabSwitches > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                {tabSwitches} / 1 Allowed
              </span>
            </div>
            <div className="flex justify-between text-xs py-1.5 border-b border-zinc-100 dark:border-zinc-800">
              <span className="text-zinc-500 dark:text-zinc-400">Audio Alerts</span>
              <span className={`font-semibold ${audioViolations > 0 ? 'text-amber-600 dark:text-amber-400' : ''}`}>
                {audioViolations}
              </span>
            </div>
            <div className="flex justify-between text-xs py-1">
              <span className="text-zinc-500 dark:text-zinc-400">Camera Interruptions</span>
              <span className={`font-semibold ${cameraDrops > 0 ? 'text-red-600 dark:text-red-400' : ''}`}>
                {cameraDrops}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}