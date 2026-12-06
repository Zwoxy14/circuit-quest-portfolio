(() => {
  const canvas = document.getElementById('questGame');
  if (!canvas) return;

  const context = canvas.getContext('2d');
  const frame = canvas.parentElement;
  const startScreen = document.getElementById('gameStart');
  const overlay = document.getElementById('gameOverlay');
  const dialogTitle = document.getElementById('dialogTitle');
  const dialogEyebrow = document.getElementById('dialogEyebrow');
  const dialogContent = document.getElementById('dialogContent');
  const toast = document.getElementById('gameToast');
  const pauseButton = document.getElementById('pauseGame');
  const missionName = document.getElementById('missionName');
  const missionObjective = document.getElementById('missionObjective');
  const crystalCount = document.getElementById('crystalCount');
  const progressBar = document.getElementById('missionProgress');
  const photoLightbox = document.getElementById('photoLightbox');
  const lightboxImage = document.getElementById('lightboxImage');
  const lightboxCaption = document.getElementById('lightboxCaption');
  const lightboxPlaceholder = document.getElementById('lightboxPlaceholder');
  const worldWidth = 7000;
  const groundY = 420;
  const gravity = 1850;
  const acceleration = 2100;
  const maxSpeed = 300;
  const friction = 2300;
  const jumpVelocity = -690;
  const zoneWidth = 1400;
  const missionTitles = [
    'Mission 1 · Starting area',
    'Mission 2 · ADA campus',
    'Mission 3 · Engineering lab',
    'Mission 4 · Team center',
    'Mission 5 · Final portal'
  ];
  const missionObjectives = [
    'Collect 3 crystals, then activate the starting beacon.',
    'Reach the ADA University terminal and activate it.',
    'Explore all four skill stations and solve the logic-gate challenge.',
    'Explore CineMates and ADA Watchmen, then activate both terminals.',
    'Reach the final portal and complete the journey.'
  ];
  const crystalFacts = [
    'I’m Amin, an Electrical and Electronics Engineering student at ADA University.',
    'I enjoy learning new things and exploring different fields.',
    'I enjoy meeting new people and building meaningful connections.',
    'My interests include fitness, wrestling, chess, and technology.',
    'I’m always interested in learning new skills.'
  ];

  const state = {
    running: false,
    paused: false,
    complete: false,
    mission: 0,
    cameraX: 0,
    width: 0,
    height: 0,
    previousTime: 0,
    toastTimer: 0,
    shake: 0,
    hudTime: 0,
    jumpBuffer: 0,
    coyote: 0,
    keys: new Set(),
    touch: { left: false, right: false, jump: false },
    player: null,
    crystals: [],
    stations: [],
    particles: [],
    platforms: [],
    hazards: [],
    props: [],
    photoSlots: Array.from(document.querySelectorAll('.game-photo-slot')),
    visitedZones: new Set(),
    completed: new Set(),
    puzzleRound: 0,
    collected: 0,
    frame: 0
  };
  let resumeAfterPhoto = false;

  const gatePuzzles = [
    { gate: 'AND', outputs: [0, 0, 0, 1] },
    { gate: 'OR', outputs: [0, 1, 1, 1] },
    { gate: 'XOR', outputs: [0, 1, 1, 0] }
  ];
  const inputRows = [[0, 0], [0, 1], [1, 0], [1, 1]];

  const setCanvasSize = () => {
    const bounds = canvas.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    state.width = bounds.width;
    state.height = bounds.height;
    canvas.width = Math.round(bounds.width * ratio);
    canvas.height = Math.round(bounds.height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
  };

  const makePlayer = () => ({
    x: 90,
    y: groundY - 46,
    width: 30,
    height: 46,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: false,
    jumping: false,
    walkTime: 0,
    landFlash: 0,
    checkpointX: 90
  });

  const makeLevel = () => {
    state.platforms = [];
    state.hazards = [];
    state.props = [];
    state.crystals = [];
    state.stations = [];
    const platformHeights = [groundY - 88, groundY - 150, groundY - 104, groundY - 178];

    for (let zone = 0; zone < 5; zone += 1) {
      const start = zone * zoneWidth;
      const upper = platformHeights[zone % platformHeights.length];

      state.platforms.push(
        { x: start, y: groundY, w: 430, h: 120, ground: true },
        { x: start + 530, y: groundY, w: 450, h: 120, ground: true },
        { x: start + 1080, y: groundY, w: 320, h: 120, ground: true },
        { x: start + 340, y: groundY - 36, w: 34, h: 36, kind: 'crate' },
        { x: start + 460, y: upper, w: 180, h: 18 },
        { x: start + 620, y: groundY - 120, w: 210, h: 18 },
        { x: start + 850, y: groundY - 190, w: 175, h: 18 },
        { x: start + 1110, y: groundY - 105, w: 190, h: 18 }
      );

      state.hazards.push(
        { x: start + 690, y: groundY - 18, w: 58, h: 18, kind: 'spikes' },
        { x: start + 1165, y: groundY - 20, w: 42, h: 20, kind: 'spikes' }
      );
      state.props.push(
        { x: start + 340, y: groundY - 36, w: 34, h: 36, kind: 'crate' },
        { x: start + 900, y: groundY - 42, w: 42, h: 42, kind: 'capacitor' }
      );

      for (let crystal = 0; crystal < 4; crystal += 1) {
        const crystalOffsets = [170, 485, 900, 1180];
        const crystalHeights = [groundY - 44, groundY - 145, groundY - 212, groundY - 145];
        const x = start + crystalOffsets[crystal];
        const y = crystalHeights[crystal];
        state.crystals.push({
          x,
          y,
          collected: false,
          phase: Math.random() * Math.PI * 2,
          id: `crystal-${zone}-${crystal}`
        });
      }
    }

    state.stations = [
      { id: 'intro', x: 360, y: groundY - 58, kind: 'intro', title: 'Welcome terminal', activated: false },
      { id: 'beacon', x: 1270, y: groundY - 52, kind: 'beacon', title: 'Starting beacon', activated: false },
      { id: 'campus', x: 2100, y: groundY - 58, kind: 'campus', title: 'ADA University terminal', activated: false },
      { id: 'skill-problem', x: 2940, y: groundY - 58, kind: 'skill', label: 'PROBLEM SOLVING', skill: 'Problem Solving', detail: 'I enjoy working through challenges by thinking critically and looking for practical ways forward.', activated: false },
      { id: 'skill-team', x: 3180, y: groundY - 58, kind: 'skill', label: 'TEAM COLLABORATION', skill: 'Team Collaboration', detail: 'I value working with others, communicating clearly, and contributing to shared goals.', activated: false },
      { id: 'skill-projects', x: 3470, y: groundY - 58, kind: 'skill', label: 'PROJECT MANAGEMENT', skill: 'Project Management', detail: 'I am interested in organizing tasks and helping teams coordinate their work.', activated: false },
      { id: 'skill-critical', x: 3700, y: groundY - 58, kind: 'skill', label: 'CRITICAL THINKING', skill: 'Critical Thinking', detail: 'I aim to consider problems carefully, examine information, and make reasoned decisions.', activated: false },
      { id: 'logic', x: 3950, y: groundY - 58, kind: 'logic', title: 'Logic gates lab', activated: false },
      { id: 'cinemates', x: 4470, y: groundY - 58, kind: 'cinemates', title: 'CineMates Club · Event Manager', activated: false },
      { id: 'watchmen', x: 5060, y: groundY - 58, kind: 'watchmen', title: 'ADA Watchmen · Team Leader', activated: false },
      { id: 'portal', x: 6760, y: groundY - 90, kind: 'portal', title: 'Final portal', activated: false }
    ];

    for (let zone = 1; zone < 5; zone += 1) {
      state.platforms.push({
        x: zone * zoneWidth - 8,
        y: 0,
        w: 16,
        h: groundY,
        kind: 'gate',
        gateMission: zone - 1
      });
    }
    state.platforms.push({ x: worldWidth - 4, y: 0, w: 8, h: groundY, kind: 'wall' });
  };

  const resetGame = () => {
    state.player = makePlayer();
    state.mission = 0;
    state.cameraX = 0;
    state.running = false;
    state.paused = false;
    state.complete = false;
    state.jumpBuffer = 0;
    state.coyote = 0;
    state.completed = new Set();
    state.puzzleRound = 0;
    state.collected = 0;
    state.visitedZones = new Set([0]);
    state.particles = [];
    state.shake = 0;
    state.hudTime = 0;
    state.keys.clear();
    Object.values(state.touch).forEach((value, key) => {
      const names = ['left', 'right', 'jump'];
      state.touch[names[key]] = false;
    });
    makeLevel();
    closeDialog();
    startScreen.hidden = false;
    pauseButton.textContent = 'Pause';
    pauseButton.setAttribute('aria-pressed', 'false');
    updateHud();
    draw();
  };

  const toastMessage = (message) => {
    toast.textContent = message;
    toast.classList.add('visible');
    window.clearTimeout(state.toastTimer);
    state.toastTimer = window.setTimeout(() => toast.classList.remove('visible'), 1900);
  };

  const showDialog = (title, content, eyebrow = 'MISSION UPDATE') => {
    dialogTitle.textContent = title;
    dialogEyebrow.textContent = eyebrow;
    dialogContent.innerHTML = content;
    overlay.hidden = false;
    state.keys.clear();
    const firstButton = dialogContent.querySelector('button') || document.getElementById('closeDialog');
    firstButton.focus();
  };

  const closeDialog = () => {
    overlay.hidden = true;
  };

  const resumeGame = () => {
    closeDialog();
    if (state.complete) return;
    state.paused = false;
    state.running = true;
    pauseButton.textContent = 'Pause';
    pauseButton.setAttribute('aria-pressed', 'false');
    canvas.focus();
    state.previousTime = performance.now();
    requestAnimationFrame(loop);
  };

  const completeMission = (message) => {
    state.completed.add(state.mission);
    state.shake = 0.2;
    burst(state.player.x + state.player.width / 2, state.player.y + 20, '#77f0a6', 24);
    if (state.mission === 4) {
      state.complete = true;
      state.running = false;
      updateHud();
      showDialog(
        'Journey complete!',
        '<p>The journey doesn&#39;t end here. Keep exploring engineering and technology, gaining practical experience, learning new skills, and building connections.</p><p>This adventure presents personal goals and activities as exploration—not additional achievements.</p><div class="dialog-actions"><a class="game-button game-button-primary" href="projects.html">Explore projects</a><button class="game-button" data-action="restart">Play again</button></div>',
        'CIRCUIT QUEST COMPLETE'
      );
      return;
    }
    const finishedMission = state.mission;
    state.mission += 1;
    state.player.checkpointX = Math.min(worldWidth - 120, state.mission * zoneWidth + 70);
    updateHud();
    showDialog(
      `Mission ${finishedMission + 1} complete!`,
      `<p>${message}</p><p><strong>Next up:</strong> ${missionTitles[state.mission]} — ${missionObjectives[state.mission]}</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="continue">Continue journey</button></div>`
    );
  };

  const updateHud = () => {
    const collectedInFirstZone = state.crystals.filter((crystal) => crystal.x < zoneWidth && crystal.collected).length;
    const activeStation = {
      1: state.stations.find((station) => station.id === 'campus'),
      3: state.stations.find((station) => station.id === 'watchmen'),
      4: state.stations.find((station) => station.id === 'portal')
    }[state.mission];
    const zoneStart = state.mission * zoneWidth;
    const stationProgress = activeStation
      ? Math.min(0.85, Math.max(0, (state.player.x - zoneStart) / (activeStation.x - zoneStart)) * 0.85)
      : 0;
    const progress = state.mission === 0
      ? (Math.min(collectedInFirstZone, 3) / 3) * (state.stations.find((station) => station.id === 'beacon').activated ? 1 : 0.8)
      : state.mission === 2
      ? ['skill-problem', 'skill-team', 'skill-projects', 'skill-critical', 'logic'].filter((id) => state.completed.has(id)).length / 5
      : state.mission === 3
      ? ['cinemates', 'watchmen'].filter((id) => state.completed.has(id)).length / 2
        : state.completed.has(state.mission) ? 1 : stationProgress;

    missionName.textContent = missionTitles[state.mission] || 'Journey complete';
    missionObjective.textContent = state.mission === 0
      ? `${missionObjectives[0]} (${Math.min(collectedInFirstZone, 3)}/3 crystals)`
      : state.mission === 2
        ? `${missionObjectives[2]} (${['skill-problem', 'skill-team', 'skill-projects', 'skill-critical', 'logic'].filter((id) => state.completed.has(id)).length}/5)`
        : state.mission === 3
        ? `${missionObjectives[3]} (${['cinemates', 'watchmen'].filter((id) => state.completed.has(id)).length}/2)`
        : missionObjectives[state.mission] || 'Journey complete.';
    crystalCount.textContent = `${state.collected} / ${state.crystals.length}`;
    progressBar.style.width = `${Math.max(0, Math.min(1, progress)) * 100}%`;
  };

  const burst = (x, y, color, count = 12) => {
    for (let index = 0; index < count; index += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 45 + Math.random() * 210;
      state.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.35 + Math.random() * 0.55,
        maxLife: 0.9,
        size: 2 + Math.random() * 4,
        color
      });
    }
  };

  const intersects = (a, b) => (
    a.x < b.x + b.w &&
    a.x + a.width > b.x &&
    a.y < b.y + b.h &&
    a.y + a.height > b.y
  );

  const playerInput = () => {
    const left = state.keys.has('ArrowLeft') || state.keys.has('KeyA') || state.touch.left;
    const right = state.keys.has('ArrowRight') || state.keys.has('KeyD') || state.touch.right;
    return (right ? 1 : 0) - (left ? 1 : 0);
  };

  const updatePlayer = (dt) => {
    const player = state.player;
    const direction = playerInput();
    if (direction !== 0) {
      player.vx += direction * acceleration * dt;
      player.vx = Math.max(-maxSpeed, Math.min(maxSpeed, player.vx));
      player.facing = direction;
      player.walkTime += dt * Math.abs(player.vx) / maxSpeed * 10;
    } else {
      const amount = friction * dt;
      player.vx = Math.abs(player.vx) <= amount ? 0 : player.vx - Math.sign(player.vx) * amount;
      player.walkTime = 0;
    }

    if (state.touch.jump) state.jumpBuffer = 0.13;
    if (state.jumpBuffer > 0) state.jumpBuffer -= dt;
    if (player.grounded) state.coyote = 0.12;
    else state.coyote -= dt;

    if (state.jumpBuffer > 0 && state.coyote > 0) {
      player.vy = jumpVelocity;
      player.grounded = false;
      player.jumping = true;
      state.jumpBuffer = 0;
      state.coyote = 0;
      burst(player.x + player.width / 2, player.y + player.height, '#59d2ff', 5);
    }

    player.vy = Math.min(player.vy + gravity * dt, 950);
    const previousX = player.x;
    const previousY = player.y;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.grounded = false;

    for (const platform of state.platforms) {
      if (platform.kind === 'gate' && state.mission > platform.gateMission) continue;
      if (platform.kind === 'wall' || platform.kind === 'gate') {
        if (intersects(player, platform)) {
          if (previousX + player.width <= platform.x + 5) {
            player.x = platform.x - player.width;
            player.vx = 0;
          } else if (previousX >= platform.x + platform.w - 5) {
            player.x = platform.x + platform.w;
            player.vx = 0;
          }
        }
        continue;
      }

      const previousBottom = previousY + player.height;
      const previousTop = previousY;
      const currentBottom = player.y + player.height;
      const horizontalOverlap = player.x < platform.x + platform.w && player.x + player.width > platform.x;
      const verticalOverlap = player.y < platform.y + platform.h && currentBottom > platform.y;
      if (platform.kind === 'crate' && verticalOverlap && previousX + player.width <= platform.x + 5 && player.x + player.width > platform.x) {
        player.x = platform.x - player.width;
        player.vx = 0;
        continue;
      }
      if (platform.kind === 'crate' && verticalOverlap && previousX >= platform.x + platform.w - 5 && player.x < platform.x + platform.w) {
        player.x = platform.x + platform.w;
        player.vx = 0;
        continue;
      }
      if (!horizontalOverlap) continue;
      if (player.vy >= 0 && previousBottom <= platform.y + 8 && currentBottom >= platform.y) {
        player.y = platform.y - player.height;
        player.vy = 0;
        player.grounded = true;
        if (player.jumping) {
          player.landFlash = 0.16;
          burst(player.x + player.width / 2, platform.y, '#7afcff', 7);
        }
        player.jumping = false;
      } else if (player.vy < 0 && previousTop >= platform.y + platform.h - 4 && player.y <= platform.y + platform.h) {
        player.y = platform.y + platform.h;
        player.vy = 0;
      }
    }

    player.x = Math.max(0, Math.min(worldWidth - player.width, player.x));
    player.landFlash = Math.max(0, player.landFlash - dt);

    if (player.y > state.height + 160 || state.hazards.some((hazard) => intersects(player, hazard))) {
      burst(player.x + player.width / 2, Math.min(player.y + player.height / 2, groundY), '#ff628c', 14);
      player.x = player.checkpointX;
      player.y = groundY - player.height;
      player.vx = 0;
      player.vy = 0;
      player.grounded = true;
      state.cameraX = Math.max(0, player.x - state.width * 0.35);
      state.shake = 0.16;
      toastMessage('Careful! Back to the last checkpoint.');
    }
  };

  const updateCrystals = (dt) => {
    const player = state.player;
    for (const crystal of state.crystals) {
      if (crystal.collected) continue;
      crystal.phase += dt * 3;
      const box = { x: crystal.x - 12, y: crystal.y - 14, w: 24, h: 28 };
      if (intersects(player, box)) {
        crystal.collected = true;
        state.collected += 1;
        state.shake = 0.09;
        burst(crystal.x, crystal.y, '#7afcff', 14);
        toastMessage(crystalFacts[(state.collected - 1) % crystalFacts.length]);
        updateHud();
      }
    }
  };

  const nearestStation = () => {
    const player = state.player;
    let nearest = null;
    let nearestDistance = Infinity;
    for (const station of state.stations) {
      if (station.activated) continue;
      const distance = Math.abs((player.x + player.width / 2) - station.x);
      const verticalDistance = Math.abs((player.y + player.height) - (station.y + 52));
      if (distance < 82 && verticalDistance < 115 && distance < nearestDistance) {
        nearest = station;
        nearestDistance = distance;
      }
    }
    return nearest;
  };

  const activateStation = (station) => {
    if (station.kind === 'intro') {
      showDialog(
        'Welcome to my journey',
        '<p>I’m Amin, an Electrical and Electronics Engineering student at ADA University. I enjoy learning new things, exploring different fields, meeting new people, and building meaningful connections.</p><p>My interests include fitness, wrestling, chess, technology, and learning new skills.</p>',
        'PLAYER PROFILE'
      );
      return;
    }
    if (station.kind === 'beacon') {
      const count = state.crystals.filter((crystal) => crystal.x < zoneWidth && crystal.collected).length;
      if (count < 3) {
        toastMessage(`Collect ${3 - count} more crystal${3 - count === 1 ? '' : 's'} in the starting area.`);
        return;
      }
      station.activated = true;
      completeMission('You explored the starting area and gathered enough energy to activate its beacon.');
      return;
    }
    if (station.kind === 'campus') {
      showDialog(
        station.title,
        '<p>ADA University</p><p>Electrical and Electronics Engineering · Second-year student</p><p>EAPP successfully completed.</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="activate" data-station="campus">Mark campus explored</button></div>',
        'ACADEMIC JOURNEY'
      );
      return;
    }
    if (station.kind === 'skill') {
      showDialog(
        station.skill,
        `<p>${station.detail}</p><p>This is a personal skill I am continuing to develop—no proficiency score implied.</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="activate" data-station="${station.id}">Explore this skill</button></div>`,
        'SKILLS LAB'
      );
      return;
    }
    if (station.kind === 'logic') {
      showLogicPuzzle();
      return;
    }
    if (station.kind === 'cinemates') {
      showDialog(
        station.title,
        '<p><strong>CineMates Club — Event Manager</strong></p><p>Works with the team to organize and coordinate club events, participates in event planning, coordinates tasks, and collaborates to support smooth event execution.</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="activate" data-station="cinemates">Explore CineMates</button></div>',
        'CAMPUS ACTIVITIES'
      );
      return;
    }
    if (station.kind === 'watchmen') {
      showDialog(
        station.title,
        '<p><strong>ADA Watchmen — Team Leader</strong></p><p>Participated in security-related activities, coordinated team members, helped organize security operations, communicated with team members, and supported assigned responsibilities.</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="activate" data-station="watchmen">Explore ADA Watchmen</button></div>',
        'CAMPUS ACTIVITIES'
      );
      return;
    }
    if (station.kind === 'portal') {
      if (state.mission !== 4) {
        toastMessage('Complete the earlier zone missions before entering the portal.');
        return;
      }
      station.activated = true;
      completeMission('You reached the final portal and completed the Circuit Quest adventure.');
    }
  };

  const interact = () => {
    if (overlay.hidden === false) return;
    const station = nearestStation();
    if (!station) {
      toastMessage('Move closer to a mission object to interact.');
      return;
    }
    const skillStations = ['skill-problem', 'skill-team', 'skill-projects', 'skill-critical'];
    if (station.kind === 'logic' && skillStations.some((id) => !state.completed.has(id))) {
      toastMessage('Explore all four skill stations first.');
      return;
    }
    if (station.kind === 'logic' && station.activated) {
      toastMessage('Logic gate challenge already solved.');
      return;
    }
    activateStation(station);
  };

  const showLogicPuzzle = () => {
    const puzzle = gatePuzzles[state.puzzleRound];
    if (!puzzle) return;
    const rows = inputRows.map(([a, b], index) => (
      `<tr><td>${a}</td><td>${b}</td><td>${puzzle.outputs[index]}</td></tr>`
    )).join('');
    showDialog(
      `Logic gate challenge · ${state.puzzleRound + 1}/${gatePuzzles.length}`,
      `<p>Choose the gate whose output matches all four input combinations.</p><p class="gate-question">Compare each row carefully before choosing.</p><table class="truth-table"><thead><tr><th>A</th><th>B</th><th>Output</th></tr></thead><tbody>${rows}</tbody></table><div class="dialog-actions gate-choices">${['AND', 'OR', 'XOR', 'NAND'].map((gate) => `<button class="gate-choice" type="button" data-action="gate" data-gate="${gate}">${gate}</button>`).join('')}</div>`,
      'ENGINEERING LAB · LOGIC GATES'
    );
  };

  const answerGate = (gate) => {
    const puzzle = gatePuzzles[state.puzzleRound];
    if (!puzzle || gate !== puzzle.gate) {
      toastMessage('Not quite—check each truth-table row and try again.');
      dialogContent.insertAdjacentHTML('beforeend', '<p class="gate-feedback" role="status">That gate does not match the output row. Review the table and try again.</p>');
      return;
    }
    state.puzzleRound += 1;
    state.shake = 0.08;
    burst(state.player.x + state.player.width / 2, state.player.y + 18, '#a77af8', 12);
    if (state.puzzleRound < gatePuzzles.length) {
      showLogicPuzzle();
      return;
    }
    const station = state.stations.find((item) => item.id === 'logic');
    station.activated = true;
    state.completed.add('logic');
    state.player.checkpointX = station.x - 90;
    updateHud();
    showDialog(
      'Logic lab complete!',
      '<p>All three truth tables are solved. The AND, OR, and XOR gates are online.</p><p><strong>Mission 3 progress:</strong> Four skill stations and the logic challenge are explored.</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="continue">Continue</button></div>',
      'ENGINEERING LAB'
    );
  };

  const handleDialogAction = (event) => {
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'gate') {
      answerGate(button.dataset.gate);
      return;
    }
    if (action === 'restart') {
      resetGame();
      startGame();
      return;
    }
    if (action === 'activate') {
      const station = state.stations.find((item) => item.id === button.dataset.station);
      if (!station || station.activated) return;
      station.activated = true;
      state.completed.add(station.id);
      burst(station.x, station.y + 12, '#77f0a6', 18);
      closeDialog();
      if (station.kind === 'campus') {
        completeMission('You explored the ADA campus and activated its university terminal.');
      } else if (station.kind === 'skill') {
        state.player.checkpointX = station.x - 90;
        updateHud();
        toastMessage(`${station.skill} explored.`);
        if (['skill-problem', 'skill-team', 'skill-projects', 'skill-critical', 'logic'].every((id) => state.completed.has(id))) {
          completeMission('You explored each skill station and solved the AND, OR, and XOR logic-gate truth tables.');
        } else {
          resumeGame();
        }
      } else if (station.kind === 'intro') {
        resumeGame();
      } else if (station.kind === 'cinemates' || station.kind === 'watchmen') {
        updateHud();
        const activitiesComplete = ['cinemates', 'watchmen'].every((id) => state.completed.has(id));
        if (activitiesComplete) {
          completeMission('You explored the distinct CineMates and ADA Watchmen areas and their activity terminals.');
        } else {
          toastMessage(station.kind === 'cinemates' ? 'CineMates explored. Find the ADA Watchmen section.' : 'ADA Watchmen explored. Find the CineMates section.');
          resumeGame();
        }
      }
      return;
    }
    if (action === 'continue') {
      if (state.mission === 2 && ['skill-problem', 'skill-team', 'skill-projects', 'skill-critical', 'logic'].every((id) => state.completed.has(id))) {
        closeDialog();
        completeMission('You activated both skill terminals and solved three interactive truth-table puzzles in the engineering lab.');
      } else {
        resumeGame();
      }
    }
  };

  const togglePause = () => {
    if (state.complete || !startScreen.hidden || !overlay.hidden) return;
    state.paused = !state.paused;
    state.running = !state.paused;
    pauseButton.textContent = state.paused ? 'Resume' : 'Pause';
    pauseButton.setAttribute('aria-pressed', String(state.paused));
    if (state.running) {
      state.previousTime = performance.now();
      requestAnimationFrame(loop);
    } else {
      showDialog(
        'Adventure paused',
        '<p>The world is waiting. Resume when you are ready.</p><div class="dialog-actions"><button class="game-button game-button-primary" data-action="continue">Resume game</button></div>',
        'PAUSED'
      );
    }
  };

  const startGame = () => {
    startScreen.hidden = true;
    state.running = true;
    state.paused = false;
    state.previousTime = performance.now();
    canvas.focus();
    requestAnimationFrame(loop);
  };

  const update = (dt) => {
    state.frame += dt;
    state.hudTime += dt;
    updatePlayer(dt);
    updateCrystals(dt);
    if (state.hudTime >= 0.1) {
      state.hudTime = 0;
      updateHud();
    }

    for (const particle of state.particles) {
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += 360 * dt;
      particle.life -= dt;
    }
    state.particles = state.particles.filter((particle) => particle.life > 0);

    const targetCamera = Math.max(0, Math.min(worldWidth - state.width, state.player.x - state.width * 0.38));
    state.cameraX += (targetCamera - state.cameraX) * Math.min(1, dt * 5.2);
    state.shake = Math.max(0, state.shake - dt);
    const zone = Math.max(0, Math.min(4, Math.floor(state.player.x / zoneWidth)));
    if (!state.visitedZones.has(zone)) {
      state.visitedZones.add(zone);
      const zoneMessages = [
        'Welcome to the beginning.',
        'ADA University · Electrical and Electronics Engineering.',
        'Welcome to the engineering skills lab.',
        'Two different campus communities: CineMates and ADA Watchmen.',
        'The next level is yours to explore.'
      ];
      toastMessage(zoneMessages[zone]);
    }
  };

  const drawBackground = () => {
    const zone = Math.max(0, Math.min(4, Math.floor((state.player.x + state.width / 2) / zoneWidth)));
    const skies = [
      ['#102743', '#13233b', '#091321'],
      ['#0c2940', '#12334a', '#091722'],
      ['#211638', '#1a1e3d', '#0d1222'],
      ['#301b3c', '#19243c', '#0d1421'],
      ['#182c49', '#22234a', '#111526']
    ];
    const gradient = context.createLinearGradient(0, 0, 0, state.height);
    gradient.addColorStop(0, skies[zone][0]);
    gradient.addColorStop(0.65, skies[zone][1]);
    gradient.addColorStop(1, skies[zone][2]);
    context.fillStyle = gradient;
    context.fillRect(0, 0, state.width, state.height);

    const colors = ['#52d6ff', '#6ee6ff', '#b493ff', '#7df0ad', '#ffcc75'];
    const glow = colors[Math.min(zone, 4)];
    context.save();
    context.globalAlpha = 0.08;
    context.fillStyle = glow;
    context.beginPath();
    context.arc(state.width * 0.78, state.height * 0.16, 95, 0, Math.PI * 2);
    context.fill();
    context.restore();

    for (let index = 0; index < 19; index += 1) {
      const worldX = index * 480 + 120;
      const x = worldX - state.cameraX * 0.32;
      if (x < -180 || x > state.width + 180) continue;
      const width = 72 + (index % 4) * 23;
      const height = 130 + (index * 47) % 120;
      const buildingZone = Math.floor(worldX / zoneWidth);
      const buildingColors = ['#182e45', '#193547', '#2a2346', '#34283e', '#243353'];
      context.fillStyle = buildingColors[Math.min(4, buildingZone)];
      context.fillRect(x, groundY - height, width, height);
      context.fillStyle = 'rgba(122,252,255,0.22)';
      for (let row = 0; row < 5; row += 1) {
        context.fillRect(x + 12, groundY - height + 18 + row * 20, width - 24, 3);
      }
    }

    context.strokeStyle = 'rgba(122,252,255,0.06)';
    context.lineWidth = 1;
    for (let x = -(state.cameraX * 0.22 % 64); x < state.width; x += 64) {
      context.beginPath();
      context.moveTo(x, 0);
      context.lineTo(x, groundY);
      context.stroke();
    }
    for (let index = 0; index < 24; index += 1) {
      const x = (index * 137 - state.cameraX * 0.12) % (state.width + 20);
      const y = 44 + (index * 61) % 190;
      context.globalAlpha = 0.25 + (Math.sin(state.frame * 2 + index) + 1) * 0.25;
      context.fillStyle = index % 4 === 0 ? '#b493ff' : '#9afaff';
      context.fillRect(x < 0 ? x + state.width + 20 : x, y, 2, 2);
    }
    context.globalAlpha = 1;
  };

  const drawStorySign = (worldX, y, width, title, subtitle, color = '#7afcff') => {
    const x = worldX - state.cameraX;
    const signWidth = Math.min(width, Math.max(220, state.width - 24));
    if (x + signWidth < -50 || x > state.width + 50) return;
    context.fillStyle = 'rgba(5,12,24,0.94)';
    context.fillRect(x, y, signWidth, 54);
    context.fillStyle = color;
    context.fillRect(x, y, signWidth, 4);
    context.strokeStyle = color;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, signWidth - 2, 52);
    context.textAlign = 'center';
    context.fillStyle = '#f1fbff';
    context.font = `bold ${Math.max(10, Math.min(16, (signWidth - 24) / title.length * 1.5))}px Inter, sans-serif`;
    context.fillText(title, x + signWidth / 2, y + 25, signWidth - 14);
    context.fillStyle = color;
    context.font = `${Math.max(9, Math.min(12, (signWidth - 24) / subtitle.length * 1.6))}px Inter, sans-serif`;
    context.fillText(subtitle, x + signWidth / 2, y + 44, signWidth - 14);
  };

  const drawStoryBuildings = () => {
    const start = Math.max(0, Math.min(4, Math.floor((state.cameraX + state.width / 2) / zoneWidth))) * zoneWidth;
    const zone = Math.max(0, Math.min(4, Math.floor((state.cameraX + state.width / 2) / zoneWidth)));
    if (zone === 0) {
      drawStorySign(12, 108, Math.min(420, state.width - 24), 'AMIN MAMMADZADE', 'WELCOME TO MY JOURNEY');
      drawStorySign(510, 204, 230, 'FITNESS · WRESTLING', 'ENERGY & DISCIPLINE', '#77f0a6');
      drawStorySign(770, 204, 205, 'CHESS · TECHNOLOGY', 'THINK · EXPLORE', '#b493ff');
      drawStorySign(1000, 204, 250, 'LEARN · CONNECT', 'NEW SKILLS & PEOPLE', '#ffcc75');
      const screenX = 540 - state.cameraX;
      context.fillStyle = '#263d57';
      context.fillRect(screenX, 300, 58, 18);
      context.fillStyle = '#77f0a6';
      context.fillRect(screenX + 8, 290, 8, 10);
      context.fillRect(screenX + 42, 290, 8, 10);
      const chessX = 810 - state.cameraX;
      context.fillStyle = '#d6d5f3';
      context.fillRect(chessX, 335, 84, 7);
      for (let square = 0; square < 4; square += 1) {
        context.fillStyle = square % 2 ? '#a77af8' : '#eaf9ff';
        context.fillRect(chessX + square * 20, 320, 18, 15);
      }
      return;
    }
    if (zone === 1) {
      const x = start + 120 - state.cameraX;
      context.fillStyle = '#17364c';
      context.fillRect(x, 118, 1010, 220);
      context.fillStyle = '#21536a';
      context.fillRect(x + 24, 140, 962, 176);
      for (let col = 0; col < 8; col += 1) {
        context.fillStyle = '#98c9d1';
        context.fillRect(x + 48 + col * 118, 164, 24, 146);
        context.fillStyle = '#102538';
        context.fillRect(x + 82 + col * 118, 168, 72, 55);
        context.fillRect(x + 82 + col * 118, 238, 72, 66);
      }
      drawStorySign(start + 300, 86, 650, 'ADA UNIVERSITY', 'SECOND-YEAR STUDENT', '#78e5ff');
      drawStorySign(start + 330, 346, 590, 'ELECTRICAL & ELECTRONICS ENGINEERING', 'EAPP · SUCCESSFULLY COMPLETED', '#77f0a6');
      for (let component = 0; component < 6; component += 1) {
        const px = x + 180 + component * 112;
        context.fillStyle = component % 2 ? '#7afcff' : '#a77af8';
        context.fillRect(px, 320 + component % 2 * 8, 18, 14);
        context.strokeStyle = 'rgba(122,252,255,.55)';
        context.beginPath();
        context.moveTo(px + 9, 316);
        context.lineTo(px + 9, 310);
        context.lineTo(px + 52, 310);
        context.stroke();
      }
      return;
    }
    if (zone === 2) {
      const x = start + 50 - state.cameraX;
      context.fillStyle = '#171d36';
      context.fillRect(x, 100, 1280, 250);
      context.strokeStyle = 'rgba(122,252,255,.28)';
      context.lineWidth = 2;
      for (let px = x + 20; px < x + 1270; px += 40) {
        context.beginPath();
        context.moveTo(px, 112);
        context.lineTo(px, 340);
        context.stroke();
      }
      for (let py = 120; py < 346; py += 32) {
        context.beginPath();
        context.moveTo(x + 10, py);
        context.lineTo(x + 1270, py);
        context.stroke();
      }
      drawStorySign(start + 300, 77, 630, 'ENGINEERING SKILLS LAB', 'FOUR SKILL STATIONS · CIRCUITS · LOGIC', '#c5a0ff');
      context.fillStyle = '#7afcff';
      for (let trace = 0; trace < 7; trace += 1) {
        const tx = start + 1050 + trace * 24 - state.cameraX;
        context.fillRect(tx, 125, 3, 80 + trace % 3 * 20);
        context.beginPath();
        context.arc(tx + 1, 210 + trace % 3 * 20, 5, 0, Math.PI * 2);
        context.fill();
      }
      for (const station of state.stations.filter((item) => item.kind === 'skill')) {
        drawStorySign(station.x - 112, 145, 224, station.label, 'INTERACT TO EXPLORE', '#c5a0ff');
      }
      return;
    }
    if (zone === 3) {
      let x = start + 30 - state.cameraX;
      context.fillStyle = '#28203f';
      context.fillRect(x, 126, 590, 212);
      context.fillStyle = '#4d3a68';
      context.fillRect(x + 54, 160, 482, 126);
      context.fillStyle = '#0a101d';
      context.fillRect(x + 78, 176, 434, 92);
      context.fillStyle = '#f6c973';
      context.fillRect(x + 270, 286, 8, 52);
      for (let seat = 0; seat < 7; seat += 1) {
        context.fillStyle = '#9b5279';
        context.fillRect(x + 34 + seat * 78, 374, 54, 32);
        context.fillRect(x + 34 + seat * 78, 362, 54, 14);
      }
      drawStorySign(start + 88, 88, 470, 'CINEMATES', 'CINEMATES CLUB · EVENT MANAGER', '#ff9fcb');
      for (let reel = 0; reel < 3; reel += 1) {
        const rx = x + 75 + reel * 205;
        context.strokeStyle = '#ffb8d5';
        context.lineWidth = 4;
        context.beginPath();
        context.arc(rx, 322, 20, 0, Math.PI * 2);
        context.stroke();
        context.fillStyle = '#ffb8d5';
        context.fillRect(rx - 3, 316, 6, 12);
      }

      x = start + 760 - state.cameraX;
      context.fillStyle = '#162d32';
      context.fillRect(x, 112, 600, 226);
      context.fillStyle = '#1f4646';
      context.fillRect(x + 30, 144, 540, 148);
      context.fillStyle = '#0b1520';
      for (let monitor = 0; monitor < 3; monitor += 1) {
        context.fillRect(x + 68 + monitor * 152, 166, 112, 62);
        context.strokeStyle = '#77f0a6';
        context.strokeRect(x + 68 + monitor * 152, 166, 112, 62);
        context.fillStyle = '#77f0a6';
        context.fillRect(x + 80 + monitor * 152, 180, 34, 3);
        context.fillRect(x + 80 + monitor * 152, 192, 68, 3);
        context.fillStyle = '#0b1520';
      }
      context.fillStyle = '#77f0a6';
      context.fillRect(x + 300, 292, 14, 68);
      context.fillRect(x + 260, 350, 96, 10);
      drawStorySign(start + 810, 76, 500, 'ADA WATCHMEN', 'ADA WATCHMEN · TEAM LEADER', '#77f0a6');
      context.fillStyle = '#9ce8bd';
      context.font = '13px Inter, sans-serif';
      context.textAlign = 'center';
      context.fillText('TEAM COORDINATION · COMMUNICATION', x + 300, 322);
      return;
    }
    const x = start - state.cameraX;
    drawStorySign(start + 105, 88, 610, 'THE NEXT LEVEL', 'FUTURE GOALS · ENGINEERING · TECHNOLOGY', '#ffcc75');
    context.fillStyle = 'rgba(9,18,33,.88)';
    context.fillRect(x + 70, 165, 800, 170);
    context.strokeStyle = 'rgba(255,204,117,.7)';
    context.strokeRect(x + 70, 165, 800, 170);
    const goals = [
      'Continuous personal and professional development',
      'Gain practical experience · Learn new skills',
      'Meet diverse people · Build professional connections',
      'Explore engineering and technology',
      'Improve leadership, teamwork, and problem-solving'
    ];
    context.textAlign = 'left';
    context.font = '14px Inter, sans-serif';
    goals.forEach((goal, index) => {
      context.fillStyle = index === 0 ? '#ffcc75' : '#eaf9ff';
      context.fillText(`◆  ${goal}`, x + 96, 197 + index * 27, 752);
    });
    const portalX = 6760 - state.cameraX;
    context.save();
    context.strokeStyle = '#ffa7f3';
    context.shadowBlur = 26;
    context.shadowColor = '#ffa7f3';
    context.lineWidth = 8;
    context.beginPath();
    context.ellipse(portalX, 315, 68, 110, 0, 0, Math.PI * 2);
    context.stroke();
    context.restore();
    context.fillStyle = '#ffc8f4';
    context.font = 'bold 16px Inter, sans-serif';
    context.textAlign = 'center';
    context.fillText('THE JOURNEY DOESN’T END HERE', portalX, 180);
  };

  const updatePhotoSlots = () => {
    for (const slot of state.photoSlots) {
      const worldX = Number(slot.dataset.worldX);
      const screenX = worldX - state.cameraX;
      const width = slot.offsetWidth || 148;
      const halfWidth = width / 2;
      const isVisible = screenX + halfWidth > -30 && screenX - halfWidth < state.width + 30;
      slot.hidden = !isVisible;
      if (isVisible) slot.style.left = `${screenX}px`;
    }
  };

  const setupPhotoSlots = () => {
    for (const slot of state.photoSlots) {
      const image = slot.querySelector('img');
      const frameElement = slot.querySelector('.photo-frame');
      image.addEventListener('load', () => {
        image.hidden = false;
        frameElement.classList.add('has-photo');
      });
      image.addEventListener('error', () => {
        image.hidden = true;
        frameElement.classList.remove('has-photo');
      });
      if (image.complete && image.naturalWidth > 0) {
        image.hidden = false;
        frameElement.classList.add('has-photo');
      } else {
        image.hidden = true;
      }

      slot.addEventListener('click', () => {
        const source = image.getAttribute('src');
        const hasPhoto = image.complete && image.naturalWidth > 0;
        resumeAfterPhoto = state.running && !state.paused;
        if (resumeAfterPhoto) state.running = false;
        lightboxCaption.textContent = slot.querySelector('.photo-caption').textContent;
        lightboxImage.alt = image.alt;
        lightboxImage.hidden = !hasPhoto;
        lightboxPlaceholder.hidden = hasPhoto;
        if (hasPhoto) lightboxImage.src = source;
        else lightboxImage.removeAttribute('src');
        photoLightbox.showModal();
      });
    }

    document.getElementById('closePhotoLightbox').addEventListener('click', () => photoLightbox.close());
    photoLightbox.addEventListener('keydown', (event) => {
      if (event.code === 'Escape') event.stopPropagation();
    });
    photoLightbox.addEventListener('close', () => {
      if (!resumeAfterPhoto || state.complete || !overlay.hidden) {
        resumeAfterPhoto = false;
        return;
      }
      resumeAfterPhoto = false;
      state.running = true;
      state.previousTime = performance.now();
      requestAnimationFrame(loop);
      canvas.focus();
    });
    photoLightbox.addEventListener('click', (event) => {
      if (event.target === photoLightbox) photoLightbox.close();
    });
  };

  const drawLandmarks = () => {
    drawStoryBuildings();
    updatePhotoSlots();
  };

  const drawPlatforms = () => {
    for (const platform of state.platforms) {
      const x = platform.x - state.cameraX;
      if (x + platform.w < -30 || x > state.width + 30) continue;
      if (platform.kind === 'crate') continue;
      if (platform.kind === 'gate' || platform.kind === 'wall') {
        const open = platform.kind === 'gate' && state.mission > platform.gateMission;
        if (open) continue;
        context.fillStyle = 'rgba(167,122,248,0.15)';
        context.fillRect(x, platform.y, platform.w, platform.h);
        context.strokeStyle = '#b28cff';
        context.lineWidth = 3;
        context.strokeRect(x + 2, platform.y, platform.w - 4, platform.h);
        for (let y = platform.y + 12; y < platform.y + platform.h; y += 24) {
          context.fillStyle = 'rgba(167,122,248,0.55)';
          context.fillRect(x + 4, y, platform.w - 8, 3);
        }
        continue;
      }
      const isGround = platform.ground === true;
      context.fillStyle = isGround ? '#151e31' : '#18243b';
      context.fillRect(x, platform.y, platform.w, platform.h);
      context.fillStyle = '#57d8f6';
      context.fillRect(x, platform.y, platform.w, 5);
      context.fillStyle = 'rgba(122,252,255,0.17)';
      for (let tile = x + 12; tile < x + platform.w; tile += 28) {
        context.fillRect(tile, platform.y + 12, 14, 3);
      }
    }
  };

  const drawHazardsAndProps = () => {
    for (const hazard of state.hazards) {
      const x = hazard.x - state.cameraX;
      if (x + hazard.w < 0 || x > state.width) continue;
      context.fillStyle = '#ff628c';
      for (let spike = 0; spike < hazard.w; spike += 14) {
        context.beginPath();
        context.moveTo(x + spike, hazard.y + hazard.h);
        context.lineTo(x + spike + 7, hazard.y);
        context.lineTo(x + spike + 14, hazard.y + hazard.h);
        context.closePath();
        context.fill();
      }
    }
    for (const prop of state.props) {
      const x = prop.x - state.cameraX;
      if (x + prop.w < 0 || x > state.width) continue;
      context.fillStyle = prop.kind === 'crate' ? '#594b7e' : '#24415e';
      context.fillRect(x, prop.y, prop.w, prop.h);
      context.strokeStyle = prop.kind === 'crate' ? '#aa8cff' : '#6deaff';
      context.strokeRect(x, prop.y, prop.w, prop.h);
      context.fillStyle = 'rgba(122,252,255,0.5)';
      context.fillRect(x + 6, prop.y + 8, prop.w - 12, 3);
    }
  };

  const drawCrystals = () => {
    for (const crystal of state.crystals) {
      if (crystal.collected) continue;
      const x = crystal.x - state.cameraX;
      if (x < -30 || x > state.width + 30) continue;
      const y = crystal.y + Math.sin(crystal.phase) * 5;
      context.save();
      context.translate(x, y);
      context.shadowBlur = 18;
      context.shadowColor = '#7afcff';
      context.fillStyle = '#7afcff';
      context.beginPath();
      context.moveTo(0, -13);
      context.lineTo(9, 0);
      context.lineTo(0, 13);
      context.lineTo(-9, 0);
      context.closePath();
      context.fill();
      context.restore();
    }
  };

  const drawStations = () => {
    for (const station of state.stations) {
      const x = station.x - state.cameraX;
      if (x < -100 || x > state.width + 100) continue;
      const activated = station.activated;
      const color = activated ? '#77f0a6' : station.kind === 'portal' ? '#ffa7f3' : '#72e9ff';
      const y = station.y;
      context.save();
      context.shadowBlur = activated ? 10 : 18;
      context.shadowColor = color;
      context.fillStyle = activated ? '#244c47' : '#132b40';
      context.fillRect(x - 19, y + 12, 38, 40);
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.strokeRect(x - 19, y + 12, 38, 40);
      context.fillStyle = color;
      context.fillRect(x - 9, y + 20, 18, 8);
      context.fillRect(x - 4, y + 34, 8, 10);
      context.restore();
      context.fillStyle = '#d8faff';
      context.font = '10px Inter, sans-serif';
      context.textAlign = 'center';
      const shortLabel = station.kind === 'intro'
        ? 'WELCOME'
        : station.kind === 'skill'
        ? 'SKILL'
        : station.kind === 'cinemates'
          ? 'EVENT DESK'
          : station.kind === 'watchmen'
            ? 'TEAM COMMS'
            : station.kind === 'portal'
              ? 'PORTAL'
              : activated ? 'ONLINE' : 'TERMINAL';
      context.fillText(activated ? 'ONLINE' : shortLabel, x, y + 68);
    }

    const station = nearestStation();
    if (station && state.running && overlay.hidden) {
      const x = station.x - state.cameraX;
      context.fillStyle = 'rgba(5,12,24,0.9)';
      context.fillRect(x - 88, station.y - 26, 176, 24);
      context.strokeStyle = '#7afcff';
      context.strokeRect(x - 88, station.y - 26, 176, 24);
      context.fillStyle = '#eaf9ff';
      context.font = '12px Inter, sans-serif';
      context.textAlign = 'center';
      context.fillText('E / ENTER  ·  INTERACT', x, station.y - 10);
    }
  };

  const drawPlayer = () => {
    const player = state.player;
    const screenX = player.x - state.cameraX;
    const walk = player.grounded ? Math.sin(player.walkTime) * 5 : 0;
    const bodyColor = player.landFlash > 0 ? '#a7fff5' : '#64d8f6';

    context.save();
    context.translate(screenX + player.width / 2, player.y);
    if (player.facing < 0) context.scale(-1, 1);
    context.fillStyle = '#f2d5a5';
    context.fillRect(-9, 1, 18, 17);
    context.fillStyle = '#15203a';
    context.fillRect(-10, 0, 20, 5);
    context.fillStyle = bodyColor;
    context.fillRect(-12, 18, 24, 17);
    context.fillStyle = '#dff8ff';
    context.fillRect(-14, 21, 4, 12);
    context.fillRect(10, 21, 4, 12);
    context.fillStyle = '#253251';
    context.fillRect(-10, 35, 8, 10 + walk);
    context.fillRect(2, 35, 8, 10 - walk);
    context.fillStyle = '#a77af8';
    context.fillRect(-11, 43 + walk, 10, 3);
    context.fillRect(2, 43 - walk, 10, 3);
    context.restore();

    if (player.landFlash > 0) {
      context.strokeStyle = `rgba(122,252,255,${player.landFlash * 3})`;
      context.beginPath();
      context.ellipse(screenX + player.width / 2, player.y + player.height + 3, 25, 5, 0, 0, Math.PI * 2);
      context.stroke();
    }
  };

  const drawParticles = () => {
    for (const particle of state.particles) {
      context.globalAlpha = Math.max(0, particle.life / particle.maxLife);
      context.fillStyle = particle.color;
      context.fillRect(particle.x - state.cameraX, particle.y, particle.size, particle.size);
    }
    context.globalAlpha = 1;
  };

  const drawZoneLabel = () => {
    const zone = Math.max(0, Math.min(4, Math.floor((state.player.x + 80) / zoneWidth)));
    const labels = ['STARTING AREA', 'ADA UNIVERSITY CAMPUS', 'ENGINEERING LAB', 'TEAM COORDINATION CENTER', 'FINAL PORTAL'];
    context.fillStyle = 'rgba(5,12,24,0.66)';
    context.fillRect(18, 18, Math.min(state.width - 36, 280), 34);
    context.fillStyle = '#a9efff';
    context.font = '11px Inter, sans-serif';
    context.textAlign = 'left';
    context.fillText(labels[zone], 30, 40);
    const visibleProgress = Math.max(0, Math.min(1, state.player.x / worldWidth));
    context.fillStyle = 'rgba(122,252,255,0.18)';
    context.fillRect(state.width - 148, 25, 128, 8);
    context.fillStyle = '#7afcff';
    context.fillRect(state.width - 148, 25, 128 * visibleProgress, 8);
    context.fillStyle = '#a7bfd6';
    context.font = '10px Inter, sans-serif';
    context.textAlign = 'right';
    context.fillText('WORLD MAP', state.width - 20, 18);
  };

  const draw = () => {
    if (!context || state.width === 0 || state.height === 0) return;
    context.save();
    if (state.shake > 0) {
      context.translate((Math.random() - 0.5) * 8 * state.shake * 8, (Math.random() - 0.5) * 7 * state.shake * 8);
    }
    drawBackground();
    drawLandmarks();
    drawPlatforms();
    drawHazardsAndProps();
    drawCrystals();
    drawStations();
    drawPlayer();
    drawParticles();
    drawZoneLabel();
    context.restore();
  };

  const loop = (timestamp) => {
    if (!state.running || state.paused || !overlay.hidden) return;
    const dt = Math.min(0.033, Math.max(0, (timestamp - state.previousTime) / 1000));
    state.previousTime = timestamp;
    update(dt);
    draw();
    requestAnimationFrame(loop);
  };

  const handleKeyDown = (event) => {
    if (!frameContainsTarget(event.target)) return;
    const key = event.code;
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'Space'].includes(key)) event.preventDefault();
    if (photoLightbox.open) return;
    if (event.target.closest('.game-photo-slot') && (key === 'Enter' || key === 'KeyE')) {
      event.preventDefault();
      event.target.click();
      return;
    }
    if (overlay.hidden === false) {
      if (key === 'Escape') {
        resumeGame();
      }
      return;
    }
    if (key === 'Escape') {
      if (state.running && !state.paused) togglePause();
      return;
    }
    if (key === 'Space' || key === 'ArrowUp' || key === 'KeyW') {
      if (!state.keys.has(key)) state.jumpBuffer = 0.13;
      if (state.running) state.keys.add(key);
      return;
    }
    if (key === 'KeyE' || key === 'Enter') {
      if (!event.repeat && state.running) interact();
      return;
    }
    if (state.running && ['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(key)) state.keys.add(key);
  };

  const frameContainsTarget = (target) => target === canvas || frame.contains(target);

  const handleKeyUp = (event) => {
    state.keys.delete(event.code);
    if (['Space', 'ArrowUp', 'KeyW'].includes(event.code)) state.touch.jump = false;
  };

  document.getElementById('startGame').addEventListener('click', startGame);
  setupPhotoSlots();
  document.getElementById('closeDialog').addEventListener('click', resumeGame);
  dialogContent.addEventListener('click', handleDialogAction);
  pauseButton.addEventListener('click', togglePause);
  document.getElementById('restartGame').addEventListener('click', resetGame);
  document.addEventListener('keydown', handleKeyDown);
  document.addEventListener('keyup', handleKeyUp);
  window.addEventListener('blur', () => {
    state.keys.clear();
    state.touch.left = false;
    state.touch.right = false;
    state.touch.jump = false;
  });

  document.querySelectorAll('.touch-controls [data-control]').forEach((button) => {
    const control = button.dataset.control;
    const setPressed = (pressed) => {
      if (control === 'interact') {
        if (pressed) interact();
      } else if (control === 'jump') {
        if (pressed && !state.touch.jump) state.jumpBuffer = 0.13;
        state.touch.jump = pressed;
      } else {
        state.touch[control] = pressed;
      }
    };
    button.addEventListener('pointerdown', (event) => {
      event.preventDefault();
      button.setPointerCapture(event.pointerId);
      setPressed(true);
    });
    button.addEventListener('pointerup', () => setPressed(false));
    button.addEventListener('pointercancel', () => setPressed(false));
    button.addEventListener('lostpointercapture', () => setPressed(false));
  });

  overlay.addEventListener('click', (event) => {
    if (event.target === overlay) {
      resumeGame();
    }
  });

  window.addEventListener('resize', () => {
    setCanvasSize();
    draw();
  });

  setCanvasSize();
  resetGame();
})();
