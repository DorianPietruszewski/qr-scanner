import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Scanner, type IDetectedBarcode } from '@yudiel/react-qr-scanner';
import type { SupabaseClient } from '@supabase/supabase-js';
import './GamePage.scss';

interface GamePageProps {
  client: SupabaseClient;
  onSignOut: () => Promise<void>;
}

type GameCategory = 'init' | 'closed' | 'open' | 'quiz' | 'bonus' | 'station' | 'station_info';
type Screen = 'intro' | 'story' | 'question' | 'feedback' | 'points' | 'submitted' | 'notice' | 'error';
type StoryAction = 'start' | 'continue' | 'init' | 'station-info';

interface GameOption {
  key: string;
  text: string;
}

interface GameQuestion {
  id: string;
  position: number;
  prompt: string;
  options: GameOption[] | null;
  points: number;
  answered: boolean;
  answer_status: string | null;
}

interface GameCode {
  id: string;
  category: GameCategory;
  title: string;
  story: string | null;
  points: number;
  questions: GameQuestion[];
}

interface PreviewResponse {
  already_used: boolean;
  can_resume: boolean;
  needs_intro: boolean;
  intro_story: string | null;
  scan_id: string | null;
  status: string | null;
  code: GameCode;
}

interface StartedCode {
  scan_id?: string;
  status?: string;
  category: GameCategory;
  title: string;
  story: string | null;
  points: number;
  questions: GameQuestion[];
}

interface SubmitResponse {
  correct: boolean | null;
  points_awarded: number;
  answered: number;
  total: number;
  status: string;
}

interface AnswerFeedback {
  correct: boolean | null;
  pointsAwarded: number;
  isFinal: boolean;
}

