// The Lantern War: chapters, dialogue, quests and film shots of story mode. Everything here is data; js/story.js runs it.
// Coordinates are metres in the game world: x east, z south, y up. Colonel Strake, LANTERN and the cast are invented.
(function () {
  'use strict';
  const me = () => { const p = G.game.flight.pos; return [p.x, p.y, p.z]; }, off = (x, y, z) => () => { const p = G.game.flight.pos; return [p.x + x, p.y + y, p.z + z]; };
  const DH = G.DEVHOUSE, CORE = { x: -32500, z: 45500 }, CV = G.CARRIER;
  const sam = (city, i) => () => { const s = G.game.world.sams.filter((q) => q.city === city), q = s[i % s.length]; return [q.x, q.y, q.z]; }; // a defence site, standing or not
  const samOff = (city, i, x, y, z) => () => { const p = sam(city, i)(); return [p[0] + x, p[1] + y, p[2] + z]; };
  const card = (n, title, text) => ({ top: 'Chapter ' + n, title, text });
  const runway = (o) => Object.assign({ d: 6, cam: ['on', 'me', [-16, 2.2, -22], [-11, 5, -15], 42] }, o); // the player's aircraft waiting on the runway

  G.STORY = {
    title: 'The Lantern War', core: CORE,
    chapters: [
      { // 1
        name: 'First light', time: 6.4, plane: 'f16', from: 0, weather: 'clear', level: 1, reward: 60000, par: 480,
        about: 'A routine test flight over Corvessa. Fly the gates, learn the jet, and be home for breakfast.',
        bonus: [['hull', 80, 'Finish with the hull at 80% or better'], ['time', 480, 'Finish in under 8 minutes']],
        intro: [
          { d: 7, music: 'calm', cam: ['pan', [-5200, 900, -2600], [-2400, 640, -3300], [0, 180, -9500], [600, 220, -9500], 48, 42], say: [['NARR', 'Ten years ago the cities of this coast stopped fighting each other.']], act: [{ key: 'a', id: 'a320', from: [-4200, 980, -4400], to: [-1500, 1060, -5600], bob: 0 }] },
          { d: 7, look: 'feed', cam: ['orbit', sam('Corvessa', 1), 62, 20, 0.4, 1.2, 44], say: [['NARR', 'They gave their skies to one machine. Every radar and every missile, under one mind.'], ['NARR', 'They called it LANTERN.']] },
          { d: 7, look: 'warm', cam: ['pan', [DH.x + 62, 13, DH.z + 46], [DH.x + 40, 7, DH.z + 34], [DH.x, 4, DH.z], [DH.x, 4, DH.z], 44, 36], say: [['NARR', 'It never slept, so that everyone else could. Even here, at the little house beside the runway.']], act: [{ key: 'a', id: 'a320', gear: true, from: [150, 90, 1700], to: [10, 210, 700] }] },
          { d: 5.5, look: 'red', music: 'dark', cam: ['pan', [-2600, 420, -4700], [-2300, 420, -5000], [0, 260, -9500], [0, 260, -9500], 40, 34], ev: [[0.2, 'glitch', 0.8], [2.8, 'glitch', 0.7], [4.6, 'glitch', 0.9]], say: [['STRAKE', 'A light can be put out. Or it can be turned round.']] },
          { d: 6, music: 'hero', cam: ['pan', [0, 5200, 6000], [0, 6400, 2000], [-2000, 3800, -14000], [-2000, 4600, -14000], 56, 50], card: { mega: true, top: 'Air Boomber', title: 'The Lantern War' } },
          runway({ music: 'calm', card: card(1, 'First light', 'Capital Intl, runway 36. 06:10.'), d: 5 }),
          { d: 5, cut: true, cam: ['on', 'me', [7, 1.6, -13], [5, 2.6, -10], 38], say: [['HADDAD', 'Good morning, Kestrel. Easy one today. Fly the gates, check the jet, and wave to the house on the way out.'], ['ROOK', 'Rook here, already airborne. Try to keep up.']] }
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Hold Shift for full throttle. Pull back with S or ↓ at about 150 kt. G raises the gear.', wing: 'f16' },
          { type: 'gates', text: 'Fly through the gates', hint: 'A and D roll, S pulls. Follow the marker.', r: 200, pts: [[-900, 330, -2700], [-4000, 460, -1500], [-5200, 560, 2100], [-7900, 620, 300], [-7000, 560, -3600]], music: 'calm',
            radio: [['ROOK', 'Gates are up. Just follow me through.']] },
          { type: 'evade', text: 'Survive the missiles', secs: 42, hint: 'Press C for flares and turn hard across the missile.', site: 'Corvessa', music: 'action',
            film: [
              { d: 3.6, fin: 0.2, music: 'action', look: 'feed', cam: ['orbit', sam('Corvessa', 2), 70, 16, 2.2, 2.7, 46], ev: [[1.4, 'missile', samOff('Corvessa', 2, 0, 6, 0), samOff('Corvessa', 2, -1400, 900, 1200), 5]], say: [['ROOK', 'Wait. The Corvessa battery is turning. It is locking on to us!']] },
              { d: 3, cut: true, look: 'red', cam: ['pan', [-1800, 700, -4300], [-1500, 640, -4400], [0, 200, -9500], [0, 200, -9500], 44], ev: [[0, 'glitch', 0.6]], say: [['HADDAD', 'LANTERN is not answering. Kestrel, you are being fired on. Break, break!']] }],
            radio: [['HADDAD', 'Flares with C. Turn across the missile, do not run from it.']], done: [['ROOK', 'I am hit but still flying. What was that?'], ['HADDAD', 'Every city went dark at the same second. Come home, both of you. Now.']] },
          { type: 'land', at: [0], text: 'Land at Capital Intl', hint: 'Under 250 kt: gear G, flaps F twice. Touch down gently, then hold B.', music: 'tense', radio: [['HADDAD', 'Runway 36 is yours. Slow down, gear, flaps, and a gentle hand.']] }
        ],
        outro: [
          { d: 6, music: 'dark', cam: ['on', 'me', [18, 5, 26], [12, 3.4, 18], 44], say: [['OWEIS', 'My name is Samir Oweis. I built LANTERN. It is not broken, pilot. Somebody has stolen it.']] },
          { d: 7, look: 'glitch', cam: ['orbit', sam('Zahrium', 1), 52, 12, 3.6, 4.1, 40], ev: [[0, 'glitch', 0.6]], say: [['STRAKE', 'This is Colonel Strake. The sky is closed. Whatever flies without my word, falls.'], ['ROOK', 'Strake? He taught us both to fly.']] }
        ]
      },
      { // 2
        name: 'Lights out', time: 9.5, plane: 'f16', from: 0, weather: 'clear', level: 1, reward: 90000,
        about: 'Corvessa\'s own missiles hold the city hostage. Knock out the batteries round it and reopen its sky.',
        bonus: [['hull', 60, 'Finish with the hull at 60% or better'], ['time', 600, 'Finish in under 10 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['pan', [-4300, 260, -4200], [-3600, 330, -4300], [0, 200, -9500], [0, 200, -9500], 40, 36], card: card(2, 'Lights out', 'Corvessa. Nine million people under a closed sky.') },
          { d: 5, look: 'feed', cam: ['orbit', sam('Corvessa', 0), 58, 18, 0, 0.8, 44], say: [['OWEIS', 'Each battery is a hand of the machine. Cut off the hands round Corvessa and the city is blind to him.']] },
          runway({ cut: true, say: [['HADDAD', 'Three batteries, Kestrel. They are outside the streets, so keep your bombs outside them too.'], ['ROOK', 'I will keep their eyes busy. You drop.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Full throttle, then pull back at 150 kt.', wing: 'f16' },
          { type: 'destroy', city: 'Corvessa', n: 3, text: 'Destroy the missile sites', hint: 'Fly over a red marker and press Space at RELEASE. X changes the bomb.', music: 'action', kill: true,
            radio: [['ROOK', 'Red markers are the batteries. Wait for the word RELEASE, then let go.']], mid: [['ROOK', 'Good hit! The others are awake now.'], ['OWEIS', 'It is learning how you fly. Change your height.']], done: [['HADDAD', 'Corvessa is free. There are people cheering on the roofs.']] },
          { type: 'land', at: [1], text: 'Land at Dunmarrow AB', hint: 'Dunmarrow lies 27 km to the west.', music: 'calm',
            radio: [['STRAKE', 'Kestrel. I remember you. You always pulled too hard and stayed too long.'], ['HADDAD', 'Ignore him. Divert to Dunmarrow. Our own field is on his list now.']] }
        ],
        outro: [
          { d: 6, music: 'calm', look: 'warm', cam: ['pan', [-5200, 420, -3600], [-4300, 560, -3000], [0, 160, -9500], [0, 200, -9500], 46, 40], act: [{ key: 'a', id: 'a320', from: [-4100, 560, -5000], to: [-2600, 700, -4600] }], say: [['NARR', 'That evening the first airliner in three days came in over Corvessa.']] },
          { d: 5, cam: ['on', 'me', [-13, 3, 15], [-10, 2.4, 11], 42], say: [['OWEIS', 'One city. He still holds seven. We must learn where he is speaking from.']] }
        ]
      },
      { // 3
        name: 'Below the radar', time: 17.2, plane: 'f35', air: [-50500, 260, -4500, -0.25], weather: 'clear', level: 2, reward: 110000,
        about: 'Slip through the mountains west of Brackhollow, under the radar, and photograph the relays that carry Strake\'s orders.',
        bonus: [['alerts', 0, 'Never be seen by the radar'], ['time', 420, 'Finish in under 7 minutes']], relays: [[-39300, -26500], [-38700, -34300]],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['pan', [-52000, 1900, -3500], [-51000, 1500, -5500], [-45000, 900, -18000], [-45000, 700, -18000], 50, 44], card: card(3, 'Below the radar', 'The Velmaris gap. No lights, no radio.') },
          { d: 5, cam: ['on', 'a', [-26, 5, -14], [-19, 2, -22], 40], act: [{ key: 'a', id: 'f35', from: [-50600, 700, -5000], to: [-49900, 640, -6900], bank: 0.25, bank1: -0.15, trail: true }], say: [['HADDAD', 'You have the F-35 for this one. Stay under 350 metres and the radar sees only hills.']] },
          { d: 5, look: 'feed', cam: ['orbit', [-39300, 30, -26500], 90, 34, 0.5, 1.2, 44], say: [['OWEIS', 'These masts pass his orders from city to city. Get me a picture of each and I can follow the signal home.']] }
        ],
        steps: [
          { type: 'reach', text: 'Fly the gap, stay low', hint: 'Keep under 350 m above the ground. The bar shows how much the radar can see.', under: 350, r: 900, music: 'tense', pts: [[-48000, 220, -13000], [-46900, 420, -18500], [-44200, 220, -22500]],
            radio: [['HADDAD', 'Radio quiet from here. Hug the ground.']] },
          { type: 'photo', text: 'Photograph the relays', hint: 'Fly past each mast, close and low. The camera fires by itself.', under: 350, r: 620, pts: [[-39300, 90, -26500], [-38700, 90, -34300]],
            radio: [['OWEIS', 'First mast ahead, just west of the city.']], mid: [['OWEIS', 'Beautiful. I can read the plate on the dish. One more.']], done: [['OWEIS', 'I have it! The signal goes south, into the desert. Get out of there.']] },
          { type: 'evade', text: 'Get away', secs: 30, hint: 'They have seen you. Flares with C, full throttle.', site: 'Brackhollow', music: 'action', radio: [['STRAKE', 'There you are, little bird. Smile for my camera.']], done: [['HADDAD', 'You are clear. Climb over the ridge and land at Northpoint.']] },
          { type: 'land', at: [2, 3], text: 'Land at Northpoint', hint: 'Cross the mountains to the east, 30 km.', music: 'calm' }
        ],
        outro: [{ d: 7, music: 'dark', cam: ['on', 'me', [14, 4, -18], [10, 3, -12], 42], say: [['OWEIS', 'South, past Qasmira. There is nothing on the map there. That is how I know it is him.'], ['HADDAD', 'It has to wait. Strake just turned his radars on the hospital at Northpoint.']] }]
      },
      { // 4
        name: 'Mercy flight', time: 14, plane: 'a320', from: 2, weather: 'storm', toward: 'Dunmarrow', level: 1, reward: 130000,
        about: 'One hundred and twelve patients, one airliner, and a thunderstorm between you and safety. No weapons. Fly it gently.',
        bonus: [['soft', 2, 'Touch down softer than 400 ft/min'], ['hull', 95, 'Bring the aircraft in without damage']],
        intro: [
          { d: 6, music: 'sad', look: 'cold', cam: ['on', 'me', [-44, 7, -50], [-34, 12, -36], 44], card: card(4, 'Mercy flight', 'Northpoint. 112 patients on board.') },
          { d: 6, cut: true, cam: ['on', 'me', [26, 3, -8], [22, 5, -20], 40], say: [['HADDAD', 'The storm is the only thing hiding you from his radars. You go through it or under it, never round.'], ['ROOK', 'I am on your wing the whole way. Nobody touches you.']] }
        ],
        steps: [
          { type: 'takeoff', text: 'Take off with the patients', hint: 'She is heavy. Full throttle, and pull back softly at 150 kt.', wing: 'f16' },
          { type: 'reach', text: 'Cross the storm', hint: 'Climb to about 2,000 m, clear of the hills.', r: 2200, pts: [[-7500, 2000, -21000], [-14500, 2200, -7500]], music: 'sad', radio: [['ROOK', 'Smooth hands, Kestrel. They have had a bad enough week.']], mid: [['HADDAD', 'One of the nurses says the children think the lightning is for them.']] },
          { type: 'land', at: [1], text: 'Land at Dunmarrow AB', hint: 'Below 230 kt: gear G, flaps F twice. Aim for a soft touch.', music: 'calm', radio: [['HADDAD', 'Dunmarrow has every ambulance in the province waiting. Bring them in softly.']] }
        ],
        outro: [
          { d: 7, music: 'sad', look: 'warm', cam: ['on', 'me', [38, 9, -44], [28, 6, -34], 42], say: [['NARR', 'They walked down the steps one by one. A small girl stopped to salute the aeroplane.'], ['ROOK', 'All right. Now I am angry.']] }]
      },
      { // 5
        name: 'Iron sea', time: 10.5, plane: 'f35', from: 7, weather: 'rain', level: 2, reward: 160000,
        about: 'A submarine carries LANTERN\'s signal out to sea. Launch from the carrier, wait for it to rise, and sink it.',
        bonus: [['bombs', 6, 'Use 6 bombs or fewer'], ['time', 420, 'Finish in under 7 minutes']],
        intro: [
          { d: 6, music: 'tense', cam: ['pan', [CV.x + 420, 46, CV.z + 360], [CV.x + 300, 30, CV.z + 120], [CV.x, 20, CV.z], [CV.x, 20, CV.z - 60], 46, 42], card: card(5, 'Iron sea', 'Aboard the carrier, 15 km offshore.') },
          { d: 6, look: 'feed', ev: [[0, 'call', () => { const q = G.game.subs[1]; q.alive = true; q.t = 88; q.m.rotation.set(0, 0, 0); }]], cam: ['orbit', () => { const p = G.game.subs[1].m.position; return [p.x, 2, p.z]; }, 150, 26, 0.3, 1.1, 44], say: [['OWEIS', 'His voice crosses the water through a submarine. It comes up to send, then it hides again.']] },
          runway({ cut: true, cam: ['on', 'me', [9, 2, -14], [7, 3, -11], 42], say: [['HADDAD', 'When it rises you have under a minute. The marker already leads it. Put the bombs there.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Launch from the carrier', hint: 'Hold Shift. The catapult does the rest. Pull up when you leave the deck.' },
          { type: 'sub', text: 'Sink the submarine', hint: 'It rises when you come near. Drop when the pipper sits on it.', music: 'action', kill: true, radio: [['HADDAD', 'Contact 12 km north. It is still under. Get close and it will have to send.']], mid: [['OWEIS', 'It is coming up! Now, Kestrel, now!']], done: [['OWEIS', 'His signal is gone from the coast. He has to shout now, and I can hear where from.']] },
          { type: 'land', at: ['cv', 0], text: 'Land on the carrier, or at Capital Intl', hint: 'The carrier catches you with a wire. Capital Intl is longer and kinder.', music: 'calm' }
        ],
        outro: [{ d: 7, music: 'dark', look: 'glitch', cam: ['pan', [CV.x - 260, 22, CV.z + 300], [CV.x - 200, 34, CV.z + 220], [CV.x, 24, CV.z], [CV.x, 24, CV.z], 44], ev: [[0, 'glitch', 0.6]], say: [['STRAKE', 'You sink a boat and call it a victory. Come and find me over the sand. Come alone.'], ['ROOK', 'That is a trap.'], ['HADDAD', 'Of course it is. Take the Typhoon.']] }]
      },
      { // 6
        name: 'The teacher', time: 16.6, plane: 'typhoon', air: [-25500, 900, 35500, 1.5], weather: 'clear', level: 3, reward: 190000,
        about: 'Strake is in the air over the desert in a black Su-57. Stay behind him until Dr. Oweis has read his codes.',
        bonus: [['hull', 60, 'Finish with the hull at 60% or better'], ['time', 420, 'Finish in under 7 minutes']],
        intro: [
          { d: 6, music: 'dark', look: 'warm', cam: ['pan', [-29000, 700, 38500], [-30500, 520, 37500], [-36000, 500, 34000], [-40000, 700, 33000], 48, 42], card: card(6, 'The teacher', 'West of Qasmira. Clear air, no cover.') },
          { d: 6, music: 'action', cam: ['on', 'v', [-24, 3, -20], [-10, 5, -26], 40], act: [{ key: 'v', id: 'su57', paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }, from: [-31500, 900, 35200], to: [-33400, 900, 35500], bank: 0.5, bank1: -0.3, ab: true, trail: true }], ev: [[0.1, 'glitch', 0.5]], say: [['STRAKE', 'You came. Good. Let us see what you kept of my lessons.']] },
          { d: 4, cut: true, cam: ['track', 'v', [-34500, 860, 35560], 34, 24], act: [{ key: 'v', id: 'su57', paint: { scheme: 'custom', c1: '#15161a', c2: '#3a0e0e', pat: 'splinter' }, from: [-33600, 900, 35500], to: [-35600, 940, 35700], ab: true, trail: true }], say: [['OWEIS', 'Stay close behind him. My receiver on your wing needs forty seconds of his radio.']] }
        ],
        steps: [
          { type: 'chase', text: 'Stay behind Strake', secs: 40, dist: 1700, hint: 'Keep him ahead of you, within 1.7 km. Full throttle to close, B to slow.', music: 'action', radio: [['STRAKE', 'Too hard on the stick. Still.']], mid: [['STRAKE', 'They gave the sky to a machine, Kestrel. I only took back what was ours.'], ['ROOK', 'He is talking because he is worried. Stay on him!']], done: [['OWEIS', 'I have the codes. I have all of them!']] },
          { type: 'evade', text: 'Break away', secs: 34, site: 'Rashadun', hint: 'He has called the batteries. Flares with C.', music: 'action', radio: [['STRAKE', 'Lesson over. Every battery in Rashadun is looking at you now.']], done: [['HADDAD', 'Our people on the ground opened Rashadun Intl for you. Get down.']] },
          { type: 'land', at: [6, 5], text: 'Land at Rashadun Intl', hint: 'Qasmira Intl will do as well.', music: 'calm' }
        ],
        outro: [{ d: 7, music: 'tense', look: 'feed', cam: ['orbit', () => [CORE.x, 90, CORE.z], 760, 240, 0.3, 1, 46], say: [['OWEIS', 'There. The Core. I drew it as a lighthouse. He has made it a fortress.'], ['HADDAD', 'Then we take away its walls first. Zahrium guards the way in.']] }]
      },
      { // 7
        name: 'Heavy weather', time: 12.5, plane: 'b1', from: 5, weather: 'rain', toward: 'Zahrium', level: 3, reward: 240000,
        about: 'Four batteries round Zahrium cover the road to the Core. Take the B-1B in low and break them all in one flight.',
        bonus: [['hull', 40, 'Finish with the hull at 40% or better'], ['time', 720, 'Finish in under 12 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['on', 'me', [-50, 6, -44], [-38, 11, -34], 42], card: card(7, 'Heavy weather', 'Qasmira Intl. Bomb load: 84 + 24 + 24.') },
          { d: 6, cam: ['pan', [-4200, 420, 45800], [-3000, 520, 46600], [600, 260, 50000], [600, 300, 50000], 46, 40], say: [['HADDAD', 'Zahrium. Four batteries in a ring. While they stand, nobody gets near the Core.']] },
          { d: 6, cut: true, cam: ['on', 'me', [24, 4, -34], [18, 6, -26], 42], say: [['ROOK', 'I asked for the seat next to you. They said I would talk too much.'], ['HADDAD', 'You are flying cover, Rook. Stay between them and Kestrel.']] }
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'Full throttle for the afterburners. Rotate at 170 kt.', wing: 'typhoon' },
          { type: 'destroy', city: 'Zahrium', n: 4, text: 'Break the ring round Zahrium', hint: 'She turns wide. Line up early and drop several.', music: 'action', kill: true, radio: [['ROOK', 'Zahrium in sight. That is a lot of radar.']], mid: [['ROOK', 'One down!'], ['STRAKE', 'You would burn a city to save it?'], ['HADDAD', 'The batteries are outside the city, Colonel. We checked. You did not.'], ['ROOK', 'Missile on you! I am drawing it off!']], then: 'rook', done: [['ROOK', 'I am hit. Engine is gone. Kestrel, finish it for me.'], ['HADDAD', 'Rook has ejected. We see a parachute. We see a parachute!']] },
          { type: 'land', at: [4, 5], text: 'Land at Zahrium Intl', hint: 'The field lies just west of the city.', music: 'sad', radio: [['HADDAD', 'Zahrium has opened its runway. They want to thank the one who did this.']] }
        ],
        outro: [{ d: 8, music: 'sad', look: 'warm', cam: ['on', 'me', [44, 10, 40], [30, 7, 28], 42], say: [['HADDAD', 'They found him. Broken leg, terrible mood. He says you flew it like a bus.'], ['NARR', 'There was one flight left to make.']] }]
      },
      { // 8
        name: 'The last lantern', time: 17.3, plane: 'f22', from: 4, weather: 'storm', toward: 'Qasmira', level: 4, reward: 500000, prize: 'su57',
        about: 'The Core stands in the desert behind its shield. Cut its three power stations, then put out the light.',
        bonus: [['hull', 40, 'Finish with the hull at 40% or better'], ['time', 600, 'Finish in under 10 minutes']],
        intro: [
          { d: 6, music: 'tense', look: 'cold', cam: ['on', 'me', [30, 14, 46], [20, 6, 30], 42], card: card(8, 'The last lantern', 'Zahrium Intl. 05:52.') },
          { d: 7, cam: ['pan', [CORE.x + 1500, 160, CORE.z + 900], [CORE.x + 900, 110, CORE.z + 1100], [CORE.x, 110, CORE.z], [CORE.x, 150, CORE.z], 48, 44], say: [['OWEIS', 'Three power stations feed the shield. While it burns, no bomb will touch the Core. Cut the power first.']] },
          runway({ music: 'hero', cut: true, say: [['HADDAD', 'Every pilot we have is keeping his batteries busy. The road is open for one aircraft.'], ['HADDAD', 'Go and put it out, Kestrel.']] })
        ],
        steps: [
          { type: 'takeoff', text: 'Take off', hint: 'The Core lies 27 km west.' },
          { type: 'gens', text: 'Destroy the power stations', hint: 'Red markers. One good hit each. Bombs reload when you run out.', music: 'action', radio: [['STRAKE', 'I built you a quiet sky. No wars. No accidents. And you bring it bombs.']], mid: [['OWEIS', 'The shield is flickering! Two to go.'], ['STRAKE', 'If this light goes out, they will fight again. You know they will.']] , done: [['OWEIS', 'The shield is down! The Core is open!']] },
          { type: 'core', text: 'Destroy the Core', hint: 'Hit the foot of the tower. It needs more than one bomb.', music: 'action',
            film: [{ d: 4.4, fin: 0.2, music: 'hero', cam: ['orbit', () => [CORE.x, 100, CORE.z], 620, 160, 0.2, 0.7, 44], ev: [[0.7, 'glitch', 0.4], [1.5, 'flash', 0.7], [1.5, 'call', () => G.Story.dropShield()], [1.5, 'boomSound']], say: [['HADDAD', 'All stations, the shield is down. Kestrel, it is yours.']] }],
            mid: [['STRAKE', 'Then you had better be worth it, pilot. Someone has to watch the sky.']] }
        ],
        outro: [
          { d: 7, music: 'hero', slow: 0.55, cam: ['orbit', () => [CORE.x, 90, CORE.z], 900, 200, 0.6, 1.2, 48], ev: [[0.3, 'call', () => G.Story.burnCore(0)], [1.1, 'call', () => G.Story.burnCore(1)], [2, 'call', () => G.Story.burnCore(2)], [2.9, 'flash', 1], [2.9, 'boomSound'], [2.9, 'call', () => G.Story.burnCore(3)]] },
          { d: 7, look: 'glitch', hideMe: true, cam: ['pan', [CORE.x + 1500, 90, CORE.z + 1000], [CORE.x + 1700, 160, CORE.z + 1200], [CORE.x, 220, CORE.z], [CORE.x, 320, CORE.z], 46], ev: [[0, 'glitch', 0.8], [5.5, 'glitch', 1.2]], say: [['STRAKE', 'Not too hard on the stick... that time. Well flown, Kestrel.']] },
          { d: 7, music: 'hero', hideMe: true, look: 'warm', cam: ['pan', [-5200, 760, -3000], [-3600, 900, -3400], [0, 200, -9500], [0, 220, -9500], 48, 42], act: [{ key: 'a', id: 'a320', from: [-4100, 900, -5400], to: [-2300, 1000, -5800] }, { key: 'b', id: 'a320', from: [-2600, 620, -4700], to: [-3700, 540, -3900], ph: 2 }], say: [['NARR', 'One by one the batteries went quiet. By noon there were aeroplanes over every city.']] },
          { d: 10, hideMe: true, look: 'warm', cam: ['pan', [DH.x + 34, 2.4, DH.z + 40], [DH.x + 30, 3, DH.z + 36], [DH.x + 2, 7, DH.z], [DH.x - 10, 34, DH.z - 60], 48, 58], act: [{ key: 'a', id: 'f22', from: [DH.x + 60, 85, DH.z + 900], to: [DH.x - 60, 120, DH.z - 1200], trail: true }, { key: 'b', id: 'f16', from: [DH.x + 90, 80, DH.z + 940], to: [DH.x - 30, 115, DH.z - 1160], trail: true, ph: 1 }, { key: 'c', id: 'typhoon', from: [DH.x + 30, 80, DH.z + 940], to: [DH.x - 90, 115, DH.z - 1160], trail: true, ph: 2 }], say: [['ROOK', 'They let me fly with one leg in plaster. Do not tell Haddad.'], ['HADDAD', 'I can hear you, Rook. Kestrel, there are two people at the gate of that house. Go home.']] },
          { d: 9, hideMe: true, music: 'hero', cam: ['pan', [0, 1600, 5200], [0, 4200, 7000], [-1500, 600, -9000], [-1500, 3400, -14000], 54, 50], card: { mega: true, top: 'The end', title: 'Air Boomber', text: '' }, say: [['NARR', 'The sky stayed open. Somebody was watching it.']] }
        ]
      }
    ],
    // jobs that count in every game mode: id, what to do, how many, reward, note
    side: [
      ['home', 'Wave to the house', 1, 15000, 'Fly over the house by the main runway below 150 m.'],
      ['boom', 'Break the sound barrier', 1, 20000, 'Reach Mach 1 in any aircraft that can.'],
      ['airports', 'Know the map', 5, 60000, 'Land and stop at 5 different airports.'],
      ['balloons', 'Balloon safari', 5, 50000, 'Fly close past 5 of the balloons over the southern desert, without hitting one.'],
      ['carrier', 'Sea legs', 1, 40000, 'Land on the aircraft carrier.'],
      ['low', 'Grass cutter', 60, 45000, 'Spend 60 seconds in all below 60 m, faster than 300 kt.'],
      ['high', 'Thin air', 1, 30000, 'Climb above 14,000 m.'],
      ['storm', 'Storm chaser', 20, 50000, 'Spend 20 seconds in all inside a thundercloud.'],
      ['subs', 'Hunter', 2, 80000, 'Sink 2 enemy submarines.'],
      ['space', 'Out of this world', 1, 100000, 'Take the Moon rocket above 100 km.']
    ]
  };
})();
