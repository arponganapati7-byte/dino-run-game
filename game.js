(() => {
  const canvas = document.querySelector('#game');
  const ctx = canvas.getContext('2d');
  const overlay = document.querySelector('#overlay');
  const playButton = document.querySelector('#play-button');
  const overlayKicker = document.querySelector('#overlay-kicker');
  const overlayTitle = document.querySelector('#overlay-title');
  const overlayCopy = document.querySelector('#overlay-copy');
  const scoreElement = document.querySelector('#score');
  const bestElement = document.querySelector('#best-score');
  const statusText = document.querySelector('#status-text');
  const statusDot = document.querySelector('#status-dot');
  const toast = document.querySelector('#toast');

  const WIDTH = 900;
  const HEIGHT = 300;
  const GROUND = 236;
  const DINO_X = 104;
  const BASE_SPEED = 350;
  const GRAVITY = 1750;
  const JUMP_POWER = 650;
  const COLORS = {
    green: '#477a58',
    darkGreen: '#315d42',
    leaf: '#83a67c',
    sand: '#e8d9ad',
    sandDark: '#cbbd91',
    sky: '#fcfbf2',
    cloud: '#ffffff',
    orange: '#d49a65'
  };

  let state = 'ready';
  let lastTime = 0;
  let elapsed = 0;
  let score = 0;
  let best = Number(localStorage.getItem('dino-run-best') || 0);
  let speed = BASE_SPEED;
  let spawnIn = 1.25;
  let obstacles = [];
  let particles = [];
  let clouds = [
    { x: 110, y: 58, scale: 1 },
    { x: 425, y: 92, scale: 0.72 },
    { x: 730, y: 49, scale: 0.9 }
  ];
  let groundMarks = Array.from({ length: 20 }, (_, i) => ({ x: i * 57, width: 15 + Math.random() * 20 }));
  let dino = { y: GROUND, vy: 0, onGround: true, ducking: false, runFrame: 0 };
  let toastTimer;
  let lastMilestone = 0;

  bestElement.textContent = formatScore(best);

  function formatScore(value) {
    return String(Math.floor(value)).padStart(5, '0');
  }

  function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(rect.width * ratio);
    canvas.height = Math.round(rect.height * ratio);
    ctx.setTransform(canvas.width / WIDTH, 0, 0, canvas.height / HEIGHT, 0, 0);
    draw();
  }

  function roundedRect(x, y, width, height, radius, color) {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, radius);
    ctx.fill();
  }

  function drawCloud(cloud) {
    const x = cloud.x;
    const y = cloud.y;
    const s = cloud.scale;
    ctx.fillStyle = COLORS.cloud;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.ellipse(x, y + 9 * s, 29 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x - 13 * s, y + 5 * s, 12 * s, 12 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 1 * s, y, 16 * s, 16 * s, 0, 0, Math.PI * 2);
    ctx.ellipse(x + 18 * s, y + 6 * s, 12 * s, 11 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  function drawDino() {
    const ducking = dino.ducking && dino.onGround;
    const height = ducking ? 27 : 45;
    const bottom = dino.y;
    const x = DINO_X;
    const frame = Math.floor(dino.runFrame) % 2;
    const color = COLORS.green;
    ctx.fillStyle = color;
    if (ducking) {
      roundedRect(x + 2, bottom - 26, 48, 21, 7, color);
      roundedRect(x + 35, bottom - 34, 20, 17, 7, color);
      roundedRect(x + 46, bottom - 31, 16, 5, 2, color);
      ctx.fillStyle = '#fff';
      ctx.fillRect(x + 47, bottom - 29, 3, 3);
      ctx.fillStyle = COLORS.darkGreen;
      ctx.fillRect(x + 48, bottom - 28, 1.5, 1.5);
      ctx.fillStyle = color;
      ctx.fillRect(x + 12, bottom - 7, 5, frame ? 7 : 4);
      ctx.fillRect(x + 34, bottom - 7, 5, frame ? 4 : 7);
      return;
    }

    roundedRect(x + 5, bottom - 33, 25, 30, 5, color);
    roundedRect(x + 23, bottom - 43, 21, 24, 5, color);
    ctx.fillRect(x + 27, bottom - 45, 7, 4);
    ctx.fillRect(x + 39, bottom - 37, 15, 5);
    ctx.fillRect(x + 2, bottom - 24, 9, 5);
    ctx.fillStyle = '#fff';
    ctx.fillRect(x + 38, bottom - 39, 3, 3);
    ctx.fillStyle = COLORS.darkGreen;
    ctx.fillRect(x + 39, bottom - 38, 1.5, 1.5);
    ctx.fillStyle = color;
    const legA = dino.onGround ? (frame ? 9 : 4) : 5;
    const legB = dino.onGround ? (frame ? 4 : 9) : 5;
    ctx.fillRect(x + 10, bottom - 8, 6, legA);
    ctx.fillRect(x + 24, bottom - 8, 6, legB);
    ctx.fillRect(x + 12, bottom - 3, 9, 3);
    ctx.fillRect(x + 26, bottom - 3, 9, 3);
  }

  function drawCactus(obstacle) {
    const { x, y, width: w, height: h } = obstacle;
    const color = '#6f966d';
    roundedRect(x + w * 0.35, y, w * 0.34, h, 5, color);
    if (w > 24) {
      roundedRect(x, y + h * 0.38, w * 0.38, h * 0.18, 4, color);
      ctx.fillRect(x, y + h * 0.38, w * 0.16, h * 0.27);
      roundedRect(x + w * 0.65, y + h * 0.2, w * 0.35, h * 0.17, 4, color);
      ctx.fillRect(x + w * 0.82, y + h * 0.2, w * 0.18, h * 0.28);
    } else {
      roundedRect(x - 5, y + h * 0.48, w * 0.5, h * 0.17, 3, color);
      ctx.fillRect(x - 5, y + h * 0.47, 5, h * 0.23);
    }
  }

  function drawBird(obstacle) {
    const { x, y } = obstacle;
    const flap = Math.sin(elapsed * 12) * 7;
    ctx.strokeStyle = COLORS.orange;
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, y + 11);
    ctx.quadraticCurveTo(x + 10, y + flap - 3, x + 20, y + 10);
    ctx.moveTo(x + 20, y + 10);
    ctx.quadraticCurveTo(x + 30, y + flap - 3, x + 40, y + 11);
    ctx.stroke();
    ctx.fillStyle = COLORS.orange;
    ctx.beginPath();
    ctx.arc(x + 20, y + 10, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  function draw() {
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    ctx.fillStyle = COLORS.sky;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);

    ctx.fillStyle = '#f1ead3';
    ctx.beginPath();
    ctx.ellipse(715, 231, 220, 48, 0, Math.PI, Math.PI * 2);
    ctx.ellipse(445, 235, 190, 31, 0, Math.PI, Math.PI * 2);
    ctx.fill();

    clouds.forEach(drawCloud);

    ctx.strokeStyle = COLORS.sandDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, GROUND + 1);
    ctx.lineTo(WIDTH, GROUND + 1);
    ctx.stroke();

    ctx.fillStyle = COLORS.sandDark;
    groundMarks.forEach(mark => {
      ctx.fillRect(mark.x, GROUND + 12, mark.width, 2);
      ctx.fillRect(mark.x + 19, GROUND + 25, 3, 2);
    });

    obstacles.forEach(obstacle => {
      if (obstacle.type === 'bird') drawBird(obstacle);
      else drawCactus(obstacle);
    });
    particles.forEach(particle => {
      ctx.globalAlpha = Math.max(0, particle.life / 0.45);
      ctx.fillStyle = '#9b9b73';
      ctx.fillRect(particle.x, particle.y, 3, 3);
    });
    ctx.globalAlpha = 1;
    drawDino();
  }

  function setStatus(nextState) {
    statusDot.classList.toggle('is-running', nextState === 'running');
    statusDot.classList.toggle('is-over', nextState === 'over');
    statusText.textContent = nextState === 'running' ? 'DIPPY IS ON THE MOVE' : nextState === 'over' ? 'A LITTLE STUMBLE' : 'READY WHEN YOU ARE';
  }

  function startGame() {
    if (state === 'running') return;
    state = 'running';
    elapsed = 0;
    score = 0;
    speed = BASE_SPEED;
    spawnIn = 1.15;
    obstacles = [];
    particles = [];
    dino = { y: GROUND, vy: 0, onGround: true, ducking: false, runFrame: 0 };
    lastMilestone = 0;
    lastTime = performance.now();
    scoreElement.textContent = formatScore(0);
    overlay.classList.add('is-hidden');
    setStatus(state);
    requestAnimationFrame(loop);
  }

  function endGame() {
    state = 'over';
    setStatus(state);
    const finalScore = Math.floor(score);
    const isBest = finalScore > best;
    if (isBest) {
      best = finalScore;
      localStorage.setItem('dino-run-best', String(best));
      bestElement.textContent = formatScore(best);
    }
    overlayKicker.textContent = isBest ? 'A BRAND NEW PERSONAL BEST!' : 'NICE LITTLE RUN';
    overlayTitle.textContent = isBest ? 'Look at you go!' : 'One more go?';
    overlayCopy.textContent = `You made it ${finalScore} points. Dippy believes in you.`;
    playButton.innerHTML = 'Run it back <span aria-hidden="true">→</span>';
    overlay.classList.remove('is-hidden');
  }

  function jump() {
    if (state !== 'running') return;
    if (dino.onGround) {
      dino.vy = -JUMP_POWER;
      dino.onGround = false;
      dino.ducking = false;
    }
  }

  function spawnObstacle() {
    const canFly = score > 230 && Math.random() > 0.68;
    if (canFly) {
      obstacles.push({ type: 'bird', x: WIDTH + 20, y: 176 + Math.random() * 20, width: 42, height: 25 });
    } else {
      const tall = Math.random() > 0.72;
      const width = tall ? 38 : 25;
      const height = tall ? 45 : 34;
      obstacles.push({ type: 'cactus', x: WIDTH + 20, y: GROUND - height, width, height });
    }
    spawnIn = Math.max(0.78, 1.35 + Math.random() * 0.85 - (speed - BASE_SPEED) / 850);
  }

  function addDust() {
    particles.push({ x: DINO_X + 8 + Math.random() * 22, y: GROUND - 2, life: 0.45 });
  }

  function collides(obstacle) {
    const ducking = dino.ducking && dino.onGround;
    const dinoHeight = ducking ? 24 : 39;
    const dinoWidth = ducking ? 48 : 31;
    const left = DINO_X + 5;
    const right = left + dinoWidth;
    const top = dino.y - dinoHeight;
    const bottom = dino.y - 2;
    const obstacleTop = obstacle.type === 'bird' ? obstacle.y + 3 : obstacle.y + 3;
    const obstacleBottom = obstacle.type === 'bird' ? obstacle.y + 19 : obstacle.y + obstacle.height - 2;
    const obstacleLeft = obstacle.x + 4;
    const obstacleRight = obstacle.x + obstacle.width - 4;
    return right > obstacleLeft && left < obstacleRight && bottom > obstacleTop && top < obstacleBottom;
  }

  function update(dt) {
    elapsed += dt;
    score += dt * (speed / 12);
    speed = Math.min(670, BASE_SPEED + score * 1.12);
    scoreElement.textContent = formatScore(score);

    const milestone = Math.floor(score / 100) * 100;
    if (milestone > 0 && milestone > lastMilestone) {
      lastMilestone = milestone;
      toast.textContent = milestone % 500 === 0 ? 'Dippy is flying! Keep going!' : 'Looking good out there!';
      toast.classList.add('is-visible');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove('is-visible'), 1350);
    }

    clouds.forEach(cloud => {
      cloud.x -= speed * dt * 0.075 * cloud.scale;
      if (cloud.x < -50) cloud.x = WIDTH + 60;
    });
    groundMarks.forEach(mark => {
      mark.x -= speed * dt;
      if (mark.x < -35) mark.x += WIDTH + 40;
    });

    if (!dino.onGround) {
      dino.vy += GRAVITY * dt;
      dino.y += dino.vy * dt;
      if (dino.y >= GROUND) {
        dino.y = GROUND;
        dino.vy = 0;
        dino.onGround = true;
      }
    } else {
      dino.runFrame += dt * speed / 36;
      if (Math.random() < dt * 3) addDust();
    }

    spawnIn -= dt;
    if (spawnIn <= 0) spawnObstacle();
    obstacles.forEach(obstacle => { obstacle.x -= speed * dt; });
    obstacles = obstacles.filter(obstacle => obstacle.x + obstacle.width > -10);

    particles.forEach(particle => {
      particle.x -= speed * dt * 0.4;
      particle.y += 14 * dt;
      particle.life -= dt;
    });
    particles = particles.filter(particle => particle.life > 0);

    if (obstacles.some(collides)) endGame();
  }

  function loop(now) {
    if (state !== 'running') return;
    const dt = Math.min((now - lastTime) / 1000, 0.035);
    lastTime = now;
    update(dt);
    draw();
    if (state === 'running') requestAnimationFrame(loop);
  }

  function onKeyDown(event) {
    if (['Space', 'ArrowUp', 'ArrowDown'].includes(event.code)) event.preventDefault();
    if ((event.code === 'Space' || event.code === 'ArrowUp' || event.code === 'KeyW') && !event.repeat) {
      if (state === 'running') jump();
      else startGame();
    }
    if (event.code === 'ArrowDown' || event.code === 'KeyS') {
      if (state === 'running') dino.ducking = true;
    }
  }

  function onKeyUp(event) {
    if (event.code === 'ArrowDown' || event.code === 'KeyS') dino.ducking = false;
  }

  playButton.addEventListener('click', startGame);
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  canvas.addEventListener('pointerdown', event => {
    event.preventDefault();
    if (state === 'running') jump();
    else startGame();
  });
  window.addEventListener('blur', () => { dino.ducking = false; });
  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();
  draw();
})();