const GamePage = ({ client, onSignOut }: GamePageProps) => {
  const [isScanning, setIsScanning] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [screen, setScreen] = useState<Screen>('intro');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [story, setStory] = useState('');
  const [storyAction, setStoryAction] = useState<StoryAction>('start');
  const [scanValue, setScanValue] = useState('');
  const [activeCode, setActiveCode] = useState<StartedCode | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(0);
  const [answer, setAnswer] = useState('');
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<AnswerFeedback | null>(null);
  const [points, setPoints] = useState(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const scanLockRef = useRef(false);
  const modalContentRef = useRef<HTMLDivElement>(null);
  const storyContentRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!showModal) {
      return;
    }

    const body = document.body;
    const html = document.documentElement;
    const previousBodyOverflow = body.style.overflow;
    const previousHtmlOverflow = html.style.overflow;

    body.style.overflow = 'hidden';
    html.style.overflow = 'hidden';

    return () => {
      body.style.overflow = previousBodyOverflow;
      html.style.overflow = previousHtmlOverflow;
    };
  }, [showModal]);

  useLayoutEffect(() => {
    if (screen === 'intro' || screen === 'story') {
      modalContentRef.current?.scrollTo(0, 0);
      storyContentRef.current?.scrollTo(0, 0);
    }
  }, [screen, story]);

  const playScanBeep = async () => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new AudioContext();
      }

      const ctx = audioContextRef.current;
      if (ctx.state === 'suspended') {
        await ctx.resume();
      }

      const now = ctx.currentTime;
      const createCheckoutBeep = (startAt: number, duration: number, volume: number) => {
        const oscillator = ctx.createOscillator();
        const gainNode = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        oscillator.type = 'triangle';
        oscillator.frequency.setValueAtTime(2350, startAt);
        oscillator.frequency.exponentialRampToValueAtTime(2050, startAt + duration);
        filter.type = 'bandpass';
        filter.frequency.setValueAtTime(2200, startAt);
        filter.Q.setValueAtTime(2.8, startAt);
        gainNode.gain.setValueAtTime(0.0001, startAt);
        gainNode.gain.exponentialRampToValueAtTime(volume, startAt + 0.004);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
        oscillator.connect(filter);
        filter.connect(gainNode);
        gainNode.connect(ctx.destination);
        oscillator.start(startAt);
        oscillator.stop(startAt + duration);
      };

      createCheckoutBeep(now, 0.055, 0.22);
      createCheckoutBeep(now + 0.085, 0.05, 0.17);
    } catch (error) {
      console.warn('Nie udało się odtworzyć dźwięku skanowania:', error);
    }
  };

  const resetModal = () => {
    setShowModal(false);
    setScreen('intro');
    setMessage('');
    setStory('');
    setStoryAction('start');
    setScanValue('');
    setActiveCode(null);
    setCurrentQuestionIndex(0);
    setAnswer('');
    setAnswerError(null);
    setFeedback(null);
    setPoints(0);
    setLoading(false);
    scanLockRef.current = false;
    setIsScanning(true);
  };

  const showError = (error: unknown) => {
    console.error('Błąd obsługi kodu gry:', error);
    const errorMessage =
      error instanceof Error
        ? error.message
        : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
          ? error.message
          : 'Nie udało się połączyć z grą. Spróbuj ponownie.';
    setMessage(errorMessage);
    setScreen('error');
  };

  const openStartedCode = (code: StartedCode) => {
    setActiveCode(code);
    setAnswer('');
    setAnswerError(null);

    if (code.category === 'init') {
      resetModal();
      return;
    }

    if (code.category === 'bonus' || code.category === 'station') {
      setPoints(code.points);
      setScreen('points');
      return;
    }

    const firstUnanswered = code.questions.findIndex((question) => !question.answered);
    if (firstUnanswered < 0) {
      throw new Error('Nie znaleziono pytania do wznowienia. Skontaktuj się z organizatorem.');
    }

    setCurrentQuestionIndex(firstUnanswered);
    setScreen('question');
  };

  const startScannedCode = async (code: string) => {
    setLoading(true);
    try {
      const { data, error } = await client.rpc('start_game_code', { p_code: code });
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error('Serwer nie zwrócił danych zeskanowanego kodu.');
      }

      const started = data as StartedCode;
      openStartedCode(started);
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  const handleScan = async (detectedCodes: IDetectedBarcode[]) => {
    const detected = detectedCodes[0];
    if (!detected || scanLockRef.current) {
      return;
    }

    scanLockRef.current = true;
    const rawCode = detected.rawValue;
    setScanValue(rawCode);
    void playScanBeep();
    setIsScanning(false);
    setShowModal(true);
    setLoading(true);

    try {
      const { data, error } = await client.rpc('preview_game_code', { p_code: rawCode });
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error('Serwer nie zwrócił danych kodu.');
      }

      const preview = data as PreviewResponse;
      if (preview.already_used) {
        setMessage('Ten kod lub inny kod z tej stacji został już wykorzystany.');
        setScreen('notice');
      } else if (preview.can_resume && preview.status === 'in_progress') {
        await startScannedCode(rawCode);
      } else if (preview.code.category === 'init') {
        setStory(preview.code.story ?? '');
        setStoryAction('init');
        setScreen('story');
      } else if (preview.code.category === 'station_info') {
        setActiveCode(preview.code);
        if (preview.needs_intro) {
          setStory(preview.intro_story ?? '');
          setScreen('intro');
        } else {
          setStory(preview.code.story ?? '');
          setStoryAction('station-info');
          setScreen('story');
        }
      } else if (preview.needs_intro) {
        setStory(preview.intro_story ?? '');
        setScreen('intro');
      } else if (preview.code.story?.trim()) {
        setStory(preview.code.story);
        setStoryAction('start');
        setScreen('story');
      } else {
        await startScannedCode(rawCode);
      }
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  const continueFromStory = async () => {
    if (storyAction === 'station-info') {
      resetModal();
      return;
    }
    if (storyAction === 'init') {
      await startScannedCode(scanValue);
      return;
    }
    if (storyAction === 'continue' && activeCode) {
      openStartedCode(activeCode);
      return;
    }
    await startScannedCode(scanValue);
  };

  const continueFromIntro = async () => {
    setLoading(true);
    try {
      if (activeCode?.category === 'station_info') {
        const { error } = await client.rpc('mark_game_intro_seen');
        if (error) {
          throw error;
        }
        setStory(activeCode.story ?? '');
        setStoryAction('station-info');
        setScreen('story');
        return;
      }

      const { data, error } = await client.rpc('start_game_code', { p_code: scanValue });
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error('Serwer nie zwrócił danych zeskanowanego kodu.');
      }

      const started = data as StartedCode;
      setActiveCode(started);
      if (started.story?.trim()) {
        setStory(started.story);
        setStoryAction('continue');
        setScreen('story');
      } else {
        openStartedCode(started);
      }
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  const submitAnswer = async () => {
    const question = activeCode?.questions[currentQuestionIndex];
    if (!activeCode?.scan_id || !question) {
      showError(new Error('Brakuje aktywnego pytania. Zeskanuj kod ponownie, aby wznowić.'));
      return;
    }

    if (!answer.trim()) {
      setAnswerError('Wpisz lub wybierz odpowiedź.');
      return;
    }

    setLoading(true);
    setAnswerError(null);

    try {
      const { data, error } = await client.rpc('submit_game_answer', {
        p_scan_id: activeCode.scan_id,
        p_question_id: question.id,
        p_answer: answer.trim(),
      });
      if (error) {
        throw error;
      }
      if (!data) {
        throw new Error('Serwer nie zwrócił wyniku odpowiedzi.');
      }

      const result = data as SubmitResponse;
      const updatedQuestions = activeCode.questions.map((item, index) =>
        index === currentQuestionIndex
          ? { ...item, answered: true, answer_status: result.correct === null ? 'submitted' : result.correct ? 'correct' : 'incorrect' }
          : item
      );
      const nextQuestionIndex = updatedQuestions.findIndex(
        (item, index) => index > currentQuestionIndex && !item.answered
      );
      const updatedCode = { ...activeCode, questions: updatedQuestions, status: result.status };

      setActiveCode(updatedCode);
      setAnswer('');

      if (question.options === null && nextQuestionIndex < 0) {
        setScreen('submitted');
      } else {
        setFeedback({
          correct: result.correct,
          pointsAwarded: result.points_awarded,
          isFinal: nextQuestionIndex < 0,
        });
        if (nextQuestionIndex >= 0) {
          setCurrentQuestionIndex(nextQuestionIndex);
        }
        setScreen('feedback');
      }
    } catch (error) {
      showError(error);
    } finally {
      setLoading(false);
    }
  };

  const handleError = (error: unknown) => {
    console.error('Błąd skanera QR:', error);
  };

  const currentQuestion = activeCode?.questions[currentQuestionIndex];
  const title = screen === 'intro'
    ? 'Rekrutacja pomocników'
    : screen === 'question'
      ? 'Zadanie'
      : screen === 'points'
        ? 'Punkty zdobyte!'
        : screen === 'submitted'
          ? 'Odpowiedź wysłana'
          : screen === 'error'
            ? 'Nie udało się wykonać akcji'
            : screen === 'notice'
              ? 'Informacja'
              : activeCode?.title || 'Historia';

  const renderStory = (value: string) => value
    .split(/(\*\*[^*]+\*\*)/g)
    .map((part, index) => part.startsWith('**') && part.endsWith('**')
      ? <strong key={index}>{part.slice(2, -2)}</strong>
      : part);

  const formatPoints = (value: number) => {
    const lastTwoDigits = value % 100;
    const lastDigit = value % 10;
    const unit = value === 1
      ? 'punkt'
      : lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 12 || lastTwoDigits > 14)
        ? 'punkty'
        : 'punktów';

    return `${value} ${unit}`;
  };

  return (
    <div className="game-page">
      <div className="scanner-header">
        <div className="scanner-logo">Weeikołajki</div>
        <div className="header-buttons">
          <button
            onClick={onSignOut}
            type="button"
            className="user-icon"
            aria-label="Wyloguj się"
            title="Wyloguj się"
          >
            Wyloguj
          </button>
        </div>
      </div>

      {isScanning && (
        <div className="scanner-fullscreen">
          <Scanner
            onScan={handleScan}
            onError={handleError}
            components={{ finder: true, torch: true, zoom: false }}
            styles={{
              container: { width: '100%', height: '100%' },
              video: { objectFit: 'cover' },
            }}
          >
            <div className="scanner-outside-blur" aria-hidden="true" />
          </Scanner>
        </div>
      )}

      {showModal && (
        <div className="modal-overlay" onClick={() => { if (!loading) resetModal(); }}>
          <div
            className={`modal-content ${screen === 'question' ? 'question-modal' : ''}`}
            ref={modalContentRef}
            onClick={(event) => event.stopPropagation()}
          >
            <button className="modal-close" onClick={resetModal} disabled={loading} aria-label="Zamknij">
              ×
            </button>

            {loading ? (
              <>
                <h2>Sprawdzanie kodu...</h2>
                <div className="loading-spinner" />
              </>
            ) : (
              <>
                <h2>{title}</h2>

                {screen === 'intro' && (
                  <>
                    <div className="modal-data story-data" key={story} ref={storyContentRef}>
                      <p className="story-text">{renderStory(story)}</p>
                    </div>
                    <button className="modal-button" onClick={continueFromIntro}>Kontynuuj</button>
                  </>
                )}

                {screen === 'story' && (
                  <>
                    <div className="modal-data story-data" key={story} ref={storyContentRef}>
                      <p className="story-text">{renderStory(story)}</p>
                    </div>
                    <button className="modal-button" onClick={continueFromStory}>
                      {storyAction === 'init'
                        ? 'Rozpocznij grę'
                        : storyAction === 'station-info'
                          ? 'Wróć do skanera'
                          : 'Kontynuuj'}
                    </button>
                  </>
                )}

                {screen === 'question' && activeCode && currentQuestion && (
                  <>
                    <div className="question-progress">
                      <p className="question-step-label">
                        Pytanie {currentQuestionIndex + 1} z {activeCode.questions.length}
                      </p>
                      <div className="question-steps" aria-hidden="true">
                        {activeCode.questions.map((question, index) => (
                          <span
                            key={question.id}
                            className={`question-step ${index === currentQuestionIndex ? 'active' : ''} ${question.answered ? 'completed' : ''}`}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="modal-data question-box">
                      <p>{currentQuestion.prompt}</p>
                    </div>
                    {currentQuestion.options !== null && (
                      <p className="points-info">
                        Za poprawną odpowiedź: <strong>{formatPoints(currentQuestion.points)}</strong>
                      </p>
                    )}
                    {currentQuestion.options === null && (
                      <p className="points-info">
                        Odpowiedź zostanie sprawdzona przez organizatora.
                      </p>
                    )}
                    <div className="answer-form">
                      {currentQuestion.options !== null ? (
                        <div className="answer-options">
                          {currentQuestion.options.map((option) => (
                            <button
                              key={option.key}
                              type="button"
                              className={`answer-option ${answer === option.key ? 'selected' : ''}`}
                              onClick={() => {
                                setAnswer(option.key);
                                setAnswerError(null);
                              }}
                            >
                              <strong>{option.key}</strong>
                              <span>{option.text}</span>
                            </button>
                          ))}
                        </div>
                      ) : (
                        <textarea
                          value={answer}
                          onChange={(event) => {
                            setAnswer(event.target.value);
                            setAnswerError(null);
                          }}
                          placeholder="Wpisz odpowiedź"
                          className="answer-input"
                          rows={3}
                        />
                      )}
                      {answerError && <p className="answer-error">{answerError}</p>}
                      <button className="answer-submit" onClick={submitAnswer}>
                        Wyślij odpowiedź
                      </button>
                    </div>
                  </>
                )}

                {screen === 'feedback' && feedback && (
                  <>
                    <div className="modal-data">
                      {feedback.correct === null ? (
                        <p className="feedback-message">Odpowiedź została zapisana.</p>
                      ) : feedback.correct ? (
                        <>
                          <p className="points-text">Poprawna odpowiedź!</p>
                          {feedback.pointsAwarded > 0 && (
                            <p className="points-value">+{formatPoints(feedback.pointsAwarded)}</p>
                          )}
                        </>
                      ) : (
                        <p className="feedback-message">Błędna odpowiedź — za to pytanie nie przyznano punktów.</p>
                      )}
                      {feedback.correct !== null && (
                        <p className="feedback-message">Odpowiedź na to pytanie została zapisana.</p>
                      )}
                    </div>
                    <button className="modal-button" onClick={feedback.isFinal ? resetModal : () => setScreen('question')}>
                      {feedback.isFinal ? 'Skanuj ponownie' : 'Następne pytanie'}
                    </button>
                  </>
                )}

                {screen === 'points' && (
                  <>
                    <div className="modal-data">
                      <p className="points-text">Zdobyłeś:</p>
                      <p className="points-value">{formatPoints(points)}</p>
                    </div>
                    <button className="modal-button" onClick={resetModal}>Skanuj ponownie</button>
                  </>
                )}

                {screen === 'submitted' && (
                  <>
                    <div className="modal-data">
                      <p className="feedback-message">
                        Odpowiedź została zapisana i czeka na sprawdzenie przez organizatora.
                      </p>
                    </div>
                    <button className="modal-button" onClick={resetModal}>Skanuj ponownie</button>
                  </>
                )}

                {screen === 'notice' && (
                  <>
                    <div className="modal-data">
                      <p className="feedback-message">{message}</p>
                    </div>
                    <button className="modal-button" onClick={resetModal}>Skanuj ponownie</button>
                  </>
                )}

                {screen === 'error' && (
                  <>
                    <div className="modal-data" role="alert">
                      <p className="feedback-message">{message}</p>
                    </div>
                    <button className="modal-button" onClick={resetModal}>Wróć do skanera</button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default GamePage;
