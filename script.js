const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const pageMap = {
  home: 'index.html',
  about: 'about.html',
  projects: 'projects.html'
};

const navLinks = document.querySelectorAll('.nav-link');
navLinks.forEach((link) => {
  const href = link.getAttribute('href');
  if (href === pageMap[document.body.dataset.page]) {
    link.classList.add('active');
  }
});

const createParticles = () => {
  const container = document.querySelector('.particles-bg');
  if (!container) return;

  const setParticleLayerWidth = () => {
    container.style.width = `${document.documentElement.clientWidth}px`;
  };
  setParticleLayerWidth();
  window.addEventListener('resize', setParticleLayerWidth);

  const total = prefersReducedMotion ? 16 : 36;
  for (let index = 0; index < total; index += 1) {
    const particle = document.createElement('span');
    particle.className = 'particle';
    particle.style.left = `${Math.random() * Math.max(0, container.clientWidth - 6)}px`;
    particle.style.top = `${Math.random() * 100}%`;
    particle.style.animationDelay = `${Math.random() * 12}s`;
    particle.style.animationDuration = `${9 + Math.random() * 12}s`;
    particle.style.opacity = `${0.25 + Math.random() * 0.7}`;
    container.appendChild(particle);
  }
};

const playTone = () => {
  const soundButton = document.getElementById('soundToggle');
  if (!soundButton || !soundButton.classList.contains('is-active')) return;

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) return;

  const context = new AudioCtx();
  const oscillator = context.createOscillator();
  const gainNode = context.createGain();

  oscillator.type = 'square';
  oscillator.frequency.value = 660;
  gainNode.gain.value = 0.02;

  oscillator.connect(gainNode);
  gainNode.connect(context.destination);

  oscillator.start();
  oscillator.stop(context.currentTime + 0.05);

  setTimeout(() => {
    context.close();
  }, 150);
};

const initSoundToggle = () => {
  const soundButton = document.getElementById('soundToggle');
  if (!soundButton) return;

  const soundIcon = soundButton.querySelector('.sound-icon');

  soundButton.addEventListener('click', () => {
    const enabled = soundButton.classList.toggle('is-active');
    soundButton.setAttribute('aria-pressed', String(enabled));
    soundIcon.textContent = enabled ? '🔊' : '🔇';

    if (enabled) {
      playTone();
    }
  });
};

