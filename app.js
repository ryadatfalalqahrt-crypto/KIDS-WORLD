// المنطق التفاعلي لموقع عالم المرح للأطفال
(function () {
  const { categories, pictures, stories, riddles } = window.KIDS_DATA;

  // ---------- الحالة والتخزين المحلي ----------
  const STORAGE_KEYS = {
    stars: 'kidsWorld_stars',
    completedStories: 'kidsWorld_completedStories',
    likes: 'kidsWorld_likes',
    likedIds: 'kidsWorld_likedIds',
    sound: 'kidsWorld_sound',
  };

  const state = {
    stars: Number(localStorage.getItem(STORAGE_KEYS.stars) || 0),
    soundEnabled: localStorage.getItem(STORAGE_KEYS.sound) !== 'false',
    completedStories: JSON.parse(localStorage.getItem(STORAGE_KEYS.completedStories) || '[]'),
    customLikes: JSON.parse(localStorage.getItem(STORAGE_KEYS.likes) || '{}'),
    likedIds: JSON.parse(localStorage.getItem(STORAGE_KEYS.likedIds) || '[]'),
    activeCategory: 'all',
    currentPicIndex: 0,
    currentStory: null,
    currentStoryPage: 0,
    storyFontSize: 1.24,
  };

  // ---------- عناصر DOM ----------
  const starCountEl = document.getElementById('starCount');
  const starBadgeEl = document.querySelector('.star-badge');
  const soundToggleBtn = document.getElementById('soundToggle');
  const soundIconEl = document.getElementById('soundIcon');
  const navToggleBtn = document.getElementById('navToggle');
  const mainNavEl = document.getElementById('mainNav');
  const toastEl = document.getElementById('toast');

  // ---------- الصوت عبر Web Audio API ----------
  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx && (window.AudioContext || window.webkitAudioContext)) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(freq, duration, type = 'sine', delay = 0, gainVal = 0.11) {
    if (!state.soundEnabled) return;
    const ctx = getAudioCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(gainVal, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }

  const sfx = {
    pop: () => playTone(520, 0.08, 'triangle', 0, 0.09),
    flip: () => playTone(660, 0.07, 'sine', 0, 0.07),
    oops: () => {
      playTone(280, 0.14, 'sawtooth', 0, 0.05);
      playTone(210, 0.18, 'sawtooth', 0.1, 0.05);
    },
    win: () => {
      playTone(523.25, 0.12, 'triangle', 0, 0.11);
      playTone(659.25, 0.12, 'triangle', 0.1, 0.11);
      playTone(783.99, 0.14, 'triangle', 0.2, 0.11);
      playTone(1046.5, 0.26, 'triangle', 0.3, 0.12);
    },
  };

  // ---------- النجوم والإشعارات والقصاصات الملونة ----------
  function renderStars() {
    starCountEl.textContent = state.stars;
  }

  function addStars(amount, reason) {
    state.stars += amount;
    localStorage.setItem(STORAGE_KEYS.stars, String(state.stars));
    renderStars();
    starBadgeEl.classList.add('bump');
    setTimeout(() => starBadgeEl.classList.remove('bump'), 450);
    if (reason) {
      showToast(`${reason} (+${amount} ⭐)`);
    }
  }

  let toastTimer = null;
  function showToast(message) {
    toastEl.textContent = message;
    toastEl.classList.remove('hidden');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.add('hidden'), 2800);
  }

  function launchConfetti() {
    const canvas = document.getElementById('confettiCanvas');
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    const colors = ['#ff6b5b', '#ffb830', '#38b6ff', '#2ec4b6', '#845ec2'];
    const pieces = Array.from({ length: 85 }, () => ({
      x: Math.random() * canvas.width,
      y: -20 - Math.random() * 140,
      w: 8 + Math.random() * 8,
      h: 8 + Math.random() * 8,
      vy: 3 + Math.random() * 4.5,
      vx: (Math.random() - 0.5) * 3.5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 0.2,
      color: colors[Math.floor(Math.random() * colors.length)],
    }));

    let frames = 0;
    function tick() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      pieces.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      });
      frames += 1;
      if (frames < 120) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
      }
    }
    requestAnimationFrame(tick);
  }

  // ---------- النطق الصوتي باللغة العربية ----------
  function stopSpeaking() {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
  }

  // ---------- تشغيل التسجيلات الصوتية الجاهزة ----------
  let narrationAudio = null;
  let narrationToken = 0;

  function stopNarration() {
    narrationToken += 1;
    if (!narrationAudio) return;
    const audio = narrationAudio;
    narrationAudio = null;
    try {
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    } catch (err) {
      /* تجاهل أي خطأ أثناء الإيقاف */
    }
  }

  function stopAllAudio() {
    stopSpeaking();
    stopNarration();
  }

  function playClip(url, fallbackText) {
    stopNarration();
    stopSpeaking();
    if (!url || typeof window.Audio !== 'function') {
      speakArabic(fallbackText);
      return;
    }
    const token = narrationToken;
    let fellBack = false;
    const fallback = () => {
      if (fellBack) return;
      fellBack = true;
      if (token === narrationToken) speakArabic(fallbackText);
    };
    let audio;
    try {
      audio = new window.Audio(url);
    } catch (err) {
      fallback();
      return;
    }
    narrationAudio = audio;
    audio.preload = 'auto';
    audio.addEventListener('ended', () => {
      if (narrationAudio === audio) narrationAudio = null;
    });
    audio.addEventListener('error', () => {
      if (narrationAudio === audio) narrationAudio = null;
      fallback();
    });
    const started = audio.play();
    if (started && typeof started.catch === 'function') {
      started.catch(() => {
        if (narrationAudio === audio) narrationAudio = null;
        fallback();
      });
    }
  }

  function speakArabic(text) {
    if (!('speechSynthesis' in window)) {
      showToast('متصفحك لا يدعم القراءة الصوتية حالياً.');
      return;
    }
    stopSpeaking();
    const utter = new SpeechSynthesisUtterance(text);
    const voices = window.speechSynthesis.getVoices();
    const arVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('ar'));
    if (arVoice) utter.voice = arVoice;
    utter.lang = 'ar-SA';
    utter.rate = 0.92;
    utter.pitch = 1.05;
    window.speechSynthesis.speak(utter);
  }

  // ---------- شريط التنقل والصوت ----------
  function updateSoundUI() {
    soundToggleBtn.setAttribute('aria-pressed', String(state.soundEnabled));
    soundIconEl.textContent = state.soundEnabled ? '🔊' : '🔇';
  }

  soundToggleBtn.addEventListener('click', () => {
    state.soundEnabled = !state.soundEnabled;
    localStorage.setItem(STORAGE_KEYS.sound, String(state.soundEnabled));
    updateSoundUI();
    if (state.soundEnabled) sfx.pop();
  });

  navToggleBtn.addEventListener('click', () => {
    const isOpen = mainNavEl.classList.toggle('open');
    navToggleBtn.setAttribute('aria-expanded', String(isOpen));
  });

  mainNavEl.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      mainNavEl.classList.remove('open');
      navToggleBtn.setAttribute('aria-expanded', 'false');
    });
  });

  document.getElementById('resetStarsBtn').addEventListener('click', () => {
    state.stars = 0;
    state.completedStories = [];
    localStorage.setItem(STORAGE_KEYS.stars, '0');
    localStorage.setItem(STORAGE_KEYS.completedStories, '[]');
    renderStars();
    renderStories();
    showToast('تم تصفير النجوم، ابدأ مغامرة جديدة!');
  });

  // ==========================================================
  // 1. معرض الصور التفاعلي
  // ==========================================================
  const galleryGridEl = document.getElementById('galleryGrid');
  const galleryFiltersEl = document.getElementById('galleryFilters');
  const galleryModalEl = document.getElementById('galleryModal');
  const modalPicImg = document.getElementById('modalPicImg');
  const modalPicTitle = document.getElementById('modalPicTitle');
  const modalPicCategory = document.getElementById('modalPicCategory');
  const modalPicFact = document.getElementById('modalPicFact');
  const modalPicLikes = document.getElementById('modalPicLikes');

  function getLikesCount(pic) {
    return state.customLikes[pic.id] ?? pic.likes;
  }

  function getFilteredPictures() {
    if (state.activeCategory === 'all') return pictures;
    return pictures.filter((p) => p.category === state.activeCategory);
  }

  function renderGallery() {
    const list = getFilteredPictures();
    galleryGridEl.innerHTML = '';
    list.forEach((pic, index) => {
      const liked = state.likedIds.includes(pic.id);
      const card = document.createElement('article');
      card.className = 'pic-card';
      card.innerHTML = `
        <div class="pic-thumb-wrap" data-index="${index}">
          <img src="${pic.image}" alt="${pic.title}" loading="lazy" />
          <span class="pic-cat-tag">${categories[pic.category]}</span>
        </div>
        <div class="pic-card-body">
          <h3>${pic.title}</h3>
          <div class="pic-card-actions">
            <button type="button" class="btn-like-mini" data-like="${pic.id}">
              ${liked ? '❤️' : '🤍'} <span>${getLikesCount(pic)}</span>
            </button>
            <button type="button" class="btn-discover-mini" data-open="${index}">
              اكتشف المعلومة ✨
            </button>
          </div>
        </div>
      `;
      galleryGridEl.appendChild(card);
    });
  }

  function toggleLike(picId) {
    const pic = pictures.find((p) => p.id === picId);
    if (!pic) return;
    const isLiked = state.likedIds.includes(picId);
    let current = getLikesCount(pic);
    if (isLiked) {
      state.likedIds = state.likedIds.filter((id) => id !== picId);
      current = Math.max(0, current - 1);
    } else {
      state.likedIds.push(picId);
      current += 1;
      sfx.pop();
    }
    state.customLikes[picId] = current;
    localStorage.setItem(STORAGE_KEYS.likes, JSON.stringify(state.customLikes));
    localStorage.setItem(STORAGE_KEYS.likedIds, JSON.stringify(state.likedIds));
    renderGallery();
    if (!galleryModalEl.classList.contains('hidden')) {
      const list = getFilteredPictures();
      if (list[state.currentPicIndex]?.id === picId) {
        modalPicLikes.textContent = current;
      }
    }
  }

  function openGalleryModal(index) {
    const list = getFilteredPictures();
    if (!list.length) return;
    stopAllAudio();
    state.currentPicIndex = (index + list.length) % list.length;
    const pic = list[state.currentPicIndex];
    modalPicImg.src = pic.image;
    modalPicImg.alt = pic.title;
    modalPicTitle.textContent = pic.title;
    modalPicCategory.textContent = categories[pic.category];
    modalPicFact.textContent = pic.fact;
    modalPicLikes.textContent = getLikesCount(pic);
    galleryModalEl.classList.remove('hidden');
    sfx.pop();
  }

  function closeGalleryModal() {
    galleryModalEl.classList.add('hidden');
    stopAllAudio();
  }

  galleryFiltersEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.filter-btn');
    if (!btn) return;
    galleryFiltersEl.querySelectorAll('.filter-btn').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    state.activeCategory = btn.dataset.category;
    sfx.pop();
    renderGallery();
  });

  galleryGridEl.addEventListener('click', (e) => {
    const likeBtn = e.target.closest('[data-like]');
    if (likeBtn) {
      toggleLike(likeBtn.dataset.like);
      return;
    }
    const openTarget = e.target.closest('[data-open], [data-index]');
    if (openTarget) {
      const idx = Number(openTarget.dataset.open ?? openTarget.dataset.index);
      openGalleryModal(idx);
    }
  });

  document.getElementById('closeGalleryModal').addEventListener('click', closeGalleryModal);
  document.getElementById('prevPicBtn').addEventListener('click', () => openGalleryModal(state.currentPicIndex - 1));
  document.getElementById('nextPicBtn').addEventListener('click', () => openGalleryModal(state.currentPicIndex + 1));
  document.getElementById('likePicBtn').addEventListener('click', () => {
    const list = getFilteredPictures();
    const pic = list[state.currentPicIndex];
    if (pic) toggleLike(pic.id);
  });
  document.getElementById('speakFactBtn').addEventListener('click', () => {
    const list = getFilteredPictures();
    const pic = list[state.currentPicIndex];
    if (pic) playClip(`audio/fact-${pic.id}.mp3`, `${pic.title}. هل تعلم؟ ${pic.fact}`);
  });
  galleryModalEl.addEventListener('click', (e) => {
    if (e.target === galleryModalEl) closeGalleryModal();
  });

  // ==========================================================
  // 2. مكتبة القصص التفاعلية
  // ==========================================================
  const storiesGridEl = document.getElementById('storiesGrid');
  const storyModalEl = document.getElementById('storyModal');
  const storyModalTitle = document.getElementById('storyModalTitle');
  const storyModalMoral = document.getElementById('storyModalMoral');
  const storyPageImg = document.getElementById('storyPageImg');
  const storySceneEmoji = document.getElementById('storySceneEmoji');
  const storyPageIndicator = document.getElementById('storyPageIndicator');
  const storyPageText = document.getElementById('storyPageText');
  const storyDotsEl = document.getElementById('storyDots');
  const storyPrevBtn = document.getElementById('storyPrevBtn');
  const storyNextBtn = document.getElementById('storyNextBtn');

  function renderStories() {
    storiesGridEl.innerHTML = '';
    stories.forEach((story) => {
      const isDone = state.completedStories.includes(story.id);
      const card = document.createElement('article');
      card.className = 'story-card';
      card.innerHTML = `
        <div class="story-cover">
          <img src="${story.cover}" alt="${story.title}" loading="lazy" />
          ${isDone ? '<span class="story-done-badge">✓ تمت قراءتها ⭐</span>' : ''}
        </div>
        <div class="story-body">
          <div class="story-meta">
            <span class="meta-pill">👶 ${story.age}</span>
            <span class="meta-pill">⏱️ ${story.duration}</span>
            <span class="meta-moral">${story.moral}</span>
          </div>
          <h3>${story.title}</h3>
          <p>${story.summary}</p>
          <button type="button" class="btn-toy btn-coral" data-story-id="${story.id}">
            ${isDone ? '📖 اقرأها مرة أخرى' : '📖 اقرأ القصة الآن'}
          </button>
        </div>
      `;
      storiesGridEl.appendChild(card);
    });
  }

  function renderStoryPage() {
    const story = state.currentStory;
    if (!story) return;
    stopAllAudio();
    const total = story.pages.length;
    const page = story.pages[state.currentStoryPage];

    storyModalTitle.textContent = story.title;
    storyModalMoral.textContent = story.moral;
    storyPageImg.src = story.cover;
    storyPageImg.alt = story.title;
    storySceneEmoji.textContent = page.emoji;
    storyPageIndicator.textContent = `صفحة ${state.currentStoryPage + 1} من ${total}`;
    storyPageText.textContent = page.text;
    storyPageText.style.fontSize = `${state.storyFontSize}rem`;

    storyDotsEl.innerHTML = '';
    for (let i = 0; i < total; i += 1) {
      const dot = document.createElement('span');
      dot.className = `story-dot ${i === state.currentStoryPage ? 'active' : ''}`;
      storyDotsEl.appendChild(dot);
    }

    storyPrevBtn.disabled = state.currentStoryPage === 0;
    storyPrevBtn.style.opacity = state.currentStoryPage === 0 ? '0.45' : '1';

    if (state.currentStoryPage === total - 1) {
      storyNextBtn.textContent = '🎉 أنهيت القصة!';
      storyNextBtn.classList.remove('btn-coral');
      storyNextBtn.classList.add('btn-mint');
    } else {
      storyNextBtn.textContent = 'الصفحة التالية ⬅️';
      storyNextBtn.classList.remove('btn-mint');
      storyNextBtn.classList.add('btn-coral');
    }
  }

  function openStory(storyId) {
    const story = stories.find((s) => s.id === storyId);
    if (!story) return;
    state.currentStory = story;
    state.currentStoryPage = 0;
    renderStoryPage();
    storyModalEl.classList.remove('hidden');
    sfx.pop();
  }

  function closeStoryModal() {
    storyModalEl.classList.add('hidden');
    stopAllAudio();
  }

  storiesGridEl.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-story-id]');
    if (btn) openStory(btn.dataset.storyId);
  });

  storyPrevBtn.addEventListener('click', () => {
    if (state.currentStoryPage > 0) {
      stopSpeaking();
      state.currentStoryPage -= 1;
      sfx.flip();
      renderStoryPage();
    }
  });

  storyNextBtn.addEventListener('click', () => {
    if (!state.currentStory) return;
    stopSpeaking();
    const total = state.currentStory.pages.length;
    if (state.currentStoryPage < total - 1) {
      state.currentStoryPage += 1;
      sfx.flip();
      renderStoryPage();
    } else {
      const id = state.currentStory.id;
      const alreadyDone = state.completedStories.includes(id);
      if (!alreadyDone) {
        state.completedStories.push(id);
        localStorage.setItem(STORAGE_KEYS.completedStories, JSON.stringify(state.completedStories));
        addStars(2, 'رائع! أتممت قراءة القصة');
      } else {
        showToast('أحسنت! استمتعت بقراءة القصة مجدداً 🌟');
      }
      sfx.win();
      launchConfetti();
      renderStories();
      closeStoryModal();
    }
  });

  document.getElementById('fontIncreaseBtn').addEventListener('click', () => {
    state.storyFontSize = Math.min(1.65, +(state.storyFontSize + 0.1).toFixed(2));
    storyPageText.style.fontSize = `${state.storyFontSize}rem`;
    sfx.pop();
  });

  document.getElementById('fontDecreaseBtn').addEventListener('click', () => {
    state.storyFontSize = Math.max(1.0, +(state.storyFontSize - 0.1).toFixed(2));
    storyPageText.style.fontSize = `${state.storyFontSize}rem`;
    sfx.pop();
  });

  document.getElementById('speakStoryBtn').addEventListener('click', () => {
    if (!state.currentStory) return;
    const page = state.currentStory.pages[state.currentStoryPage];
    if (!page) return;
    playClip(`audio/story-${state.currentStory.id}-${state.currentStoryPage}.mp3`, page.text);
  });

  document.getElementById('closeStoryModal').addEventListener('click', closeStoryModal);
  storyModalEl.addEventListener('click', (e) => {
    if (e.target === storyModalEl) closeStoryModal();
  });

  // إغلاق النوافذ بزر Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!galleryModalEl.classList.contains('hidden')) closeGalleryModal();
      if (!storyModalEl.classList.contains('hidden')) closeStoryModal();
    }
  });

  // ==========================================================
  // 3. ركن الألعاب (التبديل بين الألعاب الأربع)
  // ==========================================================
  const gameTabsEl = document.getElementById('gameTabs');
  gameTabsEl.addEventListener('click', (e) => {
    const tab = e.target.closest('.game-tab');
    if (!tab) return;
    const target = tab.dataset.game;
    gameTabsEl.querySelectorAll('.game-tab').forEach((t) => {
      t.classList.remove('active');
      t.setAttribute('aria-selected', 'false');
    });
    tab.classList.add('active');
    tab.setAttribute('aria-selected', 'true');

    document.querySelectorAll('.game-panel').forEach((p) => p.classList.remove('active'));
    document.getElementById(`panel-${target}`).classList.add('active');
    sfx.pop();
  });

  // ---------- اللعبة 1: لعبة الذاكرة ----------
  const memoryBoardEl = document.getElementById('memoryBoard');
  const memoryMovesEl = document.getElementById('memoryMoves');
  const memoryMatchesEl = document.getElementById('memoryMatches');
  const memoryTimerEl = document.getElementById('memoryTimer');
  const memoryWinBanner = document.getElementById('memoryWinBanner');
  const MEMORY_ICONS = ['🦁', '🐼', '🚀', '🦋', '🐢', '🌈', '🐙', '🦄'];

  const memory = {
    pairs: 4,
    cards: [],
    flipped: [],
    matchedCount: 0,
    moves: 0,
    locked: false,
    seconds: 0,
    timerId: null,
    started: false,
  };

  function formatTime(sec) {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  }

  function shuffle(arr) {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
  }

  function initMemoryGame(pairs = memory.pairs) {
    clearInterval(memory.timerId);
    memory.pairs = pairs;
    memory.flipped = [];
    memory.matchedCount = 0;
    memory.moves = 0;
    memory.locked = false;
    memory.seconds = 0;
    memory.started = false;

    memoryMovesEl.textContent = '0';
    memoryMatchesEl.textContent = `0 / ${pairs}`;
    memoryTimerEl.textContent = '00:00';
    memoryWinBanner.classList.add('hidden');

    const chosen = MEMORY_ICONS.slice(0, pairs);
    memory.cards = shuffle([...chosen, ...chosen]);

    memoryBoardEl.innerHTML = '';
    memory.cards.forEach((icon, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'memory-card';
      btn.dataset.index = String(index);
      btn.setAttribute('aria-label', 'بطاقة ذاكرة');
      btn.innerHTML = `
        <div class="memory-card-inner">
          <div class="memory-face memory-front">❓</div>
          <div class="memory-face memory-back">${icon}</div>
        </div>
      `;
      memoryBoardEl.appendChild(btn);
    });
  }

  memoryBoardEl.addEventListener('click', (e) => {
    const cardBtn = e.target.closest('.memory-card');
    if (!cardBtn || memory.locked) return;
    if (cardBtn.classList.contains('flipped') || cardBtn.classList.contains('matched')) return;

    if (!memory.started) {
      memory.started = true;
      memory.timerId = setInterval(() => {
        memory.seconds += 1;
        memoryTimerEl.textContent = formatTime(memory.seconds);
      }, 1000);
    }

    cardBtn.classList.add('flipped');
    sfx.flip();
    memory.flipped.push(cardBtn);

    if (memory.flipped.length === 2) {
      memory.moves += 1;
      memoryMovesEl.textContent = String(memory.moves);
      memory.locked = true;

      const [firstBtn, secondBtn] = memory.flipped;
      const firstIcon = memory.cards[Number(firstBtn.dataset.index)];
      const secondIcon = memory.cards[Number(secondBtn.dataset.index)];

      if (firstIcon === secondIcon) {
        firstBtn.classList.add('matched');
        secondBtn.classList.add('matched');
        memory.matchedCount += 1;
        memoryMatchesEl.textContent = `${memory.matchedCount} / ${memory.pairs}`;
        memory.flipped = [];
        memory.locked = false;
        sfx.pop();

        if (memory.matchedCount === memory.pairs) {
          clearInterval(memory.timerId);
          memoryWinBanner.classList.remove('hidden');
          sfx.win();
          launchConfetti();
          addStars(2, 'فزت في لعبة الذاكرة');
        }
      } else {
        setTimeout(() => {
          firstBtn.classList.remove('flipped');
          secondBtn.classList.remove('flipped');
          memory.flipped = [];
          memory.locked = false;
        }, 750);
      }
    }
  });

  document.querySelectorAll('.diff-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.diff-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      sfx.pop();
      initMemoryGame(Number(btn.dataset.pairs));
    });
  });

  document.getElementById('memoryRestart').addEventListener('click', () => {
    sfx.pop();
    initMemoryGame(memory.pairs);
  });

  // ---------- اللعبة 2: تحدي الحساب البصري ----------
  const mathPromptEl = document.getElementById('mathPrompt');
  const mathVisualBoxEl = document.getElementById('mathVisualBox');
  const mathEquationEl = document.getElementById('mathEquation');
  const mathOptionsEl = document.getElementById('mathOptions');
  const mathFeedbackEl = document.getElementById('mathFeedback');
  const mathScoreEl = document.getElementById('mathScore');
  const mathStreakEl = document.getElementById('mathStreak');

  const MATH_EMOJIS = ['🍎', '🍓', '🌟', '🍊', '🧁', '🎈'];
  const mathState = {
    score: 0,
    streak: 0,
    answer: 0,
    answered: false,
  };

  function generateMathQuestion() {
    mathState.answered = false;
    mathFeedbackEl.textContent = '';
    const isAdd = Math.random() > 0.35;
    const emoji = MATH_EMOJIS[Math.floor(Math.random() * MATH_EMOJIS.length)];
    let a = 1 + Math.floor(Math.random() * 6);
    let b = 1 + Math.floor(Math.random() * 5);

    if (!isAdd && b > a) {
      [a, b] = [b, a];
    }
    if (!isAdd && a === b) a += 1;

    mathState.answer = isAdd ? a + b : a - b;
    mathPromptEl.textContent = isAdd
      ? 'اجمع العناصر في المجموعتين، كم المجموع؟'
      : `كان لدينا ${a} ثم أخذنا ${b}، كم يتبقى؟`;

    const groupA = `<span class="math-group">${emoji.repeat(a)}</span>`;
    const groupB = `<span class="math-group">${emoji.repeat(b)}</span>`;
    const opBadge = `<span class="math-operator-badge">${isAdd ? '+' : '−'}</span>`;
    mathVisualBoxEl.innerHTML = `${groupA} ${opBadge} ${groupB}`;
    mathEquationEl.textContent = `${a} ${isAdd ? '+' : '−'} ${b} = ?`;

    const opts = new Set([mathState.answer]);
    while (opts.size < 3) {
      const candidate = Math.max(0, mathState.answer + (Math.floor(Math.random() * 5) - 2));
      opts.add(candidate);
    }

    mathOptionsEl.innerHTML = '';
    shuffle([...opts]).forEach((val) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'math-option-btn';
      btn.textContent = String(val);
      btn.dataset.val = String(val);
      mathOptionsEl.appendChild(btn);
    });
  }

  mathOptionsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.math-option-btn');
    if (!btn || mathState.answered) return;

    const chosen = Number(btn.dataset.val);
    mathState.answered = true;

    if (chosen === mathState.answer) {
      btn.classList.add('correct');
      mathState.score += 1;
      mathState.streak += 1;
      mathScoreEl.textContent = String(mathState.score);
      mathStreakEl.textContent = `${mathState.streak} 🔥`;
      mathFeedbackEl.textContent = '🎉 أحسنت يا عبقري! إجابة صحيحة!';
      mathFeedbackEl.style.color = '#0d6d63';
      sfx.win();
      if (mathState.streak % 3 === 0) {
        addStars(1, 'سلسلة 3 إجابات صحيحة في الحساب');
        launchConfetti();
      }
      setTimeout(generateMathQuestion, 1300);
    } else {
      btn.classList.add('wrong');
      mathState.streak = 0;
      mathStreakEl.textContent = '0 🔥';
      mathFeedbackEl.textContent = `قريب جداً! الإجابة الصحيحة هي ${mathState.answer}. جرّب السؤال التالي!`;
      mathFeedbackEl.style.color = '#b83729';
      sfx.oops();
      mathOptionsEl.querySelectorAll('.math-option-btn').forEach((b) => {
        if (Number(b.dataset.val) === mathState.answer) b.classList.add('correct');
      });
    }
  });

  document.getElementById('mathNextBtn').addEventListener('click', () => {
    sfx.pop();
    generateMathQuestion();
  });

  // ---------- اللعبة 3: مرسم الأطفال (لوحة التلوين والرسم) ----------
  const drawCanvas = document.getElementById('drawCanvas');
  const drawCtx = drawCanvas.getContext('2d');
  const colorSwatchesEl = document.getElementById('colorSwatches');
  const brushSizesEl = document.getElementById('brushSizes');
  const eraserBtn = document.getElementById('eraserBtn');

  const PALETTE = [
    '#ff595e', '#ff924c', '#ffca3a', '#8ac926',
    '#1982c4', '#6a4c93', '#ff70a6', '#2ec4b6',
    '#8d5524', '#2a2438',
  ];

  const drawState = {
    color: PALETTE[0],
    size: 12,
    erasing: false,
    drawing: false,
    template: 'free',
  };

  function renderPalette() {
    colorSwatchesEl.innerHTML = '';
    PALETTE.forEach((hex, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `swatch-btn ${idx === 0 ? 'active' : ''}`;
      btn.style.backgroundColor = hex;
      btn.dataset.color = hex;
      btn.setAttribute('aria-label', `لون ${idx + 1}`);
      colorSwatchesEl.appendChild(btn);
    });
  }

  function drawTemplateScene(templateName) {
    drawCtx.fillStyle = '#ffffff';
    drawCtx.fillRect(0, 0, drawCanvas.width, drawCanvas.height);

    if (templateName === 'free') return;

    drawCtx.save();
    drawCtx.strokeStyle = '#2a2438';
    drawCtx.lineWidth = 4;
    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';

    if (templateName === 'rocket') {
      // جسم الصاروخ
      drawCtx.beginPath();
      drawCtx.moveTo(340, 60);
      drawCtx.quadraticCurveTo(420, 150, 395, 290);
      drawCtx.lineTo(285, 290);
      drawCtx.quadraticCurveTo(260, 150, 340, 60);
      drawCtx.stroke();
      // نافذة
      drawCtx.beginPath();
      drawCtx.arc(340, 175, 34, 0, Math.PI * 2);
      drawCtx.stroke();
      // أجنحة
      drawCtx.beginPath();
      drawCtx.moveTo(288, 240);
      drawCtx.lineTo(240, 310);
      drawCtx.lineTo(286, 290);
      drawCtx.moveTo(392, 240);
      drawCtx.lineTo(440, 310);
      drawCtx.lineTo(394, 290);
      drawCtx.stroke();
      // لهب
      drawCtx.beginPath();
      drawCtx.moveTo(305, 290);
      drawCtx.lineTo(340, 365);
      drawCtx.lineTo(375, 290);
      drawCtx.stroke();
      // نجوم وكوكب
      drawCtx.beginPath();
      drawCtx.arc(140, 120, 38, 0, Math.PI * 2);
      drawCtx.stroke();
      drawCtx.beginPath();
      drawCtx.ellipse(140, 120, 62, 16, -0.3, 0, Math.PI * 2);
      drawCtx.stroke();
    } else if (templateName === 'butterfly') {
      // جسم الفراشة
      drawCtx.beginPath();
      drawCtx.ellipse(340, 225, 18, 95, 0, 0, Math.PI * 2);
      drawCtx.stroke();
      drawCtx.beginPath();
      drawCtx.arc(340, 110, 24, 0, Math.PI * 2);
      drawCtx.stroke();
      // قرون استشعار
      drawCtx.beginPath();
      drawCtx.moveTo(332, 88);
      drawCtx.quadraticCurveTo(305, 50, 288, 62);
      drawCtx.moveTo(348, 88);
      drawCtx.quadraticCurveTo(375, 50, 392, 62);
      drawCtx.stroke();
      // أجنحة عليا
      drawCtx.beginPath();
      drawCtx.ellipse(245, 165, 80, 62, -0.3, 0, Math.PI * 2);
      drawCtx.stroke();
      drawCtx.beginPath();
      drawCtx.ellipse(435, 165, 80, 62, 0.3, 0, Math.PI * 2);
      drawCtx.stroke();
      // أجنحة سفلى
      drawCtx.beginPath();
      drawCtx.ellipse(260, 275, 62, 52, 0.25, 0, Math.PI * 2);
      drawCtx.stroke();
      drawCtx.beginPath();
      drawCtx.ellipse(420, 275, 62, 52, -0.25, 0, Math.PI * 2);
      drawCtx.stroke();
      // دوائر الزينة
      drawCtx.beginPath();
      drawCtx.arc(235, 160, 22, 0, Math.PI * 2);
      drawCtx.stroke();
      drawCtx.beginPath();
      drawCtx.arc(445, 160, 22, 0, Math.PI * 2);
      drawCtx.stroke();
    } else if (templateName === 'house') {
      // جسم البيت
      drawCtx.strokeRect(210, 190, 260, 165);
      // السقف
      drawCtx.beginPath();
      drawCtx.moveTo(185, 190);
      drawCtx.lineTo(340, 80);
      drawCtx.lineTo(495, 190);
      drawCtx.closePath();
      drawCtx.stroke();
      // الباب
      drawCtx.strokeRect(310, 255, 60, 100);
      // نافذتان
      drawCtx.strokeRect(235, 225, 48, 48);
      drawCtx.strokeRect(397, 225, 48, 48);
      // الشمس
      drawCtx.beginPath();
      drawCtx.arc(560, 88, 36, 0, Math.PI * 2);
      drawCtx.stroke();
      // شجرة
      drawCtx.strokeRect(105, 255, 26, 100);
      drawCtx.beginPath();
      drawCtx.arc(118, 220, 48, 0, Math.PI * 2);
      drawCtx.stroke();
    }

    drawCtx.restore();
  }

  function getCanvasPos(e) {
    const rect = drawCanvas.getBoundingClientRect();
    const scaleX = drawCanvas.width / rect.width;
    const scaleY = drawCanvas.height / rect.height;
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    };
  }

  drawCanvas.addEventListener('pointerdown', (e) => {
    drawState.drawing = true;
    drawCanvas.setPointerCapture(e.pointerId);
    const pos = getCanvasPos(e);
    drawCtx.beginPath();
    drawCtx.moveTo(pos.x, pos.y);
    drawCtx.lineCap = 'round';
    drawCtx.lineJoin = 'round';
    drawCtx.lineWidth = drawState.size;
    drawCtx.strokeStyle = drawState.erasing ? '#ffffff' : drawState.color;
    drawCtx.lineTo(pos.x + 0.1, pos.y + 0.1);
    drawCtx.stroke();
  });

  drawCanvas.addEventListener('pointermove', (e) => {
    if (!drawState.drawing) return;
    const pos = getCanvasPos(e);
    drawCtx.lineTo(pos.x, pos.y);
    drawCtx.stroke();
  });

  function stopDrawing() {
    drawState.drawing = false;
  }

  drawCanvas.addEventListener('pointerup', stopDrawing);
  drawCanvas.addEventListener('pointercancel', stopDrawing);

  colorSwatchesEl.addEventListener('click', (e) => {
    const swatch = e.target.closest('.swatch-btn');
    if (!swatch) return;
    drawState.color = swatch.dataset.color;
    drawState.erasing = false;
    eraserBtn.classList.remove('active');
    colorSwatchesEl.querySelectorAll('.swatch-btn').forEach((s) => s.classList.remove('active'));
    swatch.classList.add('active');
    sfx.pop();
  });

  brushSizesEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.size-btn');
    if (!btn) return;
    if (btn === eraserBtn) {
      drawState.erasing = !drawState.erasing;
      eraserBtn.classList.toggle('active', drawState.erasing);
      sfx.pop();
      return;
    }
    drawState.size = Number(btn.dataset.size);
    drawState.erasing = false;
    eraserBtn.classList.remove('active');
    brushSizesEl.querySelectorAll('.size-btn[data-size]').forEach((b) => b.classList.remove('active'));
    btn.classList.add('active');
    sfx.pop();
  });

  document.querySelectorAll('.tpl-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tpl-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      drawState.template = btn.dataset.template;
      drawTemplateScene(drawState.template);
      sfx.pop();
    });
  });

  document.getElementById('clearCanvasBtn').addEventListener('click', () => {
    drawTemplateScene(drawState.template);
    sfx.pop();
  });

  document.getElementById('saveCanvasBtn').addEventListener('click', () => {
    const link = document.createElement('a');
    link.download = 'my-drawing.png';
    link.href = drawCanvas.toDataURL('image/png');
    link.click();
    sfx.win();
    addStars(1, 'لوحة فنية رائعة');
  });

  // ---------- اللعبة 4: لغز من أنا؟ ----------
  const riddleQuestionEl = document.getElementById('riddleQuestion');
  const riddleHintEl = document.getElementById('riddleHint');
  const riddleOptionsEl = document.getElementById('riddleOptions');
  const riddleFeedbackEl = document.getElementById('riddleFeedback');
  const riddleSolvedEl = document.getElementById('riddleSolved');

  const riddleState = {
    index: 0,
    solved: 0,
    answered: false,
  };

  function renderRiddle() {
    const item = riddles[riddleState.index];
    riddleState.answered = false;
    riddleQuestionEl.textContent = item.question;
    riddleHintEl.textContent = `💡 تلميح: ${item.hint}`;
    riddleHintEl.classList.add('hidden');
    riddleFeedbackEl.textContent = '';

    riddleOptionsEl.innerHTML = '';
    item.options.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'riddle-opt-btn';
      btn.dataset.id = opt.id;
      btn.innerHTML = `<span>${opt.emoji}</span> <span>${opt.label}</span>`;
      riddleOptionsEl.appendChild(btn);
    });
  }

  riddleOptionsEl.addEventListener('click', (e) => {
    const btn = e.target.closest('.riddle-opt-btn');
    if (!btn || riddleState.answered) return;

    const item = riddles[riddleState.index];
    riddleState.answered = true;

    if (btn.dataset.id === item.answer) {
      btn.classList.add('correct');
      riddleState.solved += 1;
      riddleSolvedEl.textContent = String(riddleState.solved);
      riddleFeedbackEl.textContent = '🌟 ذكي جداً! عرفت الحيوان الصحيح!';
      riddleFeedbackEl.style.color = '#0d6d63';
      sfx.win();
      addStars(1, 'حللت اللغز بنجاح');
    } else {
      btn.classList.add('wrong');
      const rightOpt = item.options.find((o) => o.id === item.answer);
      riddleFeedbackEl.textContent = `محاولة جيدة! الإجابة الصحيحة هي: ${rightOpt.label} ${rightOpt.emoji}`;
      riddleFeedbackEl.style.color = '#b83729';
      sfx.oops();
      riddleOptionsEl.querySelectorAll('.riddle-opt-btn').forEach((b) => {
        if (b.dataset.id === item.answer) b.classList.add('correct');
      });
    }
  });

  document.getElementById('riddleHintBtn').addEventListener('click', () => {
    riddleHintEl.classList.remove('hidden');
    sfx.pop();
  });

  document.getElementById('riddleNextBtn').addEventListener('click', () => {
    riddleState.index = (riddleState.index + 1) % riddles.length;
    sfx.pop();
    renderRiddle();
  });

  // ---------- التشغيل الابتدائي ----------
  renderStars();
  updateSoundUI();
  renderGallery();
  renderStories();
  initMemoryGame(4);
  generateMathQuestion();
  renderPalette();
  drawTemplateScene('free');
  renderRiddle();
})();
