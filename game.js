/* ساحة — نموذج تجريبي (مرحلة ١)
   لاعّب واحد: مدينة صغيرة، غرفتين، ٦ أسلحة، قنبلة، ٣ شخصيات، ٦ حالات حركة.
   مبني على three.js r147 (UMD) + GLTFLoader. */
(function () {
  'use strict';
  var T = window.THREE;
  var $ = function (s) { return document.querySelector(s); };
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var DEG = Math.PI / 180;

  // ---------------- بيانات ----------------
  var HOST = 'https://3del240-del.github.io/hero-model/';
  var CHARS = [
    { id: 'soldier', name: 'الجندي', file: 'soldier.glb', tint: null, note: 'فيه الست حركات كاملة' },
    { id: 'hero', name: 'البطل', file: '2-hero.glb', tint: null, note: 'كرتوني، ٤ حركات' },
    { id: 'shadow', name: 'الظل', file: 'soldier.glb', tint: 0x9b3a3a, note: 'الجندي بلون غامق' }
  ];
  var WEAPONS = [
    { id: 'm416', name: 'M416', kind: 'بندقية', dmg: 23, rpm: 690, mag: 30, reserve: 120, spread: 0.9, auto: true, reload: 2.1, range: 130, pellets: 1 },
    { id: 'ump', name: 'UMP45', kind: 'رشاش', dmg: 17, rpm: 850, mag: 25, reserve: 150, spread: 1.5, auto: true, reload: 1.8, range: 80, pellets: 1 },
    { id: 's686', name: 'S686', kind: 'شوزن', dmg: 11, rpm: 120, mag: 2, reserve: 30, spread: 4.5, auto: false, reload: 2.4, range: 26, pellets: 8 },
    { id: 'kar98', name: 'Kar98k', kind: 'قناص', dmg: 72, rpm: 45, mag: 5, reserve: 25, spread: 0.18, auto: false, reload: 3.0, range: 300, pellets: 1 },
    { id: 'p92', name: 'P92', kind: 'مسدس', dmg: 19, rpm: 330, mag: 15, reserve: 60, spread: 1.7, auto: false, reload: 1.6, range: 55, pellets: 1 },
    { id: 'pan', name: 'المقلاة', kind: 'قريب', dmg: 55, rpm: 110, mag: 1, reserve: 0, spread: 0, auto: false, reload: 0, range: 2.8, pellets: 1, melee: true }
  ];

  // ---------------- المشهد ----------------
  var container = $('#c');
  var renderer = new T.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.8));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  if ('outputEncoding' in renderer) renderer.outputEncoding = T.sRGBEncoding;
  container.appendChild(renderer.domElement);

  var scene = new T.Scene();
  scene.background = new T.Color(0x8aa8c4);
  scene.fog = new T.Fog(0x8aa8c4, 55, 150);

  var camera = new T.PerspectiveCamera(68, window.innerWidth / window.innerHeight, 0.1, 400);

  var hemi = new T.HemisphereLight(0xcfe4ff, 0x40454c, 0.95);
  scene.add(hemi);
  var sun = new T.DirectionalLight(0xffeccb, 1.5);
  sun.position.set(28, 46, 18);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  var sc = sun.shadow.camera;
  sc.left = -40; sc.right = 40; sc.top = 40; sc.bottom = -40; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0008;
  scene.add(sun);

  var colliders = [];   // {x0,x1,z0,z1,h}
  var walls = [];       // ميشات للتصادم بالرصاص والكاميرا
  var mats = {};
  function mat(color) {
    var k = String(color);
    if (!mats[k]) mats[k] = new T.MeshLambertMaterial({ color: color });
    return mats[k];
  }
  function addBox(w, h, d, x, z, color, o) {
    o = o || {};
    var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(color));
    m.position.set(x, (o.y != null ? o.y : h / 2), z);
    m.castShadow = o.shadow !== false;
    m.receiveShadow = true;
    scene.add(m);
    if (o.collide !== false) colliders.push({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h: (o.y || 0) + h });
    if (o.wall !== false) walls.push(m);
    return m;
  }
  function addCrate(x, z, s, color) {
    s = s || 1.2;
    return addBox(s, s, s, x, z, color || 0x8a6b4a, { y: s / 2 });
  }

  function buildCity() {
    var ground = new T.Mesh(new T.PlaneGeometry(200, 200), mat(0x34383d));
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    scene.add(ground);

    var roadMat = new T.MeshLambertMaterial({ color: 0x40464d });
    [[120, 9, 0, 22], [120, 9, 0, -22], [9, 120, -18, 0], [9, 120, 18, 0]].forEach(function (r) {
      var p = new T.Mesh(new T.PlaneGeometry(r[0], r[1]), roadMat);
      p.rotation.x = -Math.PI / 2;
      p.position.set(r[2], 0.02, r[3]);
      p.receiveShadow = true;
      scene.add(p);
    });

    var W = 32, WC = 0x555b63;
    addBox(W * 2, 3, 0.8, 0, -W, WC);
    addBox(W * 2, 3, 0.8, 0, W, WC);
    addBox(0.8, 3, W * 2, -W, 0, WC);
    addBox(0.8, 3, W * 2, W, 0, WC);

    // ---------- المبنى الرئيسي: أوضة قدام وأوضة ورا ----------
    var BH = 3.4, BT = 0.4, BC = 0xb9b2a4;
    addBox(9, BH, BT, -5.5, 8, BC);      // حيطة القدام شمال (باب في النص)
    addBox(9, BH, BT, 5.5, 8, BC);
    addBox(9, BH, BT, -5.5, -8, BC);     // حيطة الضهر
    addBox(9, BH, BT, 5.5, -8, BC);
    addBox(BT, BH, 16.4, -10, 0, BC);    // غرب
    addBox(BT, BH, 6.5, 10, -4.75, BC);  // شرق (باب في النص)
    addBox(BT, BH, 6.5, 10, 4.75, BC);
    addBox(6, BH, BT, -7, 0, BC);        // الفاصل بين الأوضتين (باب عند x=-3)
    addBox(12, BH, BT, 4, 0, BC);

    // غطا جوه الأوضتين
    addCrate(-6, 5); addCrate(6, 5);
    addCrate(4, -5, 1.4); addCrate(-6, -5);
    addBox(2.4, 0.9, 1.2, 0, 5.4, 0x7d6a55);   // طاولة

    // ---------- عمارات حوالين ----------
    addBox(10, 5, 8, 20, -20, 0x7d7466);
    addBox(8, 4, 10, -20, -18, 0x6f7a72);
    addBox(10, 6, 8, 22, 16, 0x6a6f78);
    addBox(8, 4.5, 8, -20, 16, 0x7a6a6a);
    addBox(6, 3.2, 6, -24, 0, 0x6b7078);
    addBox(6, 3.6, 6, 24, -2, 0x74796f);

    // ---------- حواجز وغطا ----------
    addBox(10, 1.2, 0.5, 4, 14, 0x9aa0a6);
    addBox(0.5, 1.2, 8, -8, 16, 0x9aa0a6);
    addBox(8, 1.2, 0.5, -14, 4, 0x9aa0a6);
    addBox(0.5, 1.2, 10, 16, 2, 0x9aa0a6);
    addBox(6, 1.1, 0.5, -4, -14, 0x9aa0a6);
    addBox(0.5, 1.1, 7, 8, -18, 0x9aa0a6);
    addCrate(14, 20); addCrate(15.3, 20.2, 1); addCrate(-16, -8);
    addCrate(18, 6); addCrate(-12, 22); addCrate(-13.2, 21.6, 1);
    addCrate(6, -20); addCrate(-20, -6);
    // براميل
    [[12, -12], [12.9, -12.4], [-9, 20]].forEach(function (b) {
      var c = new T.Mesh(new T.CylinderGeometry(0.42, 0.42, 1.1, 10), mat(0x5f7a5a));
      c.position.set(b[0], 0.55, b[1]);
      c.castShadow = true; c.receiveShadow = true;
      scene.add(c);
      walls.push(c);
      colliders.push({ x0: b[0] - 0.42, x1: b[0] + 0.42, z0: b[1] - 0.42, z1: b[1] + 0.42, h: 1.1 });
    });
  }
  buildCity();

  var SPAWNS = [
    { x: 0, z: 24 }, { x: -17, z: -23 }, { x: 20, z: 6 },
    { x: 0, z: -23 }, { x: -23, z: -3 }, { x: 15, z: 24 }, { x: -6, z: -3 }
  ];

  function collideCircle(p, r) {
    for (var i = 0; i < colliders.length; i++) {
      var c = colliders[i];
      if (p.y > c.h - 0.05) continue;
      var cx = clamp(p.x, c.x0, c.x1), cz = clamp(p.z, c.z0, c.z1);
      var dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
      if (d2 > r * r) continue;
      if (d2 < 1e-7) {
        var dl = p.x - c.x0, dr = c.x1 - p.x, dn = p.z - c.z0, df = c.z1 - p.z;
        var m = Math.min(dl, dr, dn, df);
        if (m === dl) p.x = c.x0 - r; else if (m === dr) p.x = c.x1 + r;
        else if (m === dn) p.z = c.z0 - r; else p.z = c.z1 + r;
      } else {
        var d = Math.sqrt(d2), push = r - d;
        p.x += (dx / d) * push;
        p.z += (dz / d) * push;
      }
    }
    p.x = clamp(p.x, -31.2, 31.2);
    p.z = clamp(p.z, -31.2, 31.2);
  }

  // ---------------- صوت ----------------
  var actx = null, noiseBuf = null, muted = false;
  function initAudio() {
    if (actx) return;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    actx = new AC();
    var n = actx.sampleRate * 0.6, b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    noiseBuf = b;
  }
  function boom(dur, f0, f1, gain, type) {
    if (!actx || muted) return;
    var src = actx.createBufferSource(); src.buffer = noiseBuf;
    var filt = actx.createBiquadFilter(); filt.type = type || 'lowpass';
    filt.frequency.setValueAtTime(f0, actx.currentTime);
    filt.frequency.exponentialRampToValueAtTime(Math.max(60, f1), actx.currentTime + dur);
    var g = actx.createGain();
    g.gain.setValueAtTime(gain, actx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, actx.currentTime + dur);
    src.connect(filt); filt.connect(g); g.connect(actx.destination);
    src.start(); src.stop(actx.currentTime + dur + 0.02);
  }
  function sfxShot(kind) {
    if (kind === 'قناص') boom(0.32, 3200, 300, 0.32);
    else if (kind === 'شوزن') boom(0.26, 2200, 220, 0.34);
    else if (kind === 'قريب') boom(0.09, 1800, 700, 0.18);
    else boom(0.13, 4200, 600, 0.22);
  }
  function sfxExplode() { boom(0.75, 900, 90, 0.5); }
  function sfxHit() { boom(0.07, 1400, 400, 0.12, 'bandpass'); }

  // ---------------- الشخصيات ----------------
  var CLIP_KEYS = {
    idle: ['Idle'], walk: ['Walk'], run: ['Run'], jump: ['Jump'],
    crouch: ['Crouch'], prone: ['Prone'], weapon: ['WeaponHold']
  };

  function Actor(gltf, opts) {
    opts = opts || {};
    this.root = new T.Group();
    this.model = gltf.scene;
    this.baseScale = opts.scale || 1;
    this.model.scale.setScalar(this.baseScale);
    var tint = opts.tint != null ? new T.Color(opts.tint) : null;
    this.model.traverse(function (o) {
      if (!o.isMesh) return;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.isSkinnedMesh) o.frustumCulled = false;
      if (tint) {
        o.material = o.material.clone();
        o.material.color = o.material.color.clone().lerp(tint, 0.8);
      }
    });
    this.root.add(this.model);
    this.mixer = new T.AnimationMixer(this.model);
    this.actions = {};
    var self = this;
    Object.keys(CLIP_KEYS).forEach(function (k) {
      var clip = null;
      for (var i = 0; i < CLIP_KEYS[k].length; i++) {
        clip = T.AnimationClip.findByName(gltf.animations, CLIP_KEYS[k][i]);
        if (clip) break;
      }
      if (clip) self.actions[k] = self.mixer.clipAction(clip);
    });
    this.handBone = null;
    this.model.traverse(function (o) {
      if (!self.handBone && /RightHand|Hand_R|hand_?r$/i.test(o.name)) self.handBone = o;
    });
    this.gun = null;
    this.state = null;
    this.cur = null;
    this.setState('idle', 0);
  }

  Actor.prototype.has = function (k) { return !!this.actions[k]; };

  Actor.prototype.setState = function (name, fade) {
    fade = fade == null ? 0.16 : fade;
    if (this.state === name) return;
    var act = this.actions[name] || this.actions.idle;
    if (!act) return;
    if (name === 'prone' && this.actions.prone) {
      act.setLoop(T.LoopOnce, 1);
      act.clampWhenFinished = true;
    } else {
      act.setLoop(T.LoopRepeat, Infinity);
      act.clampWhenFinished = false;
    }
    act.reset();
    act.setEffectiveWeight(1);
    act.enabled = true;
    act.fadeIn(fade).play();
    if (name === 'prone' && this.actions.prone) act.time = act.getClip().duration - 0.04;
    if (this.cur && this.cur !== act) this.cur.fadeOut(fade);
    this.cur = act;
    this.state = name;
    // تعويض الحركات الناقصة في الموديلات التانية
    var m = this.model;
    m.rotation.x = 0; m.position.set(0, 0, 0);
    m.scale.setScalar(this.baseScale);
    if (!this.actions.crouch && (name === 'crouch')) {
      m.scale.y = this.baseScale * 0.68;
    }
    if (!this.actions.prone && name === 'prone') {
      m.rotation.x = -Math.PI / 2;
      m.position.y = 0.26;
    }
  };

  Actor.prototype.setGun = function (kind, color) {
    if (this.gun) { this.gun.parent && this.gun.parent.remove(this.gun); this.gun = null; }
    var g = new T.Group();
    var body = new T.Mesh(new T.BoxGeometry(0.08, 0.1, 0.42), mat(color || 0x2b2f35));
    body.position.z = 0.1;
    var bar = new T.Mesh(new T.BoxGeometry(0.035, 0.035, 0.34), mat(0x15181c));
    bar.position.set(0, 0.03, 0.38);
    var grip = new T.Mesh(new T.BoxGeometry(0.06, 0.14, 0.08), mat(0x22262b));
    grip.position.set(0, -0.1, -0.02);
    g.add(body); g.add(bar); g.add(grip);
    if (kind === 'قناص') { bar.scale.z = 1.8; g.scale.setScalar(1.15); }
    if (kind === 'شوزن') { bar.scale.z = 1.2; }
    if (kind === 'قريب') { g.clear(); var pan = new T.Mesh(new T.CylinderGeometry(0.16, 0.13, 0.05, 12), mat(0x3a3f45)); pan.rotation.x = Math.PI / 2; g.add(pan); }
    g.traverse(function (o) { if (o.isMesh) { o.castShadow = true; } });
    if (this.handBone) {
      g.position.set(0, 0.02, 0.03);
      g.rotation.set(Math.PI / 2, 0, 0);
      this.handBone.add(g);
    } else {
      g.position.set(0.22, 1.12, 0.34);
      this.model.add(g);
    }
    this.gun = g;
  };

  Actor.prototype.muzzle = function (out) {
    if (this.gun) { this.gun.getWorldPosition(out); return out; }
    this.root.getWorldPosition(out);
    out.y += 1.35;
    return out;
  };

  Actor.prototype.update = function (dt) { this.mixer.update(dt); };

  // ---------------- اللاعب ----------------
  var player = {
    pos: new T.Vector3(0, 0, 24),
    vy: 0, onGround: true, yaw: Math.PI, speed: 0,
    hp: 100, crouch: false, prone: false, aiming: false,
    radius: 0.42, actor: null, dead: false, kills: 0
  };
  var gun = { idx: 0, ammo: [], reserve: [], next: 0, reloading: 0, nades: 1 };
  function resetGuns() {
    gun.ammo = WEAPONS.map(function (w) { return w.mag; });
    gun.reserve = WEAPONS.map(function (w) { return w.reserve; });
    gun.idx = 0; gun.next = 0; gun.reloading = 0; gun.nades = 1;
  }
  resetGuns();

  var camYaw = Math.PI, camPitch = 0.14, camDist = 4.6;
  var now = 0, shake = 0;
  var bots = [], tracers = [], effects = [], grenades = [];
  var raycaster = new T.Raycaster();
  var hitTargets = [];

  function lerpAngle(a, b, t) {
    var d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
    if (d < -Math.PI) d += Math.PI * 2;
    return a + d * t;
  }

  function playerStateName() {
    if (!player.onGround) return 'jump';
    if (player.prone) return 'prone';
    if (player.crouch) return 'crouch';
    if (player.aiming) return 'weapon';
    if (player.speed > 0.6) return 'run';
    return 'idle';
  }
  var STATE_AR = { idle: 'وقوف', run: 'جري', jump: 'نط', weapon: 'مسك السلاح', crouch: 'قعود', prone: 'نوم على الأرض' };

  function updatePlayer(dt) {
    if (player.dead || !player.actor) return;
    var jx = input.move.x, jy = input.move.y;
    var mag = Math.min(1, Math.sqrt(jx * jx + jy * jy));
    var moving = mag > 0.12;
    var fwd = new T.Vector3(Math.sin(camYaw), 0, Math.cos(camYaw));
    var right = new T.Vector3(-fwd.z, 0, fwd.x);
    var dir = new T.Vector3().addScaledVector(fwd, jy).addScaledVector(right, jx);
    if (dir.lengthSq() > 1e-6) dir.normalize();

    var speed = 0;
    if (moving) {
      if (player.prone) speed = 0.8;
      else if (player.crouch) speed = 1.8;
      else if (player.aiming) speed = 2.0;
      else speed = mag > 0.82 ? 5.6 : 3.3;
    }
    player.speed = speed;
    player.pos.addScaledVector(dir, speed * dt);
    collideCircle(player.pos, player.radius);

    if (!player.onGround) {
      player.vy -= 16 * dt;
      player.pos.y += player.vy * dt;
      if (player.pos.y <= 0) { player.pos.y = 0; player.vy = 0; player.onGround = true; }
    }

    var targetYaw = player.aiming ? camYaw : (moving ? Math.atan2(dir.x, dir.z) : player.yaw);
    player.yaw = lerpAngle(player.yaw, targetYaw, Math.min(1, dt * 12));

    player.actor.root.position.copy(player.pos);
    player.actor.root.rotation.y = player.yaw;
    var st = playerStateName();
    player.actor.setState(st);
    if (st === 'run' && player.actor.cur) {
      player.actor.cur.setEffectiveTimeScale(player.speed > 4.5 ? 1.15 : 0.9);
    }
    player.actor.update(dt);
  }

  function jump() {
    if (player.dead || !player.onGround) return;
    if (player.prone) { player.prone = false; return; }
    player.onGround = false;
    player.vy = 5.4;
    if (player.actor) player.actor.setState('jump', 0.08);
  }

  // ---------------- الكاميرا ----------------
  var camTarget = new T.Vector3(), camPos = new T.Vector3(), camDir = new T.Vector3();
  function updateCamera(dt) {
    camTarget.set(player.pos.x, player.pos.y + (player.prone ? 0.9 : player.crouch ? 1.15 : 1.55), player.pos.z);
    camPitch = clamp(camPitch, -0.55, 1.05);
    var cp = Math.cos(camPitch), sp = Math.sin(camPitch);
    camDir.set(Math.sin(camYaw) * cp, -sp, Math.cos(camYaw) * cp).normalize();
    var dist = player.aiming ? 2.5 : camDist;
    var want = new T.Vector3().copy(camTarget).addScaledVector(camDir, -dist);
    // منع الكاميرا تدخل الحيطة
    var toCam = new T.Vector3().subVectors(want, camTarget);
    var len = toCam.length();
    raycaster.set(camTarget, toCam.clone().normalize());
    raycaster.far = len;
    var hits = raycaster.intersectObjects(walls, false);
    if (hits.length) {
      want.copy(camTarget).addScaledVector(toCam.normalize(), Math.max(0.6, hits[0].distance - 0.25));
    }
    camPos.lerp(want, Math.min(1, dt * 14));
    camera.position.copy(camPos);
    if (shake > 0) {
      camera.position.x += rnd(-shake, shake);
      camera.position.y += rnd(-shake, shake);
      shake = Math.max(0, shake - dt * 1.6);
    }
    var look = new T.Vector3().copy(camTarget).addScaledVector(camDir, 6);
    camera.lookAt(look);
  }

  // ---------------- المؤثرات ----------------
  function tracer(a, b, color) {
    var geo = new T.BufferGeometry().setFromPoints([a.clone(), b.clone()]);
    var line = new T.Line(geo, new T.LineBasicMaterial({ color: color || 0xffd479, transparent: true, opacity: 0.95 }));
    scene.add(line);
    tracers.push({ obj: line, t: 0.075, max: 0.075 });
  }
  function spark(p, color, size) {
    var m = new T.Mesh(new T.SphereGeometry(size || 0.09, 6, 6),
      new T.MeshBasicMaterial({ color: color || 0xffd479, transparent: true, opacity: 0.95 }));
    m.position.copy(p);
    scene.add(m);
    effects.push({ obj: m, t: 0.16, max: 0.16, grow: 1.6 });
  }
  function explodeAt(p) {
    var m = new T.Mesh(new T.SphereGeometry(1, 12, 12),
      new T.MeshBasicMaterial({ color: 0xffb14d, transparent: true, opacity: 0.9 }));
    m.position.copy(p);
    scene.add(m);
    effects.push({ obj: m, t: 0.45, max: 0.45, grow: 7 });
    var light = new T.PointLight(0xffb060, 3, 22);
    light.position.copy(p);
    scene.add(light);
    effects.push({ obj: light, t: 0.3, max: 0.3, light: true });
    sfxExplode();
    shake = Math.max(shake, 0.22);
    var i, b, d;
    for (i = 0; i < bots.length; i++) {
      b = bots[i];
      if (b.dead) continue;
      d = b.pos.distanceTo(p);
      if (d < 8) damageBot(b, Math.round(105 * (1 - d / 8)), true);
    }
    d = player.pos.distanceTo(p);
    if (d < 7.5) damagePlayer(Math.round(65 * (1 - d / 7.5)));
  }
  function updateEffects(dt) {
    var i, e;
    for (i = tracers.length - 1; i >= 0; i--) {
      e = tracers[i]; e.t -= dt;
      e.obj.material.opacity = Math.max(0, e.t / e.max);
      if (e.t <= 0) { scene.remove(e.obj); e.obj.geometry.dispose(); tracers.splice(i, 1); }
    }
    for (i = effects.length - 1; i >= 0; i--) {
      e = effects[i]; e.t -= dt;
      var k = Math.max(0, e.t / e.max);
      if (e.light) { e.obj.intensity = 3 * k; }
      else {
        e.obj.material.opacity = k;
        var s = 1 + (1 - k) * (e.grow || 1.6);
        e.obj.scale.setScalar(s);
      }
      if (e.t <= 0) { scene.remove(e.obj); effects.splice(i, 1); }
    }
  }

  // ---------------- السلاح والضرب ----------------
  var worldHit = walls;
  function currentWeapon() { return WEAPONS[gun.idx]; }
  function botMeshes() {
    var out = [];
    for (var i = 0; i < bots.length; i++) if (!bots[i].dead) out.push(bots[i].actor.model);
    return out;
  }
  function findBotByObject(o) {
    var n = o;
    while (n) { if (n.userData && n.userData.bot) return n.userData.bot; n = n.parent; }
    return null;
  }
  function tryReload() {
    var w = currentWeapon();
    if (w.melee || gun.reloading > 0) return;
    if (gun.ammo[gun.idx] >= w.mag || gun.reserve[gun.idx] <= 0) return;
    gun.reloading = w.reload;
    toast('تلقيم…');
  }
  function finishReload() {
    var w = currentWeapon();
    var take = Math.min(w.mag - gun.ammo[gun.idx], gun.reserve[gun.idx]);
    gun.ammo[gun.idx] += take;
    gun.reserve[gun.idx] -= take;
  }
  function shoot() {
    if (player.dead || gun.reloading > 0 || !player.actor) return;
    var w = currentWeapon();
    if (now < gun.next) return;
    if (!w.melee && gun.ammo[gun.idx] <= 0) { tryReload(); return; }
    gun.next = now + 60 / w.rpm;
    if (!w.melee) gun.ammo[gun.idx]--;
    sfxShot(w.kind);
    var origin = new T.Vector3();
    player.actor.muzzle(origin);
    var from = camera.position.clone();
    var dirBase = new T.Vector3();
    camera.getWorldDirection(dirBase);
    var spread = w.spread * DEG;
    var hitAny = false;
    var targets = worldHit.concat(botMeshes());
    for (var i = 0; i < w.pellets; i++) {
      var dir = dirBase.clone();
      dir.x += rnd(-spread, spread); dir.y += rnd(-spread, spread); dir.z += rnd(-spread, spread);
      dir.normalize();
      raycaster.set(from, dir);
      raycaster.far = w.range;
      var hits = raycaster.intersectObjects(targets, true);
      var end = from.clone().addScaledVector(dir, w.range);
      if (hits.length) {
        end = hits[0].point.clone();
        var b = findBotByObject(hits[0].object);
        if (b && !b.dead) { damageBot(b, w.dmg, false); hitAny = true; }
        else spark(end, 0xffd479, 0.07);
      }
      tracer(origin, end, 0xfff0b8);
    }
    if (hitAny) { hitMarker(); sfxHit(); }
    shake = Math.max(shake, w.melee ? 0.02 : 0.03);
    if (!w.melee && gun.ammo[gun.idx] <= 0) tryReload();
    updateHud();
  }
  function switchWeapon(i) {
    if (i === gun.idx || i < 0 || i >= WEAPONS.length) return;
    gun.idx = i; gun.reloading = 0;
    if (player.actor) player.actor.setGun(WEAPONS[i].kind);
    toast(WEAPONS[i].name + ' — ' + WEAPONS[i].kind);
    updateHud();
  }

  // ---------------- الأعداء ----------------
  function Bot(gltf, spawn) {
    var self = this;
    this.actor = new Actor(gltf, { tint: 0xc0503a });
    this.actor.setGun('بندقية');
    this.pos = new T.Vector3(spawn.x, 0, spawn.z);
    this.yaw = rnd(0, 6.28);
    this.hp = 100; this.dead = false; this.deadT = 0; this.nextShot = rnd(1, 3);
    this.actor.root.position.copy(this.pos);
    this.actor.model.traverse(function (o) { o.userData.bot = self; });
    this.actor.root.userData.bot = self;
    scene.add(this.actor.root);
  }
  function hasLos(a, b) {
    var from = a.clone(); from.y += 1.25;
    var to = b.clone(); to.y += 1.15;
    var dir = new T.Vector3().subVectors(to, from);
    var dist = dir.length();
    dir.normalize();
    raycaster.set(from, dir);
    raycaster.far = dist - 0.3;
    var hits = raycaster.intersectObjects(walls, false);
    return hits.length === 0;
  }
  Bot.prototype.fire = function (dist) {
    var from = new T.Vector3();
    this.actor.muzzle(from);
    var to = player.pos.clone(); to.y += 1.2;
    tracer(from, to, 0xff9a6a);
    var chance = clamp(1.2 - dist / 42, 0.2, 0.8);
    if (Math.random() < chance) damagePlayer(Math.round(rnd(6, 11)));
  };
  Bot.prototype.update = function (dt) {
    if (this.dead) {
      this.deadT += dt;
      this.actor.update(dt);
      if (this.deadT > 4.5) this.respawn();
      return;
    }
    var toP = new T.Vector3().subVectors(player.pos, this.pos);
    var dist = toP.length();
    toP.y = 0;
    if (toP.lengthSq() > 1e-4) toP.normalize();
    var los = !player.dead && hasLos(this.pos, player.pos);
    var moving = true;
    if (los && dist < 34) {
      this.yaw = Math.atan2(toP.x, toP.z);
      if (dist > 9) this.pos.addScaledVector(toP, 2.9 * dt);
      else {
        var side = new T.Vector3(-toP.z, 0, toP.x);
        this.pos.addScaledVector(side, Math.sin(now * 1.5 + this.pos.x) * 1.8 * dt);
      }
      this.nextShot -= dt;
      if (this.nextShot <= 0) { this.nextShot = rnd(1.2, 2.0); this.fire(dist); }
    } else {
      this.yaw += dt * 0.5;
      this.pos.x += Math.sin(this.yaw) * 1.3 * dt;
      this.pos.z += Math.cos(this.yaw) * 1.3 * dt;
    }
    collideCircle(this.pos, 0.42);
    this.pos.y = 0;
    this.actor.root.position.copy(this.pos);
    this.actor.root.rotation.y = this.yaw;
    this.actor.setState(moving ? 'run' : 'idle');
    this.actor.update(dt);
  };
  Bot.prototype.respawn = function () {
    var best = null, bestD = -1;
    for (var i = 0; i < SPAWNS.length; i++) {
      var d = Math.hypot(SPAWNS[i].x - player.pos.x, SPAWNS[i].z - player.pos.z);
      if (d > bestD) { bestD = d; best = SPAWNS[i]; }
    }
    this.pos.set(best.x, 0, best.z);
    this.hp = 100; this.dead = false; this.deadT = 0; this.nextShot = rnd(1, 2.5);
    this.actor.setState('idle', 0.01);
    this.actor.root.position.copy(this.pos);
    this.actor.model.rotation.x = 0;
  };
  function damageBot(b, dmg, splash) {
    if (b.dead) return;
    b.hp -= dmg;
    if (!splash) spark(b.pos.clone().setY(1.1), 0xff5b4d, 0.1);
    if (b.hp <= 0) {
      b.dead = true; b.deadT = 0;
      b.actor.setState('prone', 0.1);
      player.kills++;
      toast('قتلت واحد! (' + player.kills + ')');
      updateHud();
    }
  }
  function damagePlayer(dmg) {
    if (player.dead) return;
    player.hp = Math.max(0, player.hp - dmg);
    flashVignette();
    shake = Math.max(shake, 0.06);
    updateHud();
    if (player.hp <= 0) killPlayer();
  }
  function killPlayer() {
    player.dead = true;
    if (player.actor) player.actor.setState('prone', 0.2);
    $('#deadKills').textContent = player.kills;
    $('#dead').classList.add('on');
  }

  // ---------------- الإدخال ----------------
  var input = { move: { x: 0, y: 0 }, firing: false };
  var keys = {};
  var stickEl = $('#stick'), knob = $('#knob');
  var stickId = null, stickCenter = { x: 0, y: 0 }, lookId = null, lookLast = { x: 0, y: 0 };
  var usingKeys = false;

  function setStick(cx, cy) {
    var r = stickEl.getBoundingClientRect();
    var rad = r.width / 2;
    var dx = (cx - stickCenter.x) / rad, dy = (cy - stickCenter.y) / rad;
    var m = Math.sqrt(dx * dx + dy * dy);
    if (m > 1) { dx /= m; dy /= m; m = 1; }
    input.move.x = dx;
    input.move.y = -dy;
    knob.style.transform = 'translate(' + (dx * rad * 0.62) + 'px,' + (dy * rad * 0.62) + 'px)';
  }
  function resetStick() {
    stickId = null; input.move.x = 0; input.move.y = 0;
    knob.style.transform = 'translate(0,0)';
  }
  stickEl.addEventListener('pointerdown', function (e) {
    e.preventDefault(); e.stopPropagation();
    var r = stickEl.getBoundingClientRect();
    stickCenter.x = r.left + r.width / 2; stickCenter.y = r.top + r.height / 2;
    stickId = e.pointerId;
    try { stickEl.setPointerCapture(e.pointerId); } catch (err) {}
    setStick(e.clientX, e.clientY);
  });
  stickEl.addEventListener('pointermove', function (e) {
    if (e.pointerId !== stickId) return;
    e.preventDefault(); setStick(e.clientX, e.clientY);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
    stickEl.addEventListener(ev, function (e) { if (e.pointerId === stickId) resetStick(); });
  });

  var canvasEl = renderer.domElement;
  canvasEl.addEventListener('pointerdown', function (e) {
    if (lookId !== null) return;
    lookId = e.pointerId;
    lookLast.x = e.clientX; lookLast.y = e.clientY;
  });
  canvasEl.addEventListener('pointermove', function (e) {
    if (e.pointerId !== lookId) return;
    var dx = e.clientX - lookLast.x, dy = e.clientY - lookLast.y;
    lookLast.x = e.clientX; lookLast.y = e.clientY;
    camYaw -= dx * 0.0055;
    camPitch += dy * 0.0042;
  });
  ['pointerup', 'pointercancel'].forEach(function (ev) {
    canvasEl.addEventListener(ev, function (e) { if (e.pointerId === lookId) lookId = null; });
  });

  function hold(id, down, up) {
    var el = $(id);
    el.addEventListener('pointerdown', function (e) {
      e.preventDefault(); e.stopPropagation();
      el.classList.add('down');
      try { el.setPointerCapture(e.pointerId); } catch (err) {}
      down();
    });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (ev) {
      el.addEventListener(ev, function () { el.classList.remove('down'); if (up) up(); });
    });
  }
  hold('#fire', function () { input.firing = true; shoot(); }, function () { input.firing = false; });
  hold('#aim', function () { player.aiming = true; }, function () { player.aiming = false; });
  hold('#jump', function () { jump(); });
  hold('#crouch', function () { player.crouch = !player.crouch; if (player.crouch) player.prone = false; });
  hold('#prone', function () { player.prone = !player.prone; if (player.prone) player.crouch = false; });
  hold('#reload', function () { tryReload(); });
  hold('#nade', function () { throwGrenade(); });

  window.addEventListener('keydown', function (e) {
    var k = e.key.toLowerCase();
    keys[k] = true;
    if (['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].indexOf(k) >= 0) { usingKeys = true; e.preventDefault(); }
    if (k === ' ') { jump(); e.preventDefault(); }
    if (k === 'c') { player.crouch = !player.crouch; if (player.crouch) player.prone = false; }
    if (k === 'x') { player.prone = !player.prone; if (player.prone) player.crouch = false; }
    if (k === 'r') tryReload();
    if (k === 'g') throwGrenade();
    if (k === 'shift') player.aiming = true;
    if (k >= '1' && k <= '6') switchWeapon(parseInt(k, 10) - 1);
  });
  window.addEventListener('keyup', function (e) {
    var k = e.key.toLowerCase();
    keys[k] = false;
    if (k === 'shift') player.aiming = false;
  });
  canvasEl.addEventListener('mousedown', function (e) { if (e.button === 0) { input.firing = true; shoot(); } });
  window.addEventListener('mouseup', function () { input.firing = false; });

  // ---------------- الواجهة ----------------
  var hudState = '';
  function updateHud() {
    var w = currentWeapon();
    $('#hpnum').textContent = Math.round(player.hp);
    $('#hpfill').style.width = player.hp + '%';
    $('#hpfill').classList.toggle('low', player.hp < 40);
    $('#kills').textContent = player.kills;
    $('#nadenum').textContent = gun.nades;
    $('#ammo').textContent = w.melee ? '—' : (gun.ammo[gun.idx] + ' / ' + gun.reserve[gun.idx]);
    $('#wname').textContent = w.name + ' · ' + w.kind;
    var btns = document.querySelectorAll('.wbtn');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('act', i === gun.idx);
  }
  var toastT = 0;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.style.opacity = '1';
    toastT = 1.3;
  }
  function hitMarker() {
    var el = $('#hitmark');
    el.style.opacity = '1';
    setTimeout(function () { el.style.opacity = '0'; }, 90);
  }
  function flashVignette() {
    var el = $('#vignette');
    el.style.opacity = '1';
    setTimeout(function () { el.style.opacity = '0'; }, 130);
  }

  // ---------------- القنبلة ----------------
  function throwGrenade() {
    if (player.dead || gun.nades <= 0 || !player.actor) return;
    gun.nades--;
    var m = new T.Mesh(new T.SphereGeometry(0.13, 8, 8), new T.MeshLambertMaterial({ color: 0x3f4a35 }));
    m.castShadow = true;
    var dir = new T.Vector3();
    camera.getWorldDirection(dir);
    var p = player.pos.clone();
    p.y += 1.35;
    m.position.copy(p);
    scene.add(m);
    grenades.push({ mesh: m, pos: p, vel: new T.Vector3(dir.x * 14, dir.y * 14 + 3.2, dir.z * 14), t: 2.6 });
    toast('قنبلة!');
    updateHud();
  }
  function updateGrenades(dt) {
    for (var i = grenades.length - 1; i >= 0; i--) {
      var g = grenades[i];
      g.t -= dt;
      g.vel.y -= 18 * dt;
      g.pos.addScaledVector(g.vel, dt);
      if (g.pos.y < 0.15) { g.pos.y = 0.15; g.vel.y *= -0.42; g.vel.x *= 0.7; g.vel.z *= 0.7; }
      collideCircle(g.pos, 0.13);
      g.mesh.position.copy(g.pos);
      if (g.t <= 0) {
        explodeAt(g.pos.clone());
        scene.remove(g.mesh);
        grenades.splice(i, 1);
      }
    }
  }

  // ---------------- التحميل والبدء ----------------
  T.Cache.enabled = true;
  var loader = new T.GLTFLoader();
  function loadModel(file) {
    return new Promise(function (res, rej) {
      loader.load(HOST + file, res, function (p) {
        if (p && p.total) $('#barfill').style.width = Math.min(95, Math.round(p.loaded / p.total * 92)) + '%';
      }, rej);
    });
  }

  var running = false, selectedChar = 0;

  function buildStartUI() {
    var cards = $('#charCards');
    CHARS.forEach(function (c, i) {
      var d = document.createElement('div');
      d.className = 'card' + (i === 0 ? ' act' : '');
      d.innerHTML = '<b>' + c.name + '</b><small>' + c.note + '</small>';
      d.addEventListener('click', function () {
        selectedChar = i;
        var all = document.querySelectorAll('#charCards .card');
        for (var j = 0; j < all.length; j++) all[j].classList.remove('act');
        d.classList.add('act');
      });
      cards.appendChild(d);
    });
    var gl = $('#gunList');
    WEAPONS.forEach(function (w) {
      var d = document.createElement('div');
      d.className = 'gun';
      d.innerHTML = '<span>' + w.name + '</span><i>' + w.kind + '</i>';
      gl.appendChild(d);
    });
    var ws = $('#weapons');
    WEAPONS.forEach(function (w, i) {
      var b = document.createElement('div');
      b.className = 'wbtn' + (i === 0 ? ' act' : '');
      b.textContent = w.name;
      b.addEventListener('pointerdown', function (e) { e.stopPropagation(); e.preventDefault(); switchWeapon(i); });
      ws.appendChild(b);
    });
  }
  buildStartUI();

  function spawnPlayer(charIdx) {
    var ch = CHARS[charIdx];
    if (player.actor) { scene.remove(player.actor.root); player.actor = null; }
    return loadModel(ch.file).then(function (g) {
      player.actor = new Actor(g, { tint: ch.tint });
      player.actor.setGun(currentWeapon().kind);
      player.actor.root.position.copy(player.pos);
      player.actor.root.rotation.y = player.yaw;
      scene.add(player.actor.root);
    });
  }

  function startGame() {
    $('#start').classList.remove('on');
    $('#dead').classList.remove('on');
    $('#hud').classList.add('on');
    initAudio();
    running = false;
    resetGuns();
    player.hp = 100; player.dead = false; player.kills = 0;
    player.pos.set(0, 0, 24); player.vy = 0; player.onGround = true;
    player.crouch = false; player.prone = false; player.aiming = false;
    player.yaw = Math.PI; camYaw = Math.PI; camPitch = 0.14;
    camPos.set(0, 3.2, 29.5);
    for (var i = 0; i < bots.length; i++) scene.remove(bots[i].actor.root);
    bots = [];
    var jobs = [spawnPlayer(selectedChar), loadModel('2-hero.glb'), loadModel('2-hero.glb')];
    $('#barfill').style.width = '100%';
    Promise.all(jobs).then(function (res) {
      bots.push(new Bot(res[1], SPAWNS[1]));
      bots.push(new Bot(res[2], SPAWNS[2]));
      running = true;
      updateHud();
      toast('يلا بينا');
    }).catch(function (e) {
      toast('فيه مشكلة في التحميل');
      if (window.console) console.error(e);
    });
  }
  $('#startBtn').addEventListener('click', startGame);
  $('#restartBtn').addEventListener('click', startGame);

  // ---------------- الحلقة ----------------
  var last = performance.now();
  function frame(t) {
    requestAnimationFrame(frame);
    var dt = Math.min(0.05, Math.max(0, (t - last) / 1000));
    last = t;
    now += dt;

    if (usingKeys) {
      var kx = (keys.d || keys.arrowright ? 1 : 0) - (keys.a || keys.arrowleft ? 1 : 0);
      var ky = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0);
      input.move.x = kx;
      input.move.y = ky;
    }

    if (running) {
      updatePlayer(dt);
      for (var i = 0; i < bots.length; i++) bots[i].update(dt);
      updateGrenades(dt);
      if (input.firing && !player.dead && currentWeapon().auto) shoot();
      if (gun.reloading > 0) {
        gun.reloading -= dt;
        if (gun.reloading <= 0) { gun.reloading = 0; finishReload(); updateHud(); }
      }
      var st = STATE_AR[playerStateName()] || '';
      if (st !== hudState) { hudState = st; $('#statechip').textContent = st; }
      if (toastT > 0) { toastT -= dt; if (toastT <= 0) $('#toast').style.opacity = '0'; }
    }
    updateEffects(dt);
    updateCamera(dt);
    renderer.render(scene, camera);
  }

  window.addEventListener('resize', function () {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });

  camPos.set(0, 3.2, 29.5);
  camTarget.set(0, 1.5, 24);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  function boot() {
    Promise.all([loadModel('soldier.glb'), loadModel('2-hero.glb')]).then(function () {
      $('#barfill').style.width = '100%';
      $('#loading').classList.remove('on');
      $('#start').classList.add('on');
    }).catch(function (err) {
      $('#loadmsg').textContent = 'فشل تحميل الموديل';
      if (window.console) console.error(err);
    });
  }
  boot();
  requestAnimationFrame(frame);

  // أدوات تشخيص (للتجربة بس)
  window.__game = {
    start: startGame,
    info: function () {
      return {
        running: running, state: playerStateName(), hp: player.hp, kills: player.kills,
        bots: bots.length, weapon: currentWeapon().name,
        pos: [Math.round(player.pos.x), Math.round(player.pos.z)],
        hasActor: !!player.actor, clips: player.actor ? Object.keys(player.actor.actions) : []
      };
    },
    move: function (x, y) { input.move.x = x; input.move.y = y; },
    look: function (yaw, pitch) { camYaw = yaw; if (pitch != null) camPitch = pitch; },
    pose: function (n) {
      player.crouch = (n === 'crouch');
      player.prone = (n === 'prone');
      player.aiming = (n === 'weapon');
      if (n === 'jump') jump();
      return playerStateName();
    },
    fire: shoot,
    weapon: switchWeapon,
    debugBots: function () {
      return bots.map(function (b) {
        return { pos: [Math.round(b.pos.x), Math.round(b.pos.z)], hp: b.hp, dead: b.dead };
      });
    },
    aimAtBot: function (i) {
      var b = bots[i || 0];
      if (!b) return null;
      var d = new T.Vector3().subVectors(b.pos, player.pos);
      camYaw = Math.atan2(d.x, d.z);
      camPitch = 0.02;
      return [Math.round(d.x), Math.round(d.z)];
    },
    hitTest: function () {
      var b = bots[0];
      if (!b) return 'no bot';
      var from = camera.position.clone();
      var dir = new T.Vector3().subVectors(b.pos.clone().setY(1.0), from).normalize();
      raycaster.set(from, dir);
      raycaster.far = 200;
      var h = raycaster.intersectObjects(botMeshes(), true);
      return { dist: Math.round(from.distanceTo(b.pos)), hits: h.length,
        first: h[0] ? (h[0].object.type + ':' + (findBotByObject(h[0].object) ? 'bot' : 'na')) : null };
    }
  };
})();
