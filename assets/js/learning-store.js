(() => {
  const KEY = 'momenteLearningState';
  const DAY = () => new Date().toISOString().slice(0, 10);
  const defaults = () => ({
    version: 1,
    metrics: { attempts: 0, correct: 0, exams: 0, writings: 0, listening: 0, exerciseSets: 0 },
    xp: 0,
    rewarded: { date: DAY(), ids: [] },
    rewardedChallengeDate: '',
    mistakes: [],
    activity: [],
    notes: {},
    bookmarks: [],
    vocabulary: {},
    preferences: {},
    searchHistory: [],
    examResults: [],
  });

  function read() {
    let stored;
    try {
      stored = JSON.parse(localStorage.getItem(KEY) || 'null');
    } catch {
      stored = null;
    }
    if (!stored || typeof stored !== 'object' || Array.isArray(stored)) return defaults();
    const base = defaults();
    const metrics = stored.metrics && typeof stored.metrics === 'object' ? stored.metrics : {};
    return {
      ...base,
      ...stored,
      version: 1,
      metrics: Object.fromEntries(Object.keys(base.metrics).map((key) => [
        key,
        Number.isFinite(metrics[key]) && metrics[key] >= 0 ? metrics[key] : 0,
      ])),
      xp: Number.isFinite(stored.xp) && stored.xp >= 0 ? stored.xp : 0,
      rewarded: stored.rewarded?.date === DAY() && Array.isArray(stored.rewarded.ids)
        ? stored.rewarded
        : { date: DAY(), ids: [] },
      mistakes: Array.isArray(stored.mistakes) ? stored.mistakes.slice(-1000) : [],
      activity: Array.isArray(stored.activity) ? stored.activity.slice(-1000) : [],
      notes: stored.notes && typeof stored.notes === 'object' ? stored.notes : {},
      bookmarks: Array.isArray(stored.bookmarks) ? stored.bookmarks : [],
      vocabulary: stored.vocabulary && typeof stored.vocabulary === 'object' ? stored.vocabulary : {},
      preferences: stored.preferences && typeof stored.preferences === 'object' ? stored.preferences : {},
      searchHistory: Array.isArray(stored.searchHistory) ? stored.searchHistory.slice(0, 20) : [],
      examResults: Array.isArray(stored.examResults) ? stored.examResults.slice(-50) : [],
    };
  }

  let state = read();

  function save() {
    try {
      localStorage.setItem(KEY, JSON.stringify(state));
      if (typeof CustomEvent === 'function' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent('momente-learning-update'));
      }
      return true;
    } catch (error) {
      console.error('تعذر حفظ سجل التعلم المحلي.', error);
      return false;
    }
  }

  function addActivity(kind, details = {}) {
    state.activity.push({ kind, date: DAY(), at: Date.now(), ...details });
    state.activity = state.activity.slice(-1000);
  }

  function upsertMistake(entry) {
    const key = `${entry.lessonId || ''}|${entry.category || ''}|${entry.question}`;
    let mistake = state.mistakes.find((item) => item.key === key);
    if (mistake) {
      mistake.count += 1;
      mistake.response = String(entry.response || '').slice(0, 600);
      mistake.lastSeen = new Date().toISOString();
      mistake.resolved = false;
    } else {
      mistake = {
        id: `${Date.now()}-${state.mistakes.length}`,
        key,
        lessonId: entry.lessonId || '',
        lessonTitle: entry.lessonTitle || '',
        category: entry.category || 'تدريب',
        question: String(entry.question || '').slice(0, 600),
        response: String(entry.response || '').slice(0, 600),
        answer: String(entry.answer || '').slice(0, 400),
        explanation: String(entry.explanation || '').slice(0, 600),
        count: 1,
        firstSeen: new Date().toISOString(),
        lastSeen: new Date().toISOString(),
        resolved: false,
      };
      state.mistakes.push(mistake);
      state.mistakes = state.mistakes.slice(-1000);
    }
    return mistake;
  }

  const api = {
    key: KEY,
    getState() {
      state = read();
      return state;
    },
    recordAnswer(entry) {
      state = read();
      state.metrics.attempts += 1;
      if (entry.correct) state.metrics.correct += 1;
      const lessonKey = entry.lessonId || 'unknown';
      const questionKey = `${lessonKey}|${entry.question}`;
      const firstCorrectToday = entry.correct &&
        !state.rewarded.ids.includes(questionKey);
      if (firstCorrectToday) {
        state.xp += 1;
        state.rewarded.ids.push(questionKey);
      }
      if (!entry.correct) upsertMistake(entry);
      addActivity(entry.activityKind || 'exercise', {
        lessonId: lessonKey,
        correct: Boolean(entry.correct),
        category: entry.category || 'تدريب',
      });
      let challengeXp = 0;
      const practiceToday = state.activity.filter((item) =>
        item.date === DAY() && ['exercise', 'listening', 'vocabulary-review'].includes(item.kind),
      ).length;
      if (state.rewardedChallengeDate !== DAY() && practiceToday >= 5) {
        state.xp += 5;
        state.rewardedChallengeDate = DAY();
        challengeXp = 5;
      }
      return { xpAwarded: (firstCorrectToday ? 1 : 0) + challengeXp, saved: save() };
    },
    recordExam(result) {
      state = read();
      const record = {
        date: new Date().toISOString(),
        percent: result.percent,
        correct: result.correct,
        total: result.total,
        scope: result.scope || 'all',
      };
      state.metrics.exams += 1;
      state.examResults.push(record);
      state.examResults = state.examResults.slice(-50);
      for (const mistake of result.mistakes || []) upsertMistake(mistake);
      addActivity('exam', { percent: result.percent, total: result.total });
      return save();
    },
    recordWriting() {
      state = read();
      state.metrics.writings += 1;
      addActivity('writing');
      return save();
    },
    recordListening(correct, lessonId) {
      state = read();
      state.metrics.listening += 1;
      return save();
    },
    recordExerciseSet() {
      state = read();
      state.metrics.exerciseSets += 1;
      addActivity('exercise-set');
      return save();
    },
    setNote(lessonId, note) {
      state = read();
      const value = String(note || '').trim().slice(0, 2000);
      if (value) state.notes[lessonId] = value;
      else delete state.notes[lessonId];
      return save();
    },
    toggleBookmark(lessonId) {
      state = read();
      state.bookmarks = state.bookmarks.includes(lessonId)
        ? state.bookmarks.filter((id) => id !== lessonId)
        : [...state.bookmarks, lessonId];
      return { bookmarked: state.bookmarks.includes(lessonId), saved: save() };
    },
    markMistakeReviewed(id) {
      state = read();
      const mistake = state.mistakes.find((item) => item.id === id);
      if (!mistake) return false;
      mistake.resolved = true;
      return save();
    },
    reviewVocabulary(phrase, grade) {
      state = read();
      const card = state.vocabulary[phrase] || { interval: 0, ease: 2.5, repetitions: 0 };
      const rating = Math.max(0, Math.min(3, Number(grade) || 0));
      if (rating === 0) {
        card.repetitions = 0;
        card.interval = 1 / 24;
      } else if (rating === 1) {
        card.interval = Math.max(1, card.interval * 1.2);
        card.repetitions += 1;
      } else {
        card.interval = card.repetitions === 0
          ? (rating === 3 ? 2 : 1)
          : card.interval * card.ease * (rating === 3 ? 1.3 : 1);
        card.repetitions += 1;
      }
      card.ease = Math.max(1.3, card.ease + (rating === 3 ? 0.15 : rating === 1 ? -0.15 : 0));
      card.due = Date.now() + card.interval * 24 * 60 * 60 * 1000;
      card.reviewedAt = Date.now();
      state.vocabulary[phrase] = card;
      return { ...card, saved: save() };
    },
    setPreference(name, value) {
      state = read();
      state.preferences[name] = value;
      return save();
    },
    addSearch(term) {
      state = read();
      const query = String(term || '').trim().slice(0, 100);
      if (!query) return save();
      state.searchHistory = [query, ...state.searchHistory.filter((item) => item !== query)].slice(0, 20);
      return save();
    },
    getRecommendation(course, progress) {
      state = read();
      const unresolved = state.mistakes.filter((item) => !item.resolved);
      if (unresolved.length) {
        const counts = unresolved.reduce((map, item) => {
          map.set(item.lessonId, (map.get(item.lessonId) || 0) + item.count);
          return map;
        }, new Map());
        const lessonId = [...counts].sort((a, b) => b[1] - a[1])[0][0];
        const index = course.findIndex((lesson) => lesson.id === lessonId);
        if (index >= 0) return { type: 'mistakes', lessonIndex: index, lesson: course[index], count: counts.get(lessonId) };
      }
      const completed = new Set(progress.done || []);
      const next = course.findIndex((lesson) => !completed.has(lesson.id));
      if (next >= 0) return { type: 'lesson', lessonIndex: next, lesson: course[next] };
      const due = Object.values(state.vocabulary).filter((card) => card.due <= Date.now()).length;
      return { type: 'review', due };
    },
    getDailyCount() {
      state = read();
      return state.activity.filter((item) =>
        item.date === DAY() && ['exercise', 'listening', 'vocabulary-review'].includes(item.kind),
      ).length;
    },
  };

  window.MomenteLearningStore = api;
})();
