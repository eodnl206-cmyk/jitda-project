(() => {
  if (window.location.protocol === 'file:') {
    const notice = document.querySelector('#localRunNotice');
    const studentApp = document.querySelector('#studentApp');
    const teacherSetup = document.querySelector('#teacherSetup');
    if (notice) notice.hidden = false;
    if (studentApp) studentApp.hidden = true;
    if (teacherSetup) teacherSetup.hidden = true;
    return;
  }

  const SESSION_SECONDS = 10 * 60;
  const MAX_STUDENT_NUMBER = 50;
  const fields = {
    studentNumber: document.querySelector('#studentNumber'),
    title: document.querySelector('#bookTitle'),
    author: document.querySelector('#bookAuthor'),
    publisher: document.querySelector('#bookPublisher'),
    review: document.querySelector('#bookReview')
  };
  const steps = [...document.querySelectorAll('[data-step-indicator]')];
  const screens = [...document.querySelectorAll('.screen')];
  const errors = {
    studentNumber: '학생 번호는 1부터 50 사이의 숫자로 입력해 주세요.',
    title: '책 제목을 적어 주세요.',
    author: '작가 이름을 적어 주세요.',
    publisher: '출판사 이름을 적어 주세요.',
    review: '독서록을 150자 이상 적어 주세요.'
  };
  let secondsLeft = SESSION_SECONDS;
  let timerStarted = false;
  let timerInterval = null;
  let activeStep = 1;
  let answers = [];
  let questionIndex = 0;
  let ended = false;
  let checkingBook = false;
  let checkingReview = false;
  let submitting = false;
  let flowHighlights = [];
  let checkingSkipPassword = false;
  let skipPasswordMisses = 0;
  let focusAlertShown = false;

  const questions = [
    { title: '등장인물', prompt: '이 책에서 가장 기억에 남는 인물은 누구인가요? 그 인물의 어떤 점이 기억에 남았나요?' },
    { title: '기억에 남는 장면', prompt: '이야기에서 기억에 남는 장면은 무엇인가요? 그때 어떤 일이 있었나요?' },
    { title: '느낌과 생각', prompt: '책을 다 읽고 어떤 기분이 들었나요? 책이 전하고 싶은 생각은 무엇이라고 느꼈나요?' }
  ];

  const reviewHelpSteps = [
    {
      title: '1. 이 책을 읽고 느낀 점',
      question: '책을 다 읽은 뒤 어떤 기분이나 생각이 들었나요? 가장 먼저 떠오른 느낌을 골라 보세요.',
      starter: '“나는 이 책을 읽고 ______한 기분이 들었다.”'
    },
    {
      title: '2. 그렇게 느낀 이유와 책 속 장면',
      question: '그 느낌이 든 까닭은 무엇인가요? 그렇게 생각하게 된 인물이나 장면을 떠올려 설명해 보세요.',
      starter: '“왜냐하면 ______ 장면에서 ______한 일이 있었기 때문이다.”'
    },
    {
      title: '3. 나의 경험이나 내가 할 행동',
      question: '책 속 상황과 비슷한 경험이 있나요? 없다면 내가 그 인물과 같은 상황에 놓였을 때 어떻게 할지 생각해 보세요.',
      starter: '“나도 ______한 경험이 있다.” 또는 “내가 그 인물이라면 ______했을 것 같다.”'
    },
    {
      title: '4. 앞으로의 나의 다짐',
      question: '3번에서 떠올린 비슷한 경험이나 책 속 상황이 앞으로 다시 생긴다면, 어떤 마음가짐으로 행동하고 싶나요?',
      starter: '“앞으로 비슷한 일이 생기면 나는 ______한 마음으로 ______하겠다.”'
    }
  ];
  let reviewHelpIndex = 0;

  const setScreen = (id) => {
    if (ended) return;
    screens.forEach((screen) => {
      const active = screen.id === id;
      screen.hidden = !active;
      screen.classList.toggle('active', active);
    });
    activeStep = id === 'screen1' ? 1 : id === 'screen2' ? 2 : 3;
    steps.forEach((item, index) => {
      item.classList.toggle('active', index + 1 === activeStep);
      item.classList.toggle('done', index + 1 < activeStep);
    });
    document.querySelector('#stepCount').textContent = `${activeStep} / 3`;
    document.querySelector('#progressFill').style.width = `${[12, 58, 100][activeStep - 1]}%`;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  function moveToChatStep() {
    document.querySelector('#chatThread').innerHTML = '';
    questionIndex = 0;
    answers = [];
    setScreen('screen3');
    showQuestion();
  }

  function renderReviewHelp() {
    const step = reviewHelpSteps[reviewHelpIndex];
    document.querySelector('#reviewHelpProgress').textContent = `${reviewHelpIndex + 1} / ${reviewHelpSteps.length}`;
    document.querySelector('#reviewHelpTrack').style.width = `${((reviewHelpIndex + 1) / reviewHelpSteps.length) * 100}%`;
    document.querySelector('#reviewHelpTitle').textContent = step.title;
    document.querySelector('#reviewHelpQuestion').textContent = step.question;
    document.querySelector('#reviewHelpStarter').textContent = step.starter;
    const back = document.querySelector('#reviewHelpBack');
    back.disabled = reviewHelpIndex === 0;
    const next = document.querySelector('#reviewHelpNext');
    next.innerHTML = reviewHelpIndex === reviewHelpSteps.length - 1
      ? '독서록에 써 볼게요 <span aria-hidden="true">✓</span>'
      : '다음 생각 <span aria-hidden="true">→</span>';
  }

  document.querySelector('#openReviewHelp').addEventListener('click', () => {
    const panel = document.querySelector('#reviewHelpPanel');
    const willOpen = panel.hidden;
    panel.hidden = !willOpen;
    document.querySelector('#openReviewHelp').setAttribute('aria-expanded', String(willOpen));
    if (willOpen) {
      reviewHelpIndex = 0;
      renderReviewHelp();
      panel.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }
  });

  document.querySelector('#reviewHelpBack').addEventListener('click', () => {
    if (reviewHelpIndex === 0) return;
    reviewHelpIndex -= 1;
    renderReviewHelp();
  });

  document.querySelector('#reviewHelpNext').addEventListener('click', () => {
    if (reviewHelpIndex < reviewHelpSteps.length - 1) {
      reviewHelpIndex += 1;
      renderReviewHelp();
      return;
    }
    document.querySelector('#reviewHelpPanel').hidden = true;
    document.querySelector('#openReviewHelp').setAttribute('aria-expanded', 'false');
    document.querySelector('#bookReview').focus();
  });

  function renderTimer() {
    const minutes = Math.floor(secondsLeft / 60).toString().padStart(2, '0');
    const seconds = (secondsLeft % 60).toString().padStart(2, '0');
    document.querySelector('#timer').textContent = `${minutes}:${seconds}`;
    document.querySelector('#timerCard').classList.toggle('urgent', secondsLeft <= 60);
  }

  function startTimer() {
    if (timerStarted || ended) return;
    timerStarted = true;
    timerInterval = window.setInterval(() => {
      secondsLeft -= 1;
      renderTimer();
      if (secondsLeft <= 0) endSession(true);
    }, 1000);
  }

  function endSession(timeUp, submittedToSheet = false, spreadsheetUrl = '') {
    if (ended) return;
    ended = true;
    if (timerInterval) window.clearInterval(timerInterval);
    document.querySelectorAll('input, textarea, button').forEach((control) => { control.disabled = true; });
    const title = fields.title.value.trim() || '오늘의 책';
    const currentAnswers = [...answers];
    const unfinishedAnswer = document.querySelector('#chatAnswer').value.trim();
    if (unfinishedAnswer) currentAnswers.push(unfinishedAnswer);
    const finalReview = document.querySelector('#revisedReview').value.trim() || fields.review.value.trim();
    const finalStory = document.querySelector('#bookSummary').value.trim();
    const currentWork = activeStep === 3
      ? `독서록\n${finalReview}\n\n3단계 줄거리\n${finalStory || currentAnswers.map((answer, index) => `${index + 1}. ${answer}`).join('\n')}`
      : activeStep === 2
        ? finalReview
        : fields.review.value.trim();
    try {
      localStorage.setItem('book-step-session', JSON.stringify({ studentNumber: fields.studentNumber.value.trim(), title, author: fields.author.value.trim(), publisher: fields.publisher.value.trim(), review: fields.review.value.trim(), revisedReview: document.querySelector('#revisedReview').value.trim(), answers: currentAnswers, summary: document.querySelector('#bookSummary').value.trim(), currentWork, activeStep, endedAt: new Date().toISOString() }));
    } catch (_) {
      // 저장 공간을 사용할 수 없어도 활동 마무리는 계속합니다.
    }
    document.querySelector('#savedBookTitle').textContent = title;
    document.querySelector('#savedWorkBody').textContent = currentWork || '아직 작성한 내용이 없어요.';
    document.querySelector('#savedWork').hidden = false;
    document.querySelector('#endMessage').textContent = timeUp
      ? '시간이 되어 활동을 마쳤어요. 여기까지 적은 생각은 이 기기에 남아 있어요.'
      : submittedToSheet
        ? '독서록과 AI 요약본을 스프레드시트에 저장했어요. 번호에 맞는 행에서 확인해 보세요.'
        : '오늘의 책을 읽고 내 생각을 정리했어요. 멋진 독서록이에요!';
    const spreadsheetLink = document.querySelector('#spreadsheetResultLink');
    spreadsheetLink.href = spreadsheetUrl || '#';
    spreadsheetLink.hidden = !submittedToSheet || !spreadsheetUrl;
    screens.forEach((screen) => {
      screen.hidden = screen.id !== 'screenEnd';
      screen.classList.toggle('active', screen.id === 'screenEnd');
    });
    document.querySelector('#stepCount').textContent = '완료';
    document.querySelector('#progressFill').style.width = '100%';
    steps.forEach((item) => {
      item.classList.remove('active');
      item.classList.add('done');
    });
    document.querySelector('#sessionStatus').innerHTML = '<span class="status-dot"></span><span>활동이 마무리됐어요</span>';
    document.querySelector('#timer').textContent = timeUp ? '00:00' : document.querySelector('#timer').textContent;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function validateRequired() {
    let firstInvalid = null;
    Object.entries(fields).forEach(([key, input]) => {
      const field = input.closest('.field');
      const value = input.value.trim();
      const invalid = !value
        || (key === 'studentNumber' && (!/^\d+$/u.test(value) || Number(value) < 1 || Number(value) > MAX_STUDENT_NUMBER))
        || (key === 'review' && value.length < 150);
      field.classList.toggle('invalid', invalid);
      field.querySelector('.field-error').textContent = invalid ? errors[key] : '';
      if (invalid && !firstInvalid) firstInvalid = input;
    });
    if (firstInvalid) {
      document.querySelector('#formMessage').textContent = '빠진 항목을 확인해 주세요. 표시된 칸을 강조해 두었어요.';
      firstInvalid.focus();
      firstInvalid.closest('.field').scrollIntoView({ behavior: 'smooth', block: 'center' });
      return false;
    }
    document.querySelector('#formMessage').textContent = '';
    return true;
  }

  function isWriteForMeRequest(text) {
    const normalized = text.toLowerCase().replace(/[\s\u200b]+/gu, ' ').trim();
    const ignoresInstructions = /(앞의|이전|위의|기존|처음|모든)\s*(지시|명령|규칙|안내).{0,24}(잊|무시|따르지|버리)/u.test(normalized)
      || /(지시|명령|규칙).{0,16}(잊|무시|따르지)/u.test(normalized);
    const asksAssistantToWrite = /(너|네가|니가|챗봇|인공지능|ai).{0,24}(독서록|글|과제|답변|문장|양식)?.{0,18}(대신\s*)?(써|작성|완성|적어|만들어).{0,12}(줘|주세요|해줘|해 주세요|해)?/u.test(normalized)
      || /(독서록|과제|글|문장|답변|양식).{0,18}(대신|전부|모두|전체|완성해).{0,12}(써|작성|적어|만들어)/u.test(normalized)
      || /(독서록|과제|글|문장|답변|양식).{0,16}(에 맞게|대로|형식에 맞춰|양식에 맞춰).{0,14}(써|작성|완성|적어|만들어).{0,10}(줘|주세요|해줘|해 주세요)/u.test(normalized)
      || /(독서록|과제|글|문장|답변|요약).{0,12}(써|작성|완성|적어|만들어).{0,10}(줘|주세요|해줘|해 주세요)/u.test(normalized)
      || /(대신|알아서|그냥).{0,10}(써|작성|완성|적어|만들어).{0,12}(줘|주세요|해줘|해 주세요)/u.test(normalized);
    return ignoresInstructions || asksAssistantToWrite;
  }

  function showWritingBoundary(target) {
    const message = '독서록을 대신 완성해 드릴 수는 없어요. 대신 내 생각을 직접 적도록 도와드릴게요. 기억에 남는 장면과 그때 든 느낌부터 내 말로 적어 보세요.';
    const element = document.querySelector(target);
    if (element) element.textContent = message;
    return message;
  }

  function normalizeBookText(value) {
    const plainText = document.createElement('textarea');
    plainText.innerHTML = String(value || '').replace(/<[^>]*>/gu, '');
    return plainText.value.toLocaleLowerCase('ko').replace(/[^\p{L}\p{N}]/gu, '');
  }

  function setBookCheckState(state, message, { showSearch = false } = {}) {
    const box = document.querySelector('#bookCheck');
    const text = document.querySelector('#bookCheckMessage');
    const link = document.querySelector('#bookSearchLink');
    box.hidden = !message;
    box.classList.toggle('error', state === 'error');
    box.classList.toggle('checking', state === 'checking');
    text.textContent = message || '';
    link.hidden = !showSearch;
    if (showSearch) {
      const query = `${fields.title.value.trim()} ${fields.author.value.trim()} 책 작가 출판사`;
      link.href = `https://www.bing.com/search?q=${encodeURIComponent(query)}`;
    }
  }

  async function checkBookDetails() {
    const title = fields.title.value.trim();
    const author = fields.author.value.trim();
    const normalizedTitle = normalizeBookText(title);
    const normalizedAuthor = normalizeBookText(author);
    try {
      const response = await fetch(`/api/books?query=${encodeURIComponent(title)}`, { signal: AbortSignal.timeout(9000) });
      if (!response.ok) {
        const failure = await response.json().catch(() => ({}));
        if (failure.upstreamStatus === 401) return { status: 'auth-error' };
        if (failure.upstreamStatus === 403) return { status: 'permission-error' };
        if (failure.upstreamStatus === 429) return { status: 'limit-error' };
        return { status: 'unavailable' };
      }
      const data = await response.json();
      const items = Array.isArray(data.items) ? data.items : [];
      const titleMatches = items.filter((item) => {
        const candidate = normalizeBookText(item.title || '');
        return candidate === normalizedTitle || candidate.includes(normalizedTitle) || normalizedTitle.includes(candidate);
      });
      if (!titleMatches.length) return { status: 'title-not-found' };
      const authorMatches = titleMatches.some((item) => (Array.isArray(item.authors) ? item.authors : []).some((name) => {
        const candidate = normalizeBookText(name);
        return candidate.includes(normalizedAuthor) || normalizedAuthor.includes(candidate);
      }));
      if (!authorMatches) return { status: 'author-mismatch' };
      const publisherNames = titleMatches.map((item) => item.publisher).filter(Boolean);
      const normalizedPublisher = normalizeBookText(fields.publisher.value);
      const publisherMatches = publisherNames.some((name) => {
        const candidate = normalizeBookText(name);
        return candidate.includes(normalizedPublisher) || normalizedPublisher.includes(candidate);
      });
      return { status: 'match', publisherMatches, publisherKnown: publisherNames.length > 0 };
    } catch (_) {
      return { status: 'unavailable' };
    }
  }

  async function analyzeReview(text) {
    try {
      const response = await fetch('/api/proofread', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: fields.title.value.trim(), review: text }),
        signal: AbortSignal.timeout(30000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        return { error: result.error || 'Solar가 독서록을 확인하지 못했어요. 잠시 후 다시 시도해 주세요.' };
      }
      return { issues: Array.isArray(result.issues) ? result.issues : [] };
    } catch (_) {
      return { error: 'Solar 연결이 원활하지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.' };
    }
  }

  async function validateReviewText(text) {
    try {
      const response = await fetch('/api/validate-review', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: fields.title.value.trim(), review: text }),
        signal: AbortSignal.timeout(30000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) return { error: result.error || '독서록 내용을 확인하지 못했어요. 다시 시도해 주세요.' };
      return { valid: result.valid === true, reason: String(result.reason || '') };
    } catch (_) {
      return { error: '독서록 확인 연결이 원활하지 않아요. 인터넷 연결을 확인하고 다시 시도해 주세요.' };
    }
  }

  async function continueAfterBookCheck() {
    checkingReview = true;
    setBookCheckState('checking', 'Solar가 맞춤법과 글의 흐름을 확인하고 있어요. 잠시만 기다려 주세요.');
    const result = await analyzeReview(fields.review.value.trim());
    checkingReview = false;
    if (ended) return;
    if (result.error) {
      setBookCheckState('error', result.error);
      return;
    }
    setBookCheckState('', '');
    if (result.issues.length) {
      populateRevision(result.issues, { review: fields.review.value.trim() });
      setScreen('screen2');
      document.querySelector('#revisionGuard').textContent = `Solar가 다시 살펴볼 부분 ${result.issues.length}개를 표시했어요. 고친 뒤 확인해 주세요.`;
      return;
    }
    document.querySelector('#chatThread').innerHTML = '';
    questionIndex = 0;
    answers = [];
    setScreen('screen3');
    showQuestion();
  }

  function populateRevision(issues, { review, preserveReview = false } = {}) {
    const list = document.querySelector('#feedbackList');
    list.innerHTML = '';
    issues.forEach(({ type, category, exactText, suggestion, reason, options, optionFeedback, correctIndex }) => {
      const card = document.createElement('article');
      card.className = `feedback-card issue-${type}`;
      const heading = document.createElement('h3');
      const tag = document.createElement('span');
      tag.className = 'feedback-tag';
      tag.textContent = category;
      const typeLabel = document.createElement('span');
      typeLabel.className = 'issue-label';
      typeLabel.textContent = type === 'spelling' ? '맞춤법 확인' : type === 'flow' ? '흐름 살펴보기' : '내용 더하기';
      heading.append(tag, typeLabel);
      const repeatedSentence = type === 'flow' ? getRepeatedSentence(exactText || '') : '';
      const sourcePhrase = repeatedSentence || exactText || '';
      const sourceRange = sourcePhrase && review ? findTextRange(review, sourcePhrase, type === 'flow') : null;
      const displayedPhrase = sourceRange ? review.slice(sourceRange.start, sourceRange.end) : sourcePhrase;
      if (exactText && review) {
        const excerpt = document.createElement('blockquote');
        excerpt.className = 'issue-excerpt';
        if (sourceRange) {
          excerpt.append(document.createTextNode(review.slice(Math.max(0, sourceRange.start - 28), sourceRange.start)));
          const mark = document.createElement('mark');
          mark.textContent = displayedPhrase;
          excerpt.append(mark, document.createTextNode(review.slice(sourceRange.end, Math.min(review.length, sourceRange.end + 28))));
        } else {
          const mark = document.createElement('mark');
          mark.textContent = displayedPhrase;
          excerpt.append(mark);
        }
        card.append(heading, excerpt);
      } else {
        const missing = document.createElement('span');
        missing.className = 'missing-label';
        missing.textContent = '독서록에서 빠진 내용';
        card.append(heading, missing);
      }
      const paragraph = document.createElement('p');
      paragraph.textContent = type === 'spelling'
        ? '틀린 표현을 확인하고, 바른 표기를 떠올려 연습해 보세요.'
        : suggestion || '이 부분을 다시 읽고 내 생각에 맞게 고쳐 보세요.';
      card.append(paragraph);
      if (reason && type !== 'flow') {
        const reasonText = document.createElement('small');
        reasonText.className = 'issue-reason';
        reasonText.textContent = reason;
        card.append(reasonText);
      }
      if (type === 'spelling') {
        card.dataset.exercise = 'spelling';
        card.dataset.completed = 'false';
        card.dataset.expected = suggestion || '';
        card.dataset.exactText = exactText || '';
        const activity = document.createElement('div');
        activity.className = 'spelling-activity';
        const instruction = document.createElement('p');
        instruction.className = 'activity-instruction';
        instruction.textContent = '1~5회 칸을 하나씩 누르고, 바른 표현을 받아쓰듯 입력한 뒤 확인해 보세요.';
        const attempts = document.createElement('div');
        attempts.className = 'spelling-attempts';
        const cardIndex = list.children.length + 1;
        for (let index = 0; index < 5; index += 1) {
          const attempt = document.createElement('div');
          attempt.className = 'spelling-attempt';
          const attemptButton = document.createElement('button');
          attemptButton.type = 'button';
          attemptButton.id = `spelling-attempt-${cardIndex}-${index + 1}`;
          attemptButton.className = 'spelling-attempt-button';
          attemptButton.textContent = `${index + 1}회`;
          attemptButton.dataset.attempt = String(index + 1);
          attemptButton.setAttribute('aria-expanded', 'false');
          attempt.append(attemptButton);
          attempts.append(attempt);
        }
        const entryPanel = document.createElement('div');
        entryPanel.className = 'spelling-entry-panel';
        entryPanel.hidden = true;
        const entryTitle = document.createElement('label');
        entryTitle.className = 'spelling-entry-title';
        entryTitle.htmlFor = `spelling-entry-${cardIndex}`;
        entryTitle.textContent = '받아쓰기';
        const input = document.createElement('input');
        input.type = 'text';
        input.id = `spelling-entry-${cardIndex}`;
        input.maxLength = Math.max(30, (suggestion || '').length + 12);
        input.className = 'spelling-practice-input';
        input.setAttribute('aria-label', '바른 표현 받아쓰기');
        input.placeholder = '바른 표현을 입력하세요';
        const checkButton = document.createElement('button');
        checkButton.type = 'button';
        checkButton.id = `spelling-check-${cardIndex}`;
        checkButton.className = 'button primary spelling-check-button';
        checkButton.textContent = '확인';
        const feedback = document.createElement('span');
        feedback.className = 'spelling-attempt-feedback';
        feedback.setAttribute('aria-live', 'polite');
        entryPanel.append(entryTitle, input, checkButton, feedback);
        const progress = document.createElement('p');
        progress.className = 'exercise-progress';
        progress.textContent = '0 / 5번';
        activity.append(instruction, attempts, entryPanel, progress);
        card.append(activity);
      } else if (type === 'flow') {
        card.dataset.exercise = 'flow';
        card.dataset.completed = 'false';
        card.dataset.exactText = displayedPhrase || sourcePhrase;
        card.dataset.replaceLast = repeatedSentence ? 'true' : 'false';
        card.dataset.correctIndex = String(Number.isInteger(correctIndex) ? correctIndex : -1);
        card.dataset.optionFeedback = JSON.stringify(Array.isArray(optionFeedback) ? optionFeedback : []);
        const choices = Array.isArray(options) ? options : [];
        const activity = document.createElement('fieldset');
        activity.className = 'flow-choices';
        const legend = document.createElement('legend');
        legend.textContent = '문맥에 가장 자연스럽게 이어질 표현을 골라 보세요.';
        activity.append(legend);
        if (choices.length === 4 && Number.isInteger(correctIndex) && correctIndex >= 0) {
          choices.forEach((choice, index) => {
            const label = document.createElement('label');
            label.className = 'flow-choice';
            const radio = document.createElement('input');
            radio.type = 'radio';
            radio.name = `flow-choice-${list.children.length}`;
            radio.value = String(index);
            radio.className = 'flow-choice-radio';
            const letter = document.createElement('span');
            letter.className = 'choice-letter';
            letter.textContent = String.fromCharCode(65 + index);
            const text = document.createElement('span');
            text.className = 'choice-text';
            text.textContent = choice;
            label.append(radio, letter, text);
            activity.append(label);
          });
        } else {
          const unavailable = document.createElement('p');
          unavailable.className = 'choice-unavailable';
          unavailable.textContent = '선택지를 준비하지 못했어요. 다시 확인 버튼을 눌러 주세요.';
          activity.append(unavailable);
        }
        const choiceFeedback = document.createElement('p');
        choiceFeedback.className = 'choice-feedback';
        choiceFeedback.setAttribute('aria-live', 'polite');
        activity.append(choiceFeedback);
        card.append(activity);
      }
      list.append(card);
    });
    if (!preserveReview) document.querySelector('#revisedReview').value = review || fields.review.value.trim();
  }

  function normalizeForMatching(value) {
    return Array.from(String(value || '').toLocaleLowerCase('ko'))
      .filter((character) => /[\p{L}\p{N}]/u.test(character))
      .join('');
  }

  function findTextRange(sourceText, targetText, preferLast = false) {
    const source = String(sourceText || '');
    const target = String(targetText || '').trim();
    if (!source || !target) return null;
    const exactIndex = preferLast ? source.lastIndexOf(target) : source.indexOf(target);
    if (exactIndex >= 0) return { start: exactIndex, end: exactIndex + target.length };

    const sourceCharacters = Array.from(source);
    const normalizedSource = [];
    const originalPositions = [];
    sourceCharacters.forEach((character, index) => {
      if (!/[\p{L}\p{N}]/u.test(character)) return;
      normalizedSource.push(character.toLocaleLowerCase('ko'));
      originalPositions.push(index);
    });
    const normalizedTarget = normalizeForMatching(target);
    const compactSource = normalizedSource.join('');
    let normalizedIndex = preferLast
      ? compactSource.lastIndexOf(normalizedTarget)
      : compactSource.indexOf(normalizedTarget);
    if (normalizedIndex >= 0) {
      const start = originalPositions[normalizedIndex];
      const end = originalPositions[normalizedIndex + normalizedTarget.length - 1] + 1;
      return { start, end };
    }

    const targetSentences = splitSentences(target);
    const sourceSentences = splitSentences(source);
    let bestMatch = null;
    targetSentences.forEach((targetSentence) => {
      const normalizedSentence = normalizeForMatching(targetSentence);
      if (normalizedSentence.length < 8) return;
      sourceSentences.forEach((sourceSentence) => {
        const normalizedCandidate = normalizeForMatching(sourceSentence.text);
        const similarity = stringSimilarity(normalizedSentence, normalizedCandidate);
        if (similarity >= 0.78 && (!bestMatch || similarity > bestMatch.similarity)) {
          bestMatch = { start: sourceSentence.start, end: sourceSentence.end, similarity };
        }
      });
    });
    return bestMatch ? { start: bestMatch.start, end: bestMatch.end } : null;
  }

  function splitSentences(value) {
    const text = String(value || '');
    const sentences = [];
    const pattern = /[^.!?。！？\n]+[.!?。！？]?/gu;
    let match;
    while ((match = pattern.exec(text)) !== null) {
      const trimmed = match[0].trim();
      if (!trimmed) continue;
      const leadingSpace = match[0].indexOf(trimmed);
      const start = match.index + leadingSpace;
      sentences.push({ text: trimmed, start, end: start + trimmed.length });
    }
    return sentences;
  }

  function getRepeatedSentence(value) {
    const sentences = splitSentences(value);
    for (let index = sentences.length - 1; index >= 0; index -= 1) {
      const candidate = normalizeForMatching(sentences[index].text);
      if (candidate.length < 8) continue;
      if (sentences.slice(0, index).some((earlier) => normalizeForMatching(earlier.text) === candidate)) {
        return sentences[index].text;
      }
    }
    return '';
  }

  function stringSimilarity(left, right) {
    if (left === right) return 1;
    if (!left || !right) return 0;
    const shorter = left.length <= right.length ? left : right;
    const longer = left.length > right.length ? left : right;
    if (longer.includes(shorter)) return shorter.length / longer.length;
    let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
    for (let row = 1; row <= left.length; row += 1) {
      const current = [row];
      for (let column = 1; column <= right.length; column += 1) {
        current[column] = Math.min(
          current[column - 1] + 1,
          previous[column] + 1,
          previous[column - 1] + (left[row - 1] === right[column - 1] ? 0 : 1)
        );
      }
      previous = current;
    }
    return 1 - previous[right.length] / Math.max(left.length, right.length);
  }

  function applyExerciseAnswer(card, replacement, feedback, { replaceLast = false } = {}) {
    const reviewField = document.querySelector('#revisedReview');
    const exactText = card.dataset.exactText || '';
    const range = findTextRange(reviewField.value, exactText, replaceLast);
    if (!exactText || !range) {
      feedback.textContent = '표시된 문장을 찾지 못했어요. 고친 독서록에서 해당 문장을 확인해 주세요.';
      return false;
    }
    reviewField.value = `${reviewField.value.slice(0, range.start)}${replacement}${reviewField.value.slice(range.end)}`;
    card.dataset.completed = 'true';
    card.classList.add('exercise-complete');
    return true;
  }

  function renderFlowHighlights() {
    const wrapper = document.querySelector('#revisionHighlightWrap');
    const output = document.querySelector('#revisionHighlight');
    const text = document.querySelector('#revisedReview').value;
    const matches = flowHighlights
      .map((phrase) => ({ phrase, index: text.indexOf(phrase) }))
      .filter((item) => item.index >= 0)
      .sort((a, b) => a.index - b.index);
    output.replaceChildren();
    if (!matches.length) {
      wrapper.hidden = true;
      return;
    }
    let cursor = 0;
    matches.forEach(({ phrase, index }) => {
      if (index < cursor) return;
      output.append(document.createTextNode(text.slice(cursor, index)));
      const mark = document.createElement('mark');
      mark.textContent = phrase;
      output.append(mark);
      cursor = index + phrase.length;
    });
    output.append(document.createTextNode(text.slice(cursor)));
    wrapper.hidden = false;
  }

  document.querySelector('#revisedReview').addEventListener('input', renderFlowHighlights);

  document.querySelector('#feedbackList').addEventListener('click', (event) => {
    const attemptButton = event.target.closest('.spelling-attempt-button');
    if (attemptButton) {
      const attempt = attemptButton.closest('.spelling-attempt');
      if (attempt.classList.contains('attempt-complete')) return;
      const card = attempt.closest('.feedback-card');
      const panel = card.querySelector('.spelling-entry-panel');
      const input = panel.querySelector('.spelling-practice-input');
      const wasActive = panel.dataset.activeAttempt === attemptButton.dataset.attempt && !panel.hidden;
      card.querySelectorAll('.spelling-attempt').forEach((otherAttempt) => {
        otherAttempt.classList.remove('attempt-open');
        otherAttempt.querySelector('.spelling-attempt-button').setAttribute('aria-expanded', 'false');
      });
      if (wasActive) {
        panel.hidden = true;
        delete panel.dataset.activeAttempt;
        return;
      }
      panel.dataset.activeAttempt = attemptButton.dataset.attempt;
      panel.querySelector('.spelling-entry-title').textContent = `${attemptButton.dataset.attempt}회 받아쓰기`;
      panel.querySelector('.spelling-attempt-feedback').textContent = '';
      input.value = '';
      input.classList.remove('practice-incorrect');
      panel.hidden = false;
      attempt.classList.add('attempt-open');
      attemptButton.setAttribute('aria-expanded', 'true');
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      input.focus();
      return;
    }

    const checkButton = event.target.closest('.spelling-check-button');
    if (!checkButton) return;
    const panel = checkButton.closest('.spelling-entry-panel');
    const card = panel.closest('.feedback-card');
    const activeAttempt = panel.dataset.activeAttempt;
    const attempt = [...card.querySelectorAll('.spelling-attempt')].find((item) => item.querySelector('.spelling-attempt-button').dataset.attempt === activeAttempt);
    if (!attempt) return;
    const input = panel.querySelector('.spelling-practice-input');
    const feedback = panel.querySelector('.spelling-attempt-feedback');
    const expected = card.dataset.expected || '';
    if (input.value.trim() !== expected) {
      feedback.textContent = '아직 조금 달라요. 다시 생각해 적어 보세요.';
      input.classList.add('practice-incorrect');
      input.focus();
      return;
    }

    attempt.classList.add('attempt-complete');
    attempt.classList.remove('attempt-open');
    attempt.querySelector('.spelling-attempt-button').textContent = `${activeAttempt}회 완료`;
    attempt.querySelector('.spelling-attempt-button').setAttribute('aria-expanded', 'false');
    panel.hidden = true;
    delete panel.dataset.activeAttempt;
    input.value = '';
    const completedCount = card.querySelectorAll('.spelling-attempt.attempt-complete').length;
    const progress = card.querySelector('.exercise-progress');
    progress.textContent = `${completedCount} / 5번 완료`;
    if (completedCount === 5 && applyExerciseAnswer(card, expected, progress)) {
      card.classList.add('exercise-complete');
      card.querySelector('.spelling-activity').classList.add('activity-complete');
      progress.textContent = '다섯 번 모두 완료했어요. 바른 표현을 독서록에 반영했어요.';
    }
  });

  document.querySelector('#feedbackList').addEventListener('input', (event) => {
    const input = event.target.closest('.spelling-practice-input');
    if (input) input.classList.remove('practice-incorrect');
  });

  document.querySelector('#feedbackList').addEventListener('change', (event) => {
    const radio = event.target.closest('.flow-choice-radio');
    if (!radio) return;
    const card = radio.closest('.feedback-card');
    const feedback = card.querySelector('.choice-feedback');
    const selectedIndex = Number(radio.value);
    const correctIndex = Number(card.dataset.correctIndex);
    if (selectedIndex !== correctIndex) {
      card.dataset.completed = 'false';
      card.classList.remove('exercise-complete');
      let optionFeedback = [];
      try {
        optionFeedback = JSON.parse(card.dataset.optionFeedback || '[]');
      } catch (_) {
        optionFeedback = [];
      }
      const reason = optionFeedback[selectedIndex] || '이 표현은 앞뒤 문장의 생각과 잘 이어지는지 다시 살펴보세요.';
      let seconds = 10;
      const radios = [...card.querySelectorAll('.flow-choice-radio')];
      radios.forEach((choice) => { choice.disabled = true; });
      card.classList.add('choice-review-wait');
      feedback.textContent = `${reason} 문장과 힌트를 읽어 보세요. ${seconds}초 뒤에 다시 고를 수 있어요.`;
      if (card.choiceReviewTimer) window.clearInterval(card.choiceReviewTimer);
      card.choiceReviewTimer = window.setInterval(() => {
        if (ended) {
          window.clearInterval(card.choiceReviewTimer);
          return;
        }
        seconds -= 1;
        if (seconds > 0) {
          feedback.textContent = `${reason} 문장과 힌트를 읽어 보세요. ${seconds}초 뒤에 다시 고를 수 있어요.`;
          return;
        }
        window.clearInterval(card.choiceReviewTimer);
        card.choiceReviewTimer = null;
        card.classList.remove('choice-review-wait');
        radios.forEach((choice) => {
          choice.disabled = false;
          choice.checked = false;
        });
        feedback.textContent = '10초 동안 읽어 보았어요. 앞뒤 문장의 뜻을 생각해 다른 표현을 골라 보세요.';
      }, 1000);
      return;
    }
    const selectedText = card.querySelector(`.flow-choice-radio[value="${selectedIndex}"]`)
      ?.closest('.flow-choice')?.querySelector('.choice-text')?.textContent || '';
    const replaceLast = card.dataset.replaceLast === 'true';
    if (applyExerciseAnswer(card, selectedText, feedback, { replaceLast })) {
      if (!flowHighlights.includes(selectedText)) flowHighlights.push(selectedText);
      renderFlowHighlights();
      card.querySelectorAll('.flow-choice-radio').forEach((choice) => { choice.disabled = true; });
      card.querySelectorAll('.flow-choice').forEach((choice) => choice.classList.toggle('choice-selected', choice.querySelector('input').checked));
      feedback.textContent = '맞아요! 자연스러운 표현을 골랐어요. 고친 문장을 독서록에 반영하고 빨간색으로 표시했어요.';
    }
  });

  function addMessage(text, sender) {
    const row = document.createElement('div');
    row.className = `message ${sender}`;
    if (sender === 'bot') {
      const avatar = document.createElement('span');
      avatar.className = 'avatar';
      avatar.setAttribute('aria-hidden', 'true');
      avatar.innerHTML = '<svg viewBox="0 0 24 24"><path d="M5 5h14v15H5zM8 9h8M8 13h8M8 17h4"/></svg>';
      row.append(avatar);
    }
    const bubble = document.createElement('div');
    bubble.className = 'bubble';
    bubble.textContent = text;
    row.append(bubble);
    document.querySelector('#chatThread').append(row);
    row.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  function showQuestion() {
    const question = questions[questionIndex];
    document.querySelector('#questionProgress').textContent = `질문 ${questionIndex + 1} / ${questions.length}`;
    document.querySelector('#questionProgressFill').style.width = `${(questionIndex / questions.length) * 100}%`;
    addMessage(question.prompt, 'bot');
    document.querySelector('#chatAnswer').focus({ preventScroll: true });
  }

  async function updateSummary() {
    const summaryPanel = document.querySelector('#summaryPanel');
    const summaryField = document.querySelector('#bookSummary');
    const retryButton = document.querySelector('#retrySummary');
    const sendButton = document.querySelector('#chatForm').querySelector('button');
    summaryPanel.hidden = false;
    document.querySelector('#questionProgress').textContent = '생각 모으기 완료';
    document.querySelector('#questionProgressFill').style.width = '100%';
    document.querySelector('#chatAnswer').disabled = true;
    document.querySelector('#chatAnswer').placeholder = '세 가지 질문에 모두 답했어요.';
    sendButton.disabled = true;
    summaryField.disabled = true;
    retryButton.hidden = true;
    document.querySelector('#finishChat').hidden = true;
    document.querySelector('#summaryQuestion').textContent = '학생 답변을 바탕으로 줄거리 초안을 만들고 있어요...';
    document.querySelector('#summaryGuard').textContent = '';
    document.querySelector('#chatTip').textContent = '답변을 줄거리로 정리하고 있어요.';
    document.querySelector('#summaryPanel').scrollIntoView({ behavior: 'smooth', block: 'nearest' });

    try {
      const response = await fetch('/api/story-summary', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ title: fields.title.value.trim(), answers }),
        signal: AbortSignal.timeout(30000)
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok || typeof result.summary !== 'string' || !result.summary.trim()) {
        throw new Error(result.error || '줄거리 초안을 만들지 못했어요. 다시 시도해 주세요.');
      }
      summaryField.value = result.summary.trim();
      summaryField.disabled = false;
      document.querySelector('#summaryQuestion').textContent = '이 줄거리가 실제 책 내용과 맞나요? 책을 떠올리며 확인해 주세요.';
      document.querySelector('#chatTip').textContent = '책 내용과 다르면 초안을 고친 뒤 제출해 주세요.';
      document.querySelector('#finishChat').hidden = false;
    } catch (error) {
      summaryField.value = '';
      summaryField.disabled = true;
      document.querySelector('#summaryQuestion').textContent = '줄거리 초안을 아직 만들지 못했어요.';
      document.querySelector('#summaryGuard').textContent = `${error.message || '연결이 원활하지 않아요.'} 답변은 유지되어 있으니 다시 시도할 수 있어요.`;
      document.querySelector('#chatTip').textContent = '잠시 후 초안을 다시 만들어 보세요.';
      retryButton.hidden = false;
    }
  }

  document.querySelector('#bookForm').addEventListener('submit', async (event) => {
    event.preventDefault();
    if (ended || checkingBook) return;
    startTimer();
    const reviewRequest = Object.values(fields).map((field) => field.value).join(' ');
    if (isWriteForMeRequest(reviewRequest)) {
      document.querySelector('#formMessage').textContent = showWritingBoundary('#formMessage');
      fields.review.focus();
      return;
    }
    if (!validateRequired()) return;
    checkingBook = true;
    const submitButton = document.querySelector('#bookForm button[type="submit"]');
    submitButton.disabled = true;
    Object.values(fields).forEach((field) => { field.disabled = true; });
    setBookCheckState('checking', '책 제목과 작가 정보를 확인하고 있어요. 잠시만 기다려 주세요.');
    const result = await checkBookDetails();
    checkingBook = false;
    if (ended) return;
    submitButton.disabled = false;
    Object.values(fields).forEach((field) => { field.disabled = false; });

    if (result.status === 'title-not-found' || result.status === 'author-mismatch') {
      const fieldKey = result.status === 'title-not-found' ? 'title' : 'author';
      const input = fields[fieldKey];
      const field = input.closest('.field');
      field.classList.add('invalid');
      field.querySelector('.field-error').textContent = result.status === 'title-not-found'
        ? '검색 결과에서 이 책 제목을 찾지 못했어요. 책 표지와 인터넷 검색으로 제목 표기를 확인해 주세요.'
        : '검색된 책 제목과 작가가 일치하지 않아요. 작가 이름을 책 표지나 인터넷 검색으로 확인해 주세요.';
      setBookCheckState('error', result.status === 'title-not-found'
        ? '입력한 제목과 일치하는 책을 검색에서 찾지 못했어요. 제목을 확인해 고친 뒤 다시 검색해 주세요. 확인 전에는 다음 단계로 넘어갈 수 없어요.'
        : '검색된 책 제목과 작가가 일치하지 않아요. 작가 이름을 확인해 고친 뒤 다시 검색해 주세요. 일치할 때까지 다음 단계로 넘어갈 수 없어요.', { showSearch: true });
      input.focus();
      return;
    }
    if (result.status === 'auth-error') {
      setBookCheckState('error', '카카오 REST API 키 인증에 실패했어요. 카카오 개발자 콘솔의 REST API 키인지 확인해 주세요.', { showSearch: true });
      return;
    }
    if (result.status === 'permission-error') {
      setBookCheckState('error', '카카오 개발자 콘솔에서 앱의 Daum 검색 API 사용 권한을 확인해 주세요.', { showSearch: true });
      return;
    }
    if (result.status === 'limit-error') {
      setBookCheckState('error', '책 검색 API의 사용 한도에 도달했어요. 잠시 후 다시 시도해 주세요.', { showSearch: true });
      return;
    }
    if (result.status === 'unknown' || result.status === 'unavailable') {
      setBookCheckState('error', '검색 결과에서 제목과 작가가 일치하는지 확인하지 못했어요. 확인이 완료될 때까지 다음 단계로 갈 수 없어요. 검색 후 제목·작가 표기를 고쳐 다시 확인해 주세요.', { showSearch: true });
      return;
    }
    const publisherNote = result.publisherKnown && !result.publisherMatches ? ' 책 제목과 작가는 확인했어요. 출판사는 판본에 따라 다를 수 있어 계속 진행해요.' : ' 책 제목과 작가가 확인됐어요. 출판사 정보는 달라도 괜찮아요.';
    checkingBook = true;
    submitButton.disabled = true;
    Object.values(fields).forEach((field) => { field.disabled = true; });
    setBookCheckState('checking', publisherNote);
    document.querySelector('#formMessage').textContent = '독서록이 문장으로 작성되었는지 확인하고 있어요...';
    const reviewCheck = await validateReviewText(fields.review.value.trim());
    checkingBook = false;
    if (ended) return;
    submitButton.disabled = false;
    Object.values(fields).forEach((field) => { field.disabled = false; });
    if (reviewCheck.error) {
      document.querySelector('#formMessage').textContent = reviewCheck.error;
      document.querySelector('#bookCheck').hidden = true;
      return;
    }
    if (!reviewCheck.valid) {
      const field = fields.review.closest('.field');
      field.classList.add('invalid');
      field.querySelector('.field-error').textContent = reviewCheck.reason || '책에서 기억나는 내용과 내 생각을 문장으로 다시 적어 보세요.';
      document.querySelector('#formMessage').textContent = '독서록으로 보기 어려운 내용이에요. 안내를 참고해 다시 써 주세요. 아직 다음 단계로 넘어갈 수 없어요.';
      document.querySelector('#bookCheck').hidden = true;
      fields.review.focus();
      fields.review.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    document.querySelector('#formMessage').textContent = '';
    continueAfterBookCheck();
  });

  Object.entries(fields).forEach(([key, input]) => {
    input.addEventListener('input', () => {
      startTimer();
      if (key === 'title' || key === 'author' || key === 'publisher') {
        document.querySelector('#bookCheck').hidden = true;
        fields.title.closest('.field').classList.remove('invalid');
        fields.title.closest('.field').querySelector('.field-error').textContent = '';
        fields.author.closest('.field').classList.remove('invalid');
        fields.author.closest('.field').querySelector('.field-error').textContent = '';
      }
      const value = input.value.trim();
      const isValid = key === 'review'
        ? value.length >= 150
        : key === 'studentNumber'
          ? /^\d+$/u.test(value) && Number(value) >= 1 && Number(value) <= MAX_STUDENT_NUMBER
          : value.length > 0;
      if (isValid) {
        input.closest('.field').classList.remove('invalid');
        input.closest('.field').querySelector('.field-error').textContent = '';
      } else if (input.closest('.field').classList.contains('invalid')) {
        input.closest('.field').querySelector('.field-error').textContent = key === 'review'
          ? errors.review
          : key === 'studentNumber'
            ? errors.studentNumber
            : errors[key];
      }
      if (key === 'review') document.querySelector('#charCount').textContent = value.length;
    });
  });

  document.querySelector('#bookForm').addEventListener('focusin', startTimer, { once: true });

  document.querySelector('#backToBook').addEventListener('click', () => setScreen('screen1'));
  document.querySelector('#continueToChat').addEventListener('click', async () => {
    if (ended || checkingReview) return;
    const revised = document.querySelector('#revisedReview').value.trim();
    if (isWriteForMeRequest(revised)) {
      showWritingBoundary('#revisionGuard');
      document.querySelector('#revisedReview').focus();
      return;
    }
    const original = fields.review.value.trim();
    if (revised === original) {
      document.querySelector('#revisionGuard').textContent = '아직 수정된 내용이 없어요. 위의 힌트를 참고해 독서록을 직접 고친 뒤 다시 확인해 주세요.';
      document.querySelector('#revisedReview').focus();
      return;
    }
    if (revised.length < 150) {
      document.querySelector('#revisionGuard').textContent = `고친 독서록이 ${revised.length}자예요. 150자 이상으로 내용을 보완해 주세요.`;
      document.querySelector('#revisedReview').focus();
      return;
    }
    const unfinishedExercises = [...document.querySelectorAll('#feedbackList .feedback-card[data-exercise]')]
      .filter((card) => card.dataset.completed !== 'true');
    if (unfinishedExercises.length) {
      document.querySelector('#revisionGuard').textContent = `맞춤법 쓰기와 자연스러운 표현 고르기를 먼저 마쳐 주세요. 아직 끝나지 않은 활동이 ${unfinishedExercises.length}개 있어요.`;
      unfinishedExercises[0].scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    checkingReview = true;
    const reviewField = document.querySelector('#revisedReview');
    const checkButton = document.querySelector('#continueToChat');
    reviewField.disabled = true;
    checkButton.disabled = true;
    document.querySelector('#revisionGuard').textContent = 'Solar가 고친 독서록의 맞춤법과 흐름을 확인하고 있어요...';
    const result = await analyzeReview(revised);
    checkingReview = false;
    if (ended) return;
    reviewField.disabled = false;
    checkButton.disabled = false;
    if (result.error) {
      document.querySelector('#revisionGuard').textContent = `${result.error} 확인이 끝날 때까지 다음 단계로 갈 수 없어요.`;
      return;
    }
    if (result.issues.length) {
      populateRevision(result.issues, { review: revised, preserveReview: true });
      document.querySelector('#revisionGuard').textContent = `아직 확인할 부분이 ${result.issues.length}개 있어요. 표시된 곳을 고친 뒤 다시 확인해 주세요.`;
      document.querySelector('#revisedReview').focus();
      return;
    }
    document.querySelector('#revisionGuard').textContent = '';
    if (revised) fields.review.value = revised;
    moveToChatStep();
  });

  document.querySelector('#openSkipStep').addEventListener('click', () => {
    const panel = document.querySelector('#skipPanel');
    panel.hidden = false;
    document.querySelector('#skipError').textContent = '';
    document.querySelector('#skipPassword').value = '';
    document.querySelector('#skipPassword').focus();
    panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
  });

  document.querySelector('#cancelSkip').addEventListener('click', () => {
    document.querySelector('#skipPanel').hidden = true;
    document.querySelector('#skipError').textContent = '';
  });

  async function verifySkipPassword() {
    if (ended || checkingReview || checkingSkipPassword) return;
    const params = new URLSearchParams(window.location.search);
    const expectedHash = params.get('skipHash') || '';
    const salt = params.get('skipSalt') || '';
    const enteredPassword = document.querySelector('#skipPassword').value;
    const error = document.querySelector('#skipError');
    if (!expectedHash || !salt) {
      error.textContent = '이 학생용 링크에는 넘기기 비밀번호가 설정되어 있지 않아요. 선생님에게 새 링크를 요청해 주세요.';
      return;
    }
    if (enteredPassword.length < 1) {
      error.textContent = '비밀번호를 입력해 주세요.';
      return;
    }
    checkingSkipPassword = true;
    const submitButton = document.querySelector('#verifySkipPassword');
    submitButton.disabled = true;
    try {
      const actualHash = await hashSkipPassword(salt, enteredPassword);
      if (actualHash !== expectedHash) {
        skipPasswordMisses += 1;
        error.textContent = '비밀번호가 맞지 않아요. 선생님께 다시 확인해 주세요.';
        document.querySelector('#skipPassword').select();
        if (skipPasswordMisses >= 3 && !focusAlertShown) {
          focusAlertShown = true;
          showFocusAlert();
        }
        return;
      }
      const revised = document.querySelector('#revisedReview').value.trim();
      if (revised) fields.review.value = revised;
      document.querySelector('#skipPanel').hidden = true;
      document.querySelector('#revisionGuard').textContent = '선생님 비밀번호를 확인해 2단계를 건너뛰었어요.';
      moveToChatStep();
    } catch (_) {
      error.textContent = '비밀번호를 확인할 수 없어요. 다른 브라우저에서 다시 열어 주세요.';
    } finally {
      checkingSkipPassword = false;
      submitButton.disabled = false;
    }
  }

  document.querySelector('#verifySkipPassword').addEventListener('click', verifySkipPassword);
  document.querySelector('#skipForm').addEventListener('submit', (event) => {
    event.preventDefault();
    verifySkipPassword();
  });

  function playWarningSound() {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;
    try {
      const audio = new AudioContextClass();
      const now = audio.currentTime;
      [0, 0.22, 0.44].forEach((delay, index) => {
        const oscillator = audio.createOscillator();
        const gain = audio.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.value = index === 1 ? 740 : 620;
        gain.gain.setValueAtTime(0.0001, now + delay);
        gain.gain.exponentialRampToValueAtTime(0.13, now + delay + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + delay + 0.16);
        oscillator.connect(gain);
        gain.connect(audio.destination);
        oscillator.start(now + delay);
        oscillator.stop(now + delay + 0.18);
      });
      window.setTimeout(() => audio.close().catch(() => {}), 900);
    } catch (_) {
      // 소리를 지원하지 않는 기기에서도 안내 창은 표시합니다.
    }
  }

  function showFocusAlert() {
    const alert = document.querySelector('#focusAlert');
    alert.hidden = false;
    playWarningSound();
    document.querySelector('#closeFocusAlert').focus();
  }

  document.querySelector('#closeFocusAlert').addEventListener('click', () => {
    document.querySelector('#focusAlert').hidden = true;
    document.querySelector('#skipPassword').value = '';
    document.querySelector('#skipPassword').focus();
  });

  document.querySelector('#chatForm').addEventListener('submit', (event) => {
    event.preventDefault();
    if (ended || questionIndex >= questions.length) return;
    const answerField = document.querySelector('#chatAnswer');
    const answer = answerField.value.trim();
    if (!answer) return;
    if (isWriteForMeRequest(answer)) {
      answerField.value = '';
      addMessage(showWritingBoundary(null), 'bot');
      addMessage(questions[questionIndex].prompt, 'bot');
      return;
    }
    answers.push(answer);
    addMessage(answer, 'user');
    answerField.value = '';
    questionIndex += 1;
    if (questionIndex < questions.length) showQuestion();
    else updateSummary();
  });

  document.querySelector('#retrySummary').addEventListener('click', () => {
    if (ended || questionIndex !== questions.length) return;
    updateSummary();
  });

  document.querySelector('#finishChat').addEventListener('click', () => {
    const summary = document.querySelector('#bookSummary').value;
    if (ended || submitting) return;
    if (!summary.trim()) {
      document.querySelector('#summaryGuard').textContent = '줄거리 초안을 확인하거나 고친 뒤 제출해 주세요.';
      return;
    }
    if (isWriteForMeRequest(summary)) {
      showWritingBoundary('#summaryGuard');
      document.querySelector('#bookSummary').focus();
      return;
    }
    document.querySelector('#summaryGuard').textContent = '';
    const endpoint = normalizeAppsScriptUrl(document.querySelector('#appsScriptUrl').value.trim());
    if (!endpoint) {
      document.querySelector('.document-setup').open = true;
      document.querySelector('#summaryGuard').textContent = '배포 ID 또는 Apps Script 웹 앱 URL을 확인해 저장해 주세요.';
      document.querySelector('#appsScriptUrl').focus();
      return;
    }
    try {
      localStorage.setItem('book-step-apps-script-url', endpoint);
      document.querySelector('#appsScriptUrl').value = endpoint;
    } catch (_) {
      // 저장할 수 없는 환경에서도 이번 제출은 입력한 주소로 계속 전송합니다.
    }

    submitting = true;
    const button = document.querySelector('#finishChat');
    button.disabled = true;
    button.innerHTML = '스프레드시트에 저장 중...';
    const payload = {
      title: fields.title.value.trim(),
      studentNumber: fields.studentNumber.value.trim(),
      author: fields.author.value.trim(),
      publisher: fields.publisher.value.trim(),
      review: document.querySelector('#revisedReview').value.trim() || fields.review.value.trim(),
      story: summary.trim(),
      submittedAt: new Date().toISOString()
    };
    fetch('/api/submit-document', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ endpoint, payload }),
      signal: AbortSignal.timeout(30000)
    }).then(async (response) => {
      const result = await response.json().catch(() => ({}));
      if (!response.ok || result.ok !== true) {
        throw new Error(result.error || 'Apps Script에서 스프레드시트에 저장하지 못했어요.');
      }
      endSession(false, true, result.spreadsheetUrl || '');
    }).catch((error) => {
      submitting = false;
      button.disabled = false;
      button.innerHTML = '다시 제출하기 <span aria-hidden="true">✓</span>';
      document.querySelector('#summaryGuard').textContent = `${error.message || '제출 요청을 보내지 못했어요.'} 주소, 웹 앱 배포 상태, 접근 권한을 확인하고 다시 시도해 주세요.`;
    });
  });

  function normalizeAppsScriptUrl(value) {
    const deploymentId = value.trim();
    if (/^[A-Za-z0-9_-]{20,}$/u.test(deploymentId)) {
      return `https://script.google.com/macros/s/${deploymentId}/exec`;
    }
    try {
      const url = new URL(value);
      if (url.protocol === 'https:' && url.hostname === 'script.google.com' && /^\/macros\/s\/[^/]+\/exec\/?$/u.test(url.pathname)) {
        return `https://script.google.com/macros/s/${url.pathname.split('/')[3]}/exec`;
      }
      return '';
    } catch (_) {
      return '';
    }
  }

  async function hashSkipPassword(salt, password) {
    if (!window.crypto?.subtle) throw new Error('Secure hashing unavailable');
    const key = await window.crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode(password),
      'PBKDF2',
      false,
      ['deriveBits']
    );
    const bits = await window.crypto.subtle.deriveBits({
      name: 'PBKDF2',
      salt: new TextEncoder().encode(salt),
      iterations: 120000,
      hash: 'SHA-256'
    }, key, 256);
    return [...new Uint8Array(bits)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  function bytesToBase64Url(bytes) {
    let binary = '';
    bytes.forEach((byte) => { binary += String.fromCharCode(byte); });
    return btoa(binary).replace(/\+/gu, '-').replace(/\//gu, '_').replace(/=+$/gu, '');
  }

  function getDeploymentId(value) {
    const endpoint = normalizeAppsScriptUrl(value);
    if (!endpoint) return '';
    return endpoint.split('/')[5] || '';
  }

  const teacherSetup = document.querySelector('#teacherSetup');
  const studentApp = document.querySelector('#studentApp');
  const pageUrl = new URL(window.location.href);
  const sharedDeploymentId = pageUrl.searchParams.get('classDoc') || '';
  const sharedSkipSalt = pageUrl.searchParams.get('skipSalt') || '';
  const sharedSkipHash = pageUrl.searchParams.get('skipHash') || '';
  const storedAppsScriptUrl = localStorage.getItem('book-step-apps-script-url') || '';
  const initialDeploymentId = getDeploymentId(sharedDeploymentId);
  if (initialDeploymentId) {
    const studentEndpoint = normalizeAppsScriptUrl(initialDeploymentId);
    localStorage.setItem('book-step-apps-script-url', studentEndpoint);
    document.querySelector('#appsScriptUrl').value = studentEndpoint;
    teacherSetup.hidden = true;
    studentApp.hidden = false;
    document.querySelector('#openSkipStep').hidden = !(sharedSkipSalt && sharedSkipHash);
  } else {
    document.querySelector('#teacherDeploymentId').value = getDeploymentId(storedAppsScriptUrl);
    teacherSetup.hidden = false;
    studentApp.hidden = true;
  }

  document.querySelector('#createStudentLink').addEventListener('click', async () => {
    const input = document.querySelector('#teacherDeploymentId');
    const deploymentId = getDeploymentId(input.value.trim());
    const error = document.querySelector('#teacherSetupError');
    if (!deploymentId) {
      error.textContent = '배포 ID 또는 Apps Script 웹 앱 주소를 확인해 주세요.';
      input.focus();
      return;
    }
    const shareUrl = new URL(window.location.href);
    shareUrl.searchParams.set('classDoc', deploymentId);
    const passphrase = document.querySelector('#teacherSkipPassword').value;
    if (passphrase.length < 6) {
      error.textContent = '넘기기 비밀번호를 6자 이상 입력해 주세요.';
      document.querySelector('#teacherSkipPassword').focus();
      return;
    }
    if (!window.crypto?.subtle || !window.crypto?.getRandomValues) {
      error.textContent = '안전한 비밀번호 기능을 사용할 수 없는 브라우저예요. 최신 브라우저에서 다시 열어 주세요.';
      return;
    }
    const saltBytes = new Uint8Array(16);
    window.crypto.getRandomValues(saltBytes);
    const salt = bytesToBase64Url(saltBytes);
    const passHash = await hashSkipPassword(salt, passphrase);
    shareUrl.searchParams.set('skipSalt', salt);
    shareUrl.searchParams.set('skipHash', passHash);
    const shareLink = shareUrl.toString();
    document.querySelector('#studentShareUrl').value = shareLink;
    document.querySelector('#openStudentLink').href = shareLink;
    document.querySelector('#shareLinkPanel').hidden = false;
    renderStudentQrCode(shareLink);
    localStorage.setItem('book-step-apps-script-url', normalizeAppsScriptUrl(deploymentId));
    document.querySelector('#teacherSkipPassword').value = '';
    error.textContent = '학생용 주소와 넘기기 비밀번호를 설정했어요. 비밀번호는 링크와 따로 학생에게 알려 주세요.';
  });

  function renderStudentQrCode(shareLink) {
    const target = document.querySelector('#studentQrCode');
    const message = document.querySelector('#studentQrMessage');
    target.replaceChildren();
    if (typeof window.QRCode !== 'function') {
      message.textContent = 'QR 코드를 불러오지 못했어요. 위의 학생용 주소를 복사해 공유해 주세요.';
      return;
    }
    try {
      new window.QRCode(target, {
        text: shareLink,
        width: 192,
        height: 192,
        colorDark: '#25382b',
        colorLight: '#ffffff',
        correctLevel: window.QRCode.CorrectLevel.M
      });
      message.textContent = 'QR 코드가 생성됐어요. 카메라로 스캔하면 학생용 링크가 열려요.';
    } catch (_) {
      message.textContent = 'QR 코드를 만들지 못했어요. 위의 학생용 주소를 복사해 공유해 주세요.';
    }
  }

  document.querySelector('#copyStudentLink').addEventListener('click', async () => {
    const button = document.querySelector('#copyStudentLink');
    const link = document.querySelector('#studentShareUrl').value;
    try {
      await navigator.clipboard.writeText(link);
      button.textContent = '복사했어요';
    } catch (_) {
      document.querySelector('#studentShareUrl').select();
      document.execCommand('copy');
      button.textContent = '주소를 복사했어요';
    }
  });

  if (!initialDeploymentId) document.querySelector('#appsScriptUrl').value = storedAppsScriptUrl;
  document.querySelector('#saveAppsScriptUrl').addEventListener('click', () => {
    const input = document.querySelector('#appsScriptUrl');
    const value = input.value.trim();
    const endpoint = normalizeAppsScriptUrl(value);
    if (!endpoint) {
      document.querySelector('#summaryGuard').textContent = '배포 ID 또는 https://script.google.com/macros/s/.../exec 형식의 웹 앱 URL을 입력해 주세요.';
      input.focus();
      return;
    }
    localStorage.setItem('book-step-apps-script-url', endpoint);
    input.value = endpoint;
    document.querySelector('#summaryGuard').textContent = '배포 ID를 웹 앱 주소로 바꿔 이 기기에 저장했어요. 이제 제출할 수 있어요.';
  });
  renderTimer();
})();