const initBackgroundMusic = () => {
  const musicToggle = document.getElementById('musicToggle');
  const musicMute = document.getElementById('musicMute');
  if (!musicToggle || !musicMute) return;

  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  const storage = {
    read(key, fallback) {
      try {
        const value = window.localStorage.getItem(key);
        return value === null ? fallback : value;
      } catch (error) {
        console.warn(`Unable to read music preference "${key}".`, error);
        return fallback;
      }
    },
    write(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch (error) {
        console.warn(`Unable to save music preference "${key}".`, error);
      }
    }
  };
  const melody = [
    659, null, 784, null, 880, null, 784, null,
    659, null, 523, null, 587, null, 659, null,
    784, null, 880, null, 988, null, 880, null,
    784, null, 659, null, 587, null, 523, null
  ];
  const bass = [
    131, null, null, 131, 196, null, null, 196,
    165, null, null, 165, 196, null, null, 196,
    110, null, null, 110, 165, null, null, 165,
    147, null, null, 147, 196, null, null, 196
  ];
  const stepDuration = 60 / 112 / 2;
  const loopDuration = melody.length * stepDuration;
  let audioContext = null;
  let masterGain = null;
  let scheduler = null;
  let nextStep = 0;
  let nextStepTime = 0;
  let playing = false;
  let muted = storage.read('circuitQuestMusicMuted', 'false') === 'true';
  let savedPlaying = storage.read('circuitQuestMusicPlaying', 'false') === 'true';
  let position = Number(storage.read('circuitQuestMusicPosition', '0')) || 0;
  let startedAt = Number(storage.read('circuitQuestMusicStartedAt', '0')) || 0;

  const updateControls = () => {
    musicToggle.classList.toggle('is-active', playing);
    musicToggle.setAttribute('aria-pressed', String(playing));
    musicToggle.setAttribute('aria-label', playing ? 'Pause background music' : 'Play background music');
    musicToggle.title = playing ? 'Pause background music' : 'Play background music';
    musicToggle.querySelector('span').textContent = playing ? 'Ⅱ' : '♫';
    musicMute.classList.toggle('is-muted', muted);
    musicMute.setAttribute('aria-pressed', String(muted));
    musicMute.setAttribute('aria-label', muted ? 'Unmute background music' : 'Mute background music');
    musicMute.title = muted ? 'Unmute background music' : 'Mute background music';
    musicMute.querySelector('span').textContent = muted ? '×' : '♪';
  };

  const positionAt = (time) => {
    if (!startedAt) return position;
    return ((time - startedAt) / 1000 % loopDuration + loopDuration) % loopDuration;
  };

  const playNote = (frequency, waveform, time, duration, volume) => {
    if (!frequency || !audioContext || !masterGain) return;
    const oscillator = audioContext.createOscillator();
    const envelope = audioContext.createGain();
    oscillator.type = waveform;
    oscillator.frequency.setValueAtTime(frequency, time);
    envelope.gain.setValueAtTime(0.0001, time);
    envelope.gain.linearRampToValueAtTime(volume, time + 0.012);
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + duration);
    oscillator.connect(envelope);
    envelope.connect(masterGain);
    oscillator.start(time);
    oscillator.stop(time + duration + 0.015);
  };

  const scheduleStep = (step, time) => {
    playNote(melody[step], 'square', time, stepDuration * 0.72, 0.16);
    playNote(bass[step], 'triangle', time, stepDuration * 0.88, 0.22);
  };

  const scheduleAhead = () => {
    if (!audioContext || !playing) return;
    while (nextStepTime < audioContext.currentTime + 0.12) {
      scheduleStep(nextStep, nextStepTime);
      nextStep = (nextStep + 1) % melody.length;
      nextStepTime += stepDuration;
    }
  };

  const startMusic = async () => {
    try {
      if (!AudioContextClass) throw new Error('Web Audio is not supported in this browser.');
      if (!audioContext) {
        audioContext = new AudioContextClass();
        masterGain = audioContext.createGain();
        masterGain.gain.value = muted ? 0 : 0.62;
        masterGain.connect(audioContext.destination);
      }
      await audioContext.resume();
      if (audioContext.state !== 'running') throw new Error('The audio context could not be resumed.');

      if (savedPlaying && startedAt) {
        position = positionAt(Date.now());
      }
      position = ((position % loopDuration) + loopDuration) % loopDuration;
      const currentStep = Math.floor(position / stepDuration);
      nextStep = (currentStep + 1) % melody.length;
      nextStepTime = audioContext.currentTime + (stepDuration - (position % stepDuration));
      startedAt = Date.now() - position * 1000;
      savedPlaying = true;
      playing = true;
      storage.write('circuitQuestMusicPlaying', 'true');
      storage.write('circuitQuestMusicStartedAt', String(startedAt));
      if (scheduler !== null) window.clearInterval(scheduler);
      scheduler = window.setInterval(scheduleAhead, 25);
      scheduleAhead();
      updateControls();
    } catch (error) {
      playing = false;
      updateControls();
      musicToggle.title = 'Music could not start. Press to try again.';
      console.warn('Background music could not start.', error);
    }
  };

  const pauseMusic = () => {
    position = positionAt(Date.now());
    playing = false;
    savedPlaying = false;
    storage.write('circuitQuestMusicPlaying', 'false');
    storage.write('circuitQuestMusicPosition', String(position));
    if (scheduler !== null) {
      window.clearInterval(scheduler);
      scheduler = null;
    }
    if (audioContext && audioContext.state === 'running') {
      audioContext.suspend().catch((error) => console.warn('Background music could not pause.', error));
    }
    updateControls();
  };

  musicToggle.addEventListener('click', () => {
    if (playing) pauseMusic();
    else startMusic();
  });

  musicMute.addEventListener('click', () => {
    muted = !muted;
    storage.write('circuitQuestMusicMuted', String(muted));
    if (masterGain && audioContext) {
      masterGain.gain.setTargetAtTime(muted ? 0 : 0.62, audioContext.currentTime, 0.025);
    }
    updateControls();
  });

  updateControls();
  if (savedPlaying) startMusic();
};

const initParallax = () => {
  const scenes = document.querySelectorAll('.pixel-scene, .world-scene');
  scenes.forEach((scene) => {
    scene.addEventListener('pointermove', (event) => {
      if (prefersReducedMotion) return;

      const bounds = scene.getBoundingClientRect();
      const x = (event.clientX - bounds.left) / bounds.width - 0.5;
      const y = (event.clientY - bounds.top) / bounds.height - 0.5;

      scene.style.transform = `translate3d(${x * 8}px, ${y * 8}px, 0)`;
    });

    scene.addEventListener('pointerleave', () => {
      scene.style.transform = 'translate3d(0, 0, 0)';
    });
  });
};

const initMissionCards = () => {
  const cards = document.querySelectorAll('.mission-card');
  cards.forEach((card) => {
    card.addEventListener('click', () => {
      cards.forEach((item) => item.classList.remove('active'));
      card.classList.add('active');
    });

    card.addEventListener('keydown', (event) => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        cards.forEach((item) => item.classList.remove('active'));
        card.classList.add('active');
      }
    });
  });
};

const initOptionalImages = () => {
  document.querySelectorAll('.optional-project-image').forEach((image) => {
    const placeholder = image.parentElement;
    image.addEventListener('load', () => {
      image.hidden = false;
      placeholder.classList.add('has-photo');
    });
    image.addEventListener('error', () => {
      image.hidden = true;
      placeholder.classList.remove('has-photo');
    });
    if (image.complete && image.naturalWidth > 0) {
      image.hidden = false;
      placeholder.classList.add('has-photo');
    }
  });
};

createParticles();
initSoundToggle();
initBackgroundMusic();
initParallax();
initMissionCards();
initOptionalImages();
