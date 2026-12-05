/* The Museum — cinematic renderer.
 * Reuses the game's live THREE scene, adds a cast of playable characters,
 * and exposes window.renderCinematicFrame(t) which renders one frame at
 * time t (seconds) and returns a PNG data URL.
 */
(function () {
  'use strict';

  var params = new URLSearchParams(location.search);
  var TEST_CAST = params.get('test') === '1';
  var CINE_W = parseInt(params.get('w') || '1280', 10);
  var CINE_H = parseInt(params.get('h') || '720', 10);
  var FPS = 24;
  var SHOT_DURATION = 6;
  var FLOOR_H = 7.5;
  var SR = { x: 300, y: 50, z: 300 };

  var CHARACTERS = [
    { id: 'heknah',  name: 'Heknah',      file: 'Heknah.glb',          height: 1.75 },
    { id: 'reem8',   name: 'REem8',       file: 'REem8.glb',           height: 1.75 },
    { id: 'sand',    name: 'Sand',        file: 'Sand.glb',            height: 1.75 },
    { id: 'animal',  name: 'The Animal',  file: 'The Animal.glb',      height: 1.75 },
    { id: 'arse',    name: 'The Arse',    file: 'The Arse.glb',        height: 1.75 },
    { id: 'being',   name: 'The Being',   file: 'The Being.glb',       height: 4.15 },
    { id: 'clown',   name: 'The Clown',   file: 'The Clown.glb',       height: 1.75 },
    { id: 'cook',    name: 'The Cook',    file: 'The Cook.glb',        height: 1.75 },
    { id: 'earth',   name: 'The Earth',   file: 'The Earth.glb',       height: 1.75 },
    { id: 'student', name: 'The Student', file: 'The Student.glb',     height: 1.75 },
  ];

  var NPCS = [
    { id: 'smitty',     name: 'Smitty',     file: 'assets/smitty.glb',     height: 1.05, rotY: 0 },
    { id: 'robotdog',   name: 'RobotDog',   file: 'assets/RobotDog.glb',   height: 0.85, rotY: -Math.PI / 2 },
    { id: 'finalfight', name: 'FinalFight', file: 'assets/finalfight.glb', height: 4.64, rotY: 0 },
  ];

  var SHOTS = [
    {
      id: 'floor0-entrance',
      floor: 0,
      safeRoom: false,
      duration: SHOT_DURATION,
      cam:  { from: [-10, 26.5], to: [-9, 23], hFrom: 1.75, hTo: 1.65 },
      look: { from: [-10.5, 18], to: [-11, 16], hFrom: 1.15, hTo: 1.10 },
      placements: [
        { id: 'heknah',  pos: [-13, 22], rot: 0.5,  anim: 'walk', move: { type: 'circle', cx: -11.5, cz: 21.5, r: 1.4, speed: 0.45, phase: 0.0 } },
        { id: 'sand',    pos: [-8, 23],  rot: -0.4, anim: 'walk', move: { type: 'circle', cx: -9,    cz: 21,   r: 1.2, speed: 0.40, phase: 2.0 } },
        { id: 'clown',   pos: [-7, 19],  rot: 2.6,  anim: 'idle', faceCamera: true },
        { id: 'student', pos: [-12, 18], rot: 1.0,  anim: 'idle', faceCamera: true },
      ],
    },
    {
      id: 'floor1-east-dance',
      floor: 1,
      safeRoom: false,
      duration: SHOT_DURATION,
      cam:  { from: [16, 17], to: [18, 15], hFrom: 1.70, hTo: 1.65 },
      look: { from: [21, 10], to: [22, 11], hFrom: 1.20, hTo: 1.20 },
      placements: [
        { id: 'animal', pos: [20, 9],  rot: 2.2, anim: 'dance', phase: 0.0, faceCamera: true },
        { id: 'arse',   pos: [21, 14], rot: 2.6, anim: 'dance', phase: 0.7, faceCamera: true },
        { id: 'cook',   pos: [18, 11], rot: 1.8, anim: 'dance', phase: 1.4, faceCamera: true },
        { id: 'earth',  pos: [22, 7],  rot: 2.9, anim: 'dance', phase: 2.1, faceCamera: true },
      ],
    },
    {
      id: 'floor2-north-idle',
      floor: 2,
      safeRoom: false,
      duration: SHOT_DURATION,
      cam:  { from: [12, -27], to: [12, -30], hFrom: 1.70, hTo: 1.65 },
      look: { from: [12, -35], to: [12, -36], hFrom: 1.10, hTo: 1.10 },
      placements: [
        { id: 'reem8',  pos: [10, -33], rot: 0.2, anim: 'idle', phase: 0.0, faceCamera: true },
        { id: 'being',  pos: [13, -37], rot: -0.3, anim: 'idle', phase: 1.0, faceCamera: true },
        { id: 'heknah', pos: [12, -38], rot: 0.0, anim: 'idle', phase: 2.0, faceCamera: true },
        { id: 'clown',  pos: [14, -32], rot: -0.6, anim: 'idle', phase: 3.0, faceCamera: true },
      ],
    },
    {
      id: 'floor3-west-explore',
      floor: 3,
      safeRoom: false,
      duration: SHOT_DURATION,
      cam:  { from: [-26, 17], to: [-27, 15], hFrom: 1.70, hTo: 1.65 },
      look: { from: [-27, 11], to: [-28, 10], hFrom: 1.10, hTo: 1.10 },
      placements: [
        { id: 'sand',    pos: [-28, 12], rot: 0, anim: 'walk', move: { type: 'line', dx: 0, dz: 1, span: 3, speed: 0.50, phase: 0.0 } },
        { id: 'student', pos: [-26.5, 12], rot: 0, anim: 'walk', move: { type: 'line', dx: 1, dz: 0, span: 2, speed: 0.45, phase: 0.0 } },
        { id: 'cook',    pos: [-30, 9],  rot: 0.8, anim: 'idle', faceCamera: true },
        { id: 'earth',   pos: [-27, 9],  rot: 2.4, anim: 'idle', faceCamera: true },
        { id: 'smitty',  pos: [-24, 11], rot: 1.2, anim: 'idle', faceCamera: true },
      ],
    },
    {
      id: 'sanctuary-all',
      safeRoom: true,
      duration: SHOT_DURATION,
      cam:  { from: [-26, 16], to: [-23, 13], hFrom: 3.20, hTo: 2.90 },
      look: { from: [-14, 7],  to: [-13, 6],  hFrom: 1.70, hTo: 1.60 },
      placements: [
        { id: 'being',   pos: [-10, 2],  faceCamera: true, anim: 'idle' },
        { id: 'heknah',  pos: [-15, 4],  faceCamera: true, anim: 'dance', phase: 0.3 },
        { id: 'reem8',   pos: [-18, 6],  faceCamera: true, anim: 'idle', phase: 1.0 },
        { id: 'sand',    pos: [-20, 8],  faceCamera: true, anim: 'idle', phase: 2.0 },
        { id: 'animal',  pos: [-17, 10], faceCamera: true, anim: 'idle', phase: 0.5 },
        { id: 'arse',    pos: [-13, 9],  faceCamera: true, anim: 'dance', phase: 1.2 },
        { id: 'clown',   pos: [-11, 6],  faceCamera: true, anim: 'dance', phase: 2.1 },
        { id: 'cook',    pos: [-14, 2],  faceCamera: true, anim: 'idle', phase: 1.5 },
        { id: 'earth',   pos: [-19, 2],  faceCamera: true, anim: 'idle', phase: 0.8 },
        { id: 'student', pos: [-16, 0],  faceCamera: true, anim: 'idle', phase: 2.5 },
      ],
    },
  ];

  var game = null;
  var renderer = null;
  var camera = null;
  var scene = null;
  var CAST = {};
  var pending = 0;
  var settled = 0;
  var fogSaved = false;
  var savedFog = null;
  var savedBg = null;
  var ready = false;
  var fillLight = null;
  var rimLight = null;

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }

  function waitForGame(cb) {
    if (window.game && window.game.scene && window.game.floorGroups && window.game.floorGroups.length >= 4) {
      cb(window.game);
      return;
    }
    setTimeout(function () { waitForGame(cb); }, 100);
  }

  function buildEntry(gltf, height, rotY) {
    var model = gltf.scene;
    var box = new THREE.Box3().setFromObject(model);
    var size = new THREE.Vector3();
    box.getSize(size);
    var scale = height / Math.max(0.001, size.y);
    var group = new THREE.Group();
    model.scale.setScalar(scale);
    model.position.y = -box.min.y * scale;
    model.rotation.y = rotY || 0;
    group.add(model);
    group.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = false;
        o.receiveShadow = false;
        o.frustumCulled = false;
      }
    });

    var mixer = new THREE.AnimationMixer(model);
    var actions = {};
    var clips = gltf.animations || [];
    for (var i = 0; i < clips.length; i++) {
      var clip = clips[i];
      var action = mixer.clipAction(clip);
      actions[clip.name] = action;
      var n = clip.name.toLowerCase();
      if (n.indexOf('dance') !== -1) actions.dance = action;
      else if (n.indexOf('idle') !== -1 || n.indexOf('slither') !== -1) actions.idle = action;
      else if (n.indexOf('walk') !== -1) actions.walk = action;
      else if (n.indexOf('run') !== -1) actions.run = action;
      else if (n.indexOf('jump') !== -1) actions.jump = action;
    }
    if (!actions.idle && clips.length > 0) actions.idle = mixer.clipAction(clips[0]);

    group.visible = false;
    scene.add(group);
    return { group: group, model: model, mixer: mixer, actions: actions, clips: clips, height: height };
  }

  function loadOne(url, height, rotY, id) {
    pending++;
    var loader = new THREE.GLTFLoader();
    loader.load(url, function (gltf) {
      try {
        CAST[id] = buildEntry(gltf, height, rotY);
      } catch (e) {
        console.error('build entry failed', id, e);
      }
      settled++;
      if (settled === pending) finishLoading();
    }, undefined, function (err) {
      console.error('load failed', id, url, err);
      settled++;
      if (settled === pending) finishLoading();
    });
  }

  function finishLoading() {
    if (ready) return;
    ready = true;
    window.__cinematicReady = true;
    console.error('[cinematic] ready with', Object.keys(CAST).length, 'cast members');
  }

  function playAnim(entry, name, time, timeScale) {
    if (!entry || !entry.mixer) return;
    var action = entry.actions[name] || entry.actions.idle || entry.actions.walk;
    if (!action) return;
    if (entry._current !== action) {
      if (entry._current) entry._current.stop();
      action.reset().setEffectiveTimeScale(timeScale || 1).setEffectiveWeight(1).play();
      entry._current = action;
    } else if (timeScale) {
      action.setEffectiveTimeScale(timeScale);
    }
    entry.mixer.setTime(Math.max(0, time));
  }

  function setGroupVisible(id, vis) {
    var e = CAST[id];
    if (e && e.group) e.group.visible = vis;
  }

  function hideAllCast() {
    for (var id in CAST) {
      if (CAST[id] && CAST[id].group) CAST[id].group.visible = false;
    }
  }

  function getCamPos(shot, u) {
    var s = smooth(u);
    if (shot.safeRoom) {
      var lx = lerp(shot.cam.from[0], shot.cam.to[0], s);
      var lz = lerp(shot.cam.from[1], shot.cam.to[1], s);
      var wx = SR.x + lx;
      var wz = SR.z + lz;
      var gy = game.getSafeRoomGroundY(wx, wz);
      return { x: wx, y: gy + lerp(shot.cam.hFrom, shot.cam.hTo, s), z: wz };
    }
    var y0 = shot.floor * FLOOR_H;
    return {
      x: lerp(shot.cam.from[0], shot.cam.to[0], s),
      y: y0 + lerp(shot.cam.hFrom, shot.cam.hTo, s),
      z: lerp(shot.cam.from[1], shot.cam.to[1], s),
    };
  }

  function getLookPos(shot, u) {
    var s = smooth(u);
    if (shot.safeRoom) {
      var lx = lerp(shot.look.from[0], shot.look.to[0], s);
      var lz = lerp(shot.look.from[1], shot.look.to[1], s);
      var wx = SR.x + lx;
      var wz = SR.z + lz;
      var gy = game.getSafeRoomGroundY(wx, wz);
      return { x: wx, y: gy + lerp(shot.look.hFrom, shot.look.hTo, s), z: wz };
    }
    var y0 = shot.floor * FLOOR_H;
    return {
      x: lerp(shot.look.from[0], shot.look.to[0], s),
      y: y0 + lerp(shot.look.hFrom, shot.look.hTo, s),
      z: lerp(shot.look.from[1], shot.look.to[1], s),
    };
  }

  function enterSafeRoom() {
    if (fogSaved) return;
    fogSaved = true;
    savedFog = game.scene.fog;
    savedBg = game.scene.background;
    game.scene.fog = null;
    game.scene.background = new THREE.Color(0x38bdf8);
  }

  function exitSafeRoom() {
    if (!fogSaved) return;
    fogSaved = false;
    game.scene.fog = savedFog;
    game.scene.background = savedBg;
    savedFog = null;
    savedBg = null;
  }

  function cullDecor(floor, camPos, time) {
    if (game.paintings) {
      for (var i = 0; i < game.paintings.length; i++) {
        var p = game.paintings[i];
        if (!p.mesh) continue;
        var d2 = (p.x - camPos.x) * (p.x - camPos.x) + (p.z - camPos.z) * (p.z - camPos.z);
        p.mesh.visible = (p.floor === floor) && (d2 < 2304);
      }
    }
    if (game.relics) {
      for (var j = 0; j < game.relics.length; j++) {
        var r = game.relics[j];
        if (!r.mesh) continue;
        var rd2 = (r.x - camPos.x) * (r.x - camPos.x) + (r.z - camPos.z) * (r.z - camPos.z);
        var vis = (!r.collected && r.floor === floor && rd2 < 484);
        r.mesh.visible = vis;
        if (vis && r.mesh.rotation) {
          r.mesh.rotation.y = time * 0.8;
          r.mesh.position.y = r.y + Math.sin(time * 2.2) * 0.035;
        }
      }
    }
  }

  function updateMuseum(shot, local, dt, camPos) {
    var floor = shot.floor;
    var y0 = floor * FLOOR_H;
    game.isSafeRoomActive = false;
    game.playerFloor = floor;
    game.playerStairState = { active: null };
    game.playerPos.set(camPos.x, y0 + 1.7, camPos.z);
    game.updateFloorGroupVisibility();

    if (game.scene.fog) game.scene.fog.density = (floor === 3) ? 0.036 : 0.032;
    if (game.topFloorFogGroup) game.topFloorFogGroup.visible = (floor === 3);
    if (game.topFloorStairFogGroup) game.topFloorStairFogGroup.visible = (floor >= 2);
    if (game.topFloorFogUniforms) game.topFloorFogUniforms.uTime.value = local;

    if (game.floorThreeBubbleGroup) game.floorThreeBubbleGroup.visible = (floor === 2);
    if (!window.__CINE_FREEZE_FX) {
      if (game.updateFloorThreeBubbles) game.updateFloorThreeBubbles(dt);
      if (game.updateBurningMountain) game.updateBurningMountain(dt);
      if (game.updateEtherealPortal) game.updateEtherealPortal(dt);
      if (game.updateAquariumFish) game.updateAquariumFish(dt);
      if (game.updatePettingZoo) game.updatePettingZoo(dt);
    }

    if (game.robotDog && game.robotDog.group) game.robotDog.group.visible = false;
    if (game.clerk && game.clerk.group) game.clerk.group.visible = false;
    if (game.smittyMesh) game.smittyMesh.visible = false;

    if (game.statues) {
      for (var i = 0; i < game.statues.length; i++) {
        var s = game.statues[i];
        if (s.group) s.group.visible = (s.floor === floor);
        if (s.statueRoot) {
          s.statueRoot.scale.set(1, 1, 1);
          s.statueRoot.position.y = s.baseY || 0;
          s.statueRoot.rotation.set(0, 0, 0);
        }
      }
    }

    if (game.dungeonMarqueeBulbs && floor === 3) {
      for (var b = 0; b < game.dungeonMarqueeBulbs.length; b++) {
        var bulb = game.dungeonMarqueeBulbs[b];
        var phase = (bulb.idx + Math.floor(local * 5.0)) % 3;
        var bright = (phase === 0) ? 2.4 : 0.85;
        if (bulb.mesh && bulb.mesh.material && bulb.mesh.material.emissiveIntensity !== undefined) {
          bulb.mesh.material.emissiveIntensity = bright;
        }
      }
    }

    cullDecor(floor, camPos, local);
  }

  function updateSafeRoom(shot, local, dt, camPos) {
    var sr = game.safeRoomSanctuary;
    game.isSafeRoomActive = true;
    game.playerPos.set(camPos.x, camPos.y, camPos.z);
    game.updateFloorGroupVisibility();
    if (sr && sr.group) sr.group.visible = true;
    if (game.robotDog && game.robotDog.group) game.robotDog.group.visible = false;
    if (game.clerk && game.clerk.group) game.clerk.group.visible = false;
    if (game.smittyMesh) game.smittyMesh.visible = false;
    if (game.updateSafeRoomSanctuary && !window.__CINE_FREEZE_FX) game.updateSafeRoomSanctuary(dt);
  }

  function updateCast(shot, local, camPos) {
    hideAllCast();
    if (window.__CINE_HIDE_CAST) return;
    var floorY = shot.floor ? shot.floor * FLOOR_H : 0;
    for (var i = 0; i < shot.placements.length; i++) {
      var p = shot.placements[i];
      var e = CAST[p.id];
      if (!e) continue;
      e.group.visible = true;

      var x, z, y, rot = p.rot || 0;

      if (shot.safeRoom) {
        x = SR.x + p.pos[0];
        z = SR.z + p.pos[1];
        y = game.getSafeRoomGroundY(x, z);
      } else {
        x = p.pos[0];
        z = p.pos[1];
        y = floorY;
      }

      if (p.move && p.move.type === 'circle') {
        var a = (p.move.phase || 0) + local * p.move.speed;
        var ox = shot.safeRoom ? SR.x : 0;
        var oz = shot.safeRoom ? SR.z : 0;
        x = ox + p.move.cx + Math.cos(a) * p.move.r;
        z = oz + p.move.cz + Math.sin(a) * p.move.r;
        if (shot.safeRoom) y = game.getSafeRoomGroundY(x, z);
        rot = -a + (p.rot || 0);
      } else if (p.move && p.move.type === 'line') {
        var span = p.move.span || 2;
        var ph = ((local * p.move.speed + (p.move.phase || 0)) % 2 + 2) % 2;
        var k = ph < 1 ? ph : 2 - ph;
        var dx = p.move.dx || 1;
        var dz = p.move.dz || 0;
        x += (k - 0.5) * span * dx;
        z += (k - 0.5) * span * dz;
        rot = Math.atan2(dx, dz) + (ph < 1 ? 0 : Math.PI) + (p.rot || 0);
      }

      if (p.faceCamera) {
        rot = Math.atan2(camPos.x - x, camPos.z - z);
      }

      e.group.position.set(x, y, z);
      e.group.rotation.set(0, rot, 0);
      e.group.scale.set(1, 1, 1);

      var anim = p.anim || 'idle';
      if (anim === 'dance' && !e.actions.dance) anim = 'dance-fallback';
      if (anim === 'walk' && !e.actions.walk) anim = 'idle';
      if (anim === 'run' && !e.actions.run) anim = e.actions.walk ? 'walk' : 'idle';

      var at = local + (p.phase || 0);
      var isDance = (anim === 'dance' || anim === 'dance-fallback');
      playAnim(e, isDance ? 'idle' : anim, at, isDance ? 1.6 : 1.0);

      if (isDance) {
        var d = at * 6.2;
        e.group.position.y = y + Math.abs(Math.sin(d)) * 0.16;
        e.group.position.x = x + Math.sin(d * 0.5) * 0.10;
        e.group.rotation.z = Math.sin(d * 0.5) * 0.10;
        e.group.rotation.y = rot + Math.sin(d * 0.25) * 0.22;
        var pulse = 1.0 + Math.sin(d) * 0.025;
        e.group.scale.set(pulse, 2.0 - pulse, pulse);
      } else if (anim === 'idle') {
        e.group.position.y = y + Math.sin(at * 1.6) * 0.012;
        e.group.rotation.z = Math.sin(at * 1.1) * 0.012;
      } else if (anim === 'walk') {
        e.group.position.y = y + Math.abs(Math.sin(at * 6.0)) * 0.02;
      }
    }
  }

  function renderCinematicFrame(t) {
    if (!ready) throw new Error('cinematic not ready');
    t = Math.max(0, Number(t) || 0);

    var idx = Math.floor(t / SHOT_DURATION);
    if (idx >= SHOTS.length) idx = SHOTS.length - 1;
    if (idx < 0) idx = 0;
    var shot = SHOTS[idx];
    var local = t - idx * SHOT_DURATION;
    var u = clamp(local / (shot.duration || SHOT_DURATION), 0, 1);

    var camU = window.__CINE_FREEZE_CAM ? 0 : u;
    var camPos = getCamPos(shot, camU);
    var lookPos = getLookPos(shot, camU);

    renderer.toneMappingExposure = shot.safeRoom ? 0.50 : (shot.floor === 0 ? 0.72 : 0.95);
    if (fillLight) fillLight.intensity = shot.safeRoom ? 0.40 : (shot.floor === 0 ? 0.40 : 0.60);
    if (rimLight) rimLight.intensity = shot.safeRoom ? 0.35 : 0.30;

    if (shot.safeRoom) {
      enterSafeRoom();
      updateSafeRoom(shot, local, 1 / FPS, camPos);
    } else {
      exitSafeRoom();
      updateMuseum(shot, local, 1 / FPS, camPos);
    }

    updateCast(shot, local, camPos);

    camera.position.set(camPos.x, camPos.y, camPos.z);
    camera.far = shot.safeRoom ? 260 : 150;
    camera.lookAt(lookPos.x, lookPos.y, lookPos.z);
    camera.rotation.z += Math.sin(local * 0.35) * 0.008;
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);
    return renderer.domElement.toDataURL('image/png');
  }

  function init() {
    game = window.game;
    scene = game.scene;

    // Freeze the game's own animation loop.
    window.requestAnimationFrame = function () { return 0; };
    game.gameStarted = false;
    game.isPaused = true;
    game.statuesEnabled = true;

    var canvas = document.getElementById('cine-canvas');
    canvas.width = CINE_W;
    canvas.height = CINE_H;
    canvas.style.width = CINE_W + 'px';
    canvas.style.height = CINE_H + 'px';
    renderer = new THREE.WebGLRenderer({
      canvas: canvas,
      antialias: true,
      preserveDrawingBuffer: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(1);
    renderer.setSize(CINE_W, CINE_H, false);
    renderer.shadowMap.enabled = false;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.95;
    if ('outputEncoding' in renderer) renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setClearColor(0x05070c, 1);

    camera = new THREE.PerspectiveCamera(48, CINE_W / CINE_H, 0.05, 300);
    scene.add(camera);

    fillLight = new THREE.PointLight(0xbfd4ff, 0.60, 30, 1.5);
    fillLight.position.set(0, 1.0, 0.4);
    camera.add(fillLight);
    rimLight = new THREE.PointLight(0xffd9a0, 0.30, 26, 1.6);
    rimLight.position.set(0, 2.2, -1.2);
    camera.add(rimLight);

    for (var i = 0; i < CHARACTERS.length; i++) {
      if (TEST_CAST && i >= 2) break;
      var c = CHARACTERS[i];
      loadOne('assets/playermodels/' + c.file, c.height, 0, c.id);
    }
    if (!TEST_CAST) {
      for (var j = 0; j < NPCS.length; j++) {
        var n = NPCS[j];
        loadOne(n.file, n.height, n.rotY, n.id);
      }
    }

    function castScreenInfo() {
      var out = [];
      var v = new THREE.Vector3();
      var center = new THREE.Vector3();
      for (var id in CAST) {
        var e = CAST[id];
        if (!e || !e.group || !e.group.visible) continue;
        var box = new THREE.Box3().setFromObject(e.group);
        if (!isFinite(box.min.x) || !isFinite(box.max.x)) continue;
        box.getCenter(center);
        var dist = center.distanceTo(camera.position);
        var minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9, front = false;
        var xs = [box.min.x, box.max.x], ys = [box.min.y, box.max.y], zs = [box.min.z, box.max.z];
        for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) for (var k = 0; k < 2; k++) {
          v.set(xs[i], ys[j], zs[k]);
          v.project(camera);
          if (v.z > -1 && v.z < 1) front = true;
          var sx = (v.x * 0.5 + 0.5) * CINE_W;
          var sy = (-v.y * 0.5 + 0.5) * CINE_H;
          if (sx < minX) minX = sx;
          if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy;
          if (sy > maxY) maxY = sy;
        }
        out.push({
          id: id,
          minX: Math.round(minX), minY: Math.round(minY),
          maxX: Math.round(maxX), maxY: Math.round(maxY),
          front: front, dist: Math.round(dist),
          h: Math.round(box.max.y - box.min.y),
        });
      }
      return { cam: camera.position.toArray().map(function (n) { return Math.round(n * 100) / 100; }), cast: out };
    }

    window.__cinematic = {
      renderCinematicFrame: renderCinematicFrame,
      castScreenInfo: castScreenInfo,
      castInfo: function () {
        var out = {};
        for (var id in CAST) {
          var e = CAST[id];
          if (!e) { out[id] = null; continue; }
          out[id] = {
            clips: e.clips.length,
            actions: Object.keys(e.actions),
            anims: e.clips.map(function (c) { return c.name; }),
          };
        }
        return out;
      },
      game: game,
      cast: CAST,
      shots: SHOTS,
    };
    window.renderCinematicFrame = renderCinematicFrame;
  }

  waitForGame(function () {
    try {
      init();
    } catch (e) {
      console.error('[cinematic] init failed', e);
    }
  });
})();