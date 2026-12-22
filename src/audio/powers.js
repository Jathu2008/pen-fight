import { art, sceneMs, gemLanding } from '../render/ultimate.js';
import { synth } from './synth.js';

// Small loudness trims after matching energy. Short high-frequency cuts carry
// farther than low sustained tones, particularly through a phone speaker.
const trimDb = {
  quickclaw: -4,
  freezer: -2,
  headstealer: -2,
  dimension: -1,
  silencer: -1,
  borrowed: 2,
  blackhole: 1,
  berserker: 1,
};

// Score the visual beat on the audio clock. Nothing here reads the board, waits
// for a frame or schedules a gameplay action. Only public outcomes vary a cue.
export function powerSound(key, rate, result) {
  const scene = sceneMs / 1000;
  const hit = art[key][3] * scene;
  const { tone, air, bell, knock, finish } = synth(rate, scene);
  switch (key) {
    case 'phoenix':
      // Cinders, a pair of wingbeats and a high rising call.
      for (let i = 0; i < 8; i++) air(i * 0.071, 0.034, 4200, 800, 0.1 + i * 0.012);
      for (const t of [hit - 0.18, hit + 0.22]) air(t, 0.52, 2300, 120, 0.43, 0.15);
      tone(hit, 0.86, 313, 1290, 0.18, 0.16, 2.01, 1.24);
      tone(hit + 0.18, 0.81, 670, 995, 0.11, 0.25);
      break;
    case 'infinity':
      // A volley slows down until only the beating of two close pitches remains.
      for (const [i, t] of [0, 0.053, 0.134, 0.27, 0.52, 0.96].entries())
        tone(t, 0.09 + i * 0.052, 1480 - i * 206, 148 - i * 16, 0.19, 0.003, 2.83, 2);
      for (const f of [196, 201]) tone(0.35, 1.46, 330, f, 0.13, 0.65);
      break;
    case 'rewind':
      for (let i = 0; i < 11; i++) {
        const t = 0.8 * (1 - (1 - i / 11) ** 2);
        air(t, 0.041, 1000, 5400, 0.19, 0.036);
        tone(t, 0.083, 290, 460 + i * 72, 0.155, 0.074);
      }
      knock(hit, 162, 0.35, 0.31);
      tone(hit, 0.78, 1400, 85, 0.2, 0.016, 1.1, 1.9);
      break;
    case 'puppet':
      for (const [i, f] of [294, 392, 466, 587, 349, 277].entries()) {
        const t = [0, 0.17, 0.28, 0.46, hit, hit + 0.34][i];
        tone(t, 0.55, f * 1.07, f, 0.21, 0.002, 3.02, 1.78);
        air(t, 0.032, 8400, 2100, 0.1);
      }
      tone(hit, 0.69, 220, 245, 0.115, 0.12, 4, 1);
      break;
    case 'zero':
      // Soft bubbles separate from a low suspended chord.
      for (const f of [147, 220, 330]) tone(0, 1.79, f * 0.72, f, 0.099, hit);
      for (let i = 0; i < 9; i++) tone(0.16 + i * 0.16, 0.19, 327 + i * 47, 830 + i * 101, 0.107, 0.04);
      break;
    case 'reaper':
      bell(0.01, 155, 1.68, 0.23, 1.39);
      air(0.29, 0.73, 535, 7190, 0.22, 0.69);
      knock(hit, 81, 0.57, 0.34);
      air(hit, 0.245, 4410, 95, 0.36);
      tone(hit + 0.13, 0.62, 86, 60, 0.15, 0.12, 1.07, 3);
      break;
    case 'gates':
      for (let i = 0; i < 8; i++) {
        const t = hit * (1 - (1 - i / 8) ** 1.43);
        knock(t, 127 + i * 28, 0.15, 0.25);
        air(t, 0.13, 240 + i * 240, 2700, 0.1);
      }
      for (const t of [hit, hit + 0.27]) {
        tone(t, 0.41, 195, 44, 0.39, 0.008, 1.76, 2.6);
        air(t, 0.36, 4020, 160, 0.37);
      }
      break;
    case 'exchange':
      for (const f of [330, 495]) {
        tone(0, hit, f, 660, 0.13, 0.39);
        tone(hit, 0.9, 660, f, 0.14, 0.068);
      }
      bell(0.13, 990, 0.39, 0.09);
      bell(hit, 1320, 0.64, 0.14);
      bell(hit + 0.43, 660, 0.43, 0.13);
      break;
    case 'erasure':
      // Scraped graphite, then a chord dissolving one note at a time.
      for (let i = 0; i < 5; i++) {
        air(0.177 * i, 0.15, i % 2 ? 1700 : 4760, i % 2 ? 4760 : 1700, 0.21, 0.065);
        tone(0.08 * i, 1.4 - 0.22 * i, 196 * (i + 1), 197 * (i + 1), 0.083, 0.21);
      }
      air(hit, 0.58, 6100, 260, 0.18);
      break;
    case 'freezer':
      // Expanding ice sheet. Stress cracks travel up to a brittle glass chord.
      air(0, hit + 0.08, 600, 7100, 0.14, hit * 0.91);
      for (const [i, t] of [0, 0.18, 0.31, 0.47, 0.55, 0.67].entries()) {
        air(t, 0.052, 8100, 1560, 0.16);
        tone(t, 0.145, 860 + i * 213, 445 + i * 125, 0.087, 0.001, 3.7, 2.8);
      }
      knock(hit, 167, 0.34, 0.38);
      [1046, 1568, 2093, 2637, 3136].forEach((f, i) => bell(hit + i * 0.052, f, 0.8 - i * 0.05, 0.116, 1.18));
      break;
    case 'thunder':
      // Coil charging in pulses, then an electric jaw closing.
      for (let i = 0; i < 6; i++) {
        const t = i * 0.112;
        tone(t, 0.1, 104 + 23 * i, 74 + 15 * i, 0.27, 0.004, 2.25, 4.7);
        air(t, 0.047, 7400, 900, 0.145);
      }
      tone(hit, 0.7, 184, 59, 0.42, 0.008, 1.03, 4);
      for (const t of [hit, hit + 0.07, hit + 0.245, hit + 0.38, hit + 0.59, hit + 0.67]) {
        tone(t, 0.094, 1650, 185, 0.125, 0.001, 1.73, 5.8);
        air(t, 0.08, 7700, 500, 0.17);
      }
      break;
    case 'thunderburst':
      // Distant weather, one dry lightning crack and rolling, receding echoes.
      air(0, 1.58, 425, 171, 0.35, 0.5);
      tone(0.045, 0.79, 64, 99, 0.15, 0.43);
      tone(hit - 0.19, 0.17, 360, 1980, 0.09, 0.135);
      air(hit, 0.092, 9400, 1340, 0.55, 0.001);
      for (const [i, dt] of [0, 0.063, 0.185, 0.347, 0.515].entries()) {
        air(hit + dt, 0.5, 1800 / (i + 1), 123, 0.39 - i * 0.047);
        tone(hit + dt, 0.42, 136 - i * 11, 42, 0.35 - i * 0.056, 0.008, 1.45, 1.7);
      }
      break;
    case 'melter':
      // Bubbles swell and pop in the crater, then a sustained column of fire.
      for (const [i, t] of [0, 0.137, 0.32, 0.41, 0.565].entries()) {
        tone(t, 0.132, 79 + 13 * i, 297 + 39 * i, 0.25, 0.026, 1.25, 1.6);
        air(t + 0.062, 0.06, 1320, 440, 0.098);
      }
      air(hit - 0.09, 1.18, 2360, 218, 0.43, 0.12);
      tone(hit, 0.97, 122, 48, 0.24, 0.04, 1.69, 1.93);
      for (let i = 0; i < 13; i++) air(hit + 0.036 + i * 0.067, 0.07, 5100, 655, 0.12 / (1 + i * 0.07));
      break;
    case 'timeturner':
      // Accelerating escapement reverses into a clock toll and pouring sand.
      for (const [i, t] of [0, 0.203, 0.377, 0.516, 0.624, 0.706, 0.76].entries()) {
        knock(t, i % 2 ? 617 : 932, 0.046, 0.23);
        tone(t, 0.079, 490, 1100, 0.115, 0.066);
      }
      tone(0.04, hit, 231, 523, 0.18, hit - 0.088, 2.5, 1.23);
      bell(hit, 261.63, 1, 0.28, 3.51);
      bell(hit + 0.031, 659, 0.84, 0.097, 2.4);
      air(hit, 0.87, 6800, 3050, 0.065, 0.15);
      break;
    case 'sleeper':
      // Pendulum ticks under a descending music-box phrase.
      for (const [i, f] of [784, 659, 493.88, 392].entries()) {
        const t = (i * hit) / 3;
        knock(t, i % 2 ? 532 : 679, 0.033, 0.105);
        bell(t + 0.019, f, 0.72, 0.177, 3.01);
        tone(t + 0.054, 0.57, f * 0.5, f * 0.498, 0.068, 0.105);
      }
      break;
    case 'telesoul':
      // Taut puppet strings plucked one by one, pulled sharply into unison.
      for (let i = 0; i < 5; i++) {
        const t = i * 0.128;
        tone(t, 0.34, 230 + 97 * i, 161 + 61 * i, 0.172, 0.002, 3.04, 2.35);
        tone(t + 0.019, 0.23, 455 + 194 * i, 315 + 122 * i, 0.059);
      }
      for (const pitch of [194, 404, 812]) tone(hit, 0.92, pitch, 331, 0.143, 0.089, 1.5, 0.62);
      knock(hit, 284, 0.15, 0.21);
      break;
    case 'hypnosis':
      // Beating, detuned crystal overtones. Same sound for every secret target.
      for (const f of [392, 397.3, 586, 590.1]) tone(0, 1.76, f, f * 0.932, 0.1, 0.29);
      for (let i = 0; i < 7; i++) {
        const f = [784, 830.61, 988, 1174.66, 988, 830.61, 784][i];
        tone(0.009 + i * 0.185, 0.43, f, f * 0.988, 0.093, 0.078, 2.02, 0.7);
      }
      bell(hit, 1568, 0.61, 0.083, 1.5);
      break;
    case 'invisible':
      // A breath separates into two whistling voices and dissolves.
      air(0, 1.42, 4700, 460, 0.15, 0.23);
      for (const [i, f] of [1046, 784, 523].entries()) {
        tone(i * 0.12, 0.91, f, f * 0.47, 0.119, 0.121);
        tone(hit - 0.17 + i * 0.059, 0.76, f * 0.47, f * 1.33, 0.084, 0.082);
      }
      break;
    case 'shield':
      // A resonant gong fractures into scattered metal splinters.
      bell(0, 194, 0.81, 0.235, 1.421);
      bell(0.003, 548, 0.7, 0.115, 2.69);
      air(0.34, 0.49, 530, 3900, 0.115, 0.41);
      knock(hit, 279, 0.28, 0.33);
      air(hit, 0.36, 8400, 3130, 0.235);
      [3160, 1955, 2470, 1481, 1108].forEach((f, i) => bell(hit + 0.024 * i * i, f, 0.423, 0.092, 1.74));
      break;
    case 'ringstealer': {
      // Use exactly the public stone count. No personal inventory data enters the mix.
      const count = result ?? 6;
      tone(0, 0.61, 220, 660, 0.14, 0.19, 2.01, 0.86);
      air(0.03, 0.78, 1480, 4950, 0.076, 0.36);
      if (!count) {
        knock(0.57, 183, 0.26, 0.19);
        tone(0.64, 0.34, 298, 99, 0.145);
        break;
      }
      const scale = [659, 784, 988, 1175, 1319, 1568, 1976, 2349];
      for (let i = 0; i < count; i++) {
        const t = scene * gemLanding(i, count);
        const pitch = i === count - 1 ? 1568 : scale[i % scale.length];
        bell(t, pitch, 0.46, 0.163, 2.025);
        knock(t, 622, 0.054, 0.1);
      }
      knock(hit, 109, 0.34, 0.37);
      bell(hit + 0.035, 392, 0.61, 0.151, 3.005);
      break;
    }
    case 'headstealer':
      // Draw steel, slash, then a hollow cap spinning out of earshot.
      tone(0, 0.55, 671, 1753, 0.104, 0.057, 2.51, 1.5);
      air(0.12, 0.48, 1860, 6800, 0.107, 0.3);
      air(hit - 0.073, 0.21, 8900, 355, 0.35, 0.062);
      knock(hit, 740, 0.095, 0.31);
      for (let i = 0; i < 6; i++) knock(hit + 0.13 + 0.016 * i * i, 1190 - i * 107, 0.062, 0.143 - i * 0.017);
      break;
    case 'collaboration':
      // Paired paper wings answer each other before meeting in a major chord.
      [330, 494, 415, 622, 494, 740].forEach((f, i) => {
        const t = i * 0.128;
        air(t, 0.126, 2460, 980, 0.09, 0.034);
        tone(t, 0.307, f, f, 0.149, 0.016, 2, 0.92);
      });
      [330, 415, 494, 659].forEach((f, i) =>
        tone(hit + i * 0.029, 0.78, f * 0.991, f, 0.105, 0.063, 2, 0.49),
      );
      break;
    case 'switcheroo':
      // Two koi pass each other, exchanging high and low pitches.
      tone(0, hit + 0.11, 233, 932, 0.153, 0.168);
      tone(0.046, hit + 0.095, 932, 233, 0.125, 0.19);
      air(hit - 0.27, 0.59, 385, 2940, 0.164, 0.241);
      for (const [i, f] of [880, 440, 1109, 554].entries())
        tone(hit + i * 0.095, 0.192, f * 0.45, f, 0.17, 0.021);
      break;
    case 'silencer':
      // A bell and its harmonic decay are cut dead at the seal.
      for (const [i, f] of [246, 494, 739, 1189].entries()) {
        tone(i * 0.009, hit - i * 0.009, f, f * 0.965, 0.126, 0.31, 1.41, 2);
      }
      air(hit - 0.39, 0.39, 4320, 186, 0.24, 0.31);
      knock(hit, 128, 0.061, 0.32);
      break;
    case 'polarity':
      // Two magnetic tones converge, repel and peel apart.
      for (const f of [110, 880]) {
        tone(0, hit + 0.009, f, 330, 0.158, hit * 0.68, 2.01, 0.71);
        tone(hit, 0.74, 330, f, 0.18, 0.023, 2.02, 1.62);
      }
      air(hit, 0.3, 530, 3500, 0.16);
      break;
    case 'anchor':
      // Chain links run out faster and faster. The anchor hits water and bedrock.
      for (let i = 0; i < 8; i++) {
        const t = 0.127 * i - 0.004 * i * i;
        bell(t, i % 2 ? 822 : 1204, 0.123, 0.105, 1.416);
        knock(t, 342, 0.083, 0.138);
      }
      knock(hit, 77, 0.51, 0.46);
      air(hit + 0.018, 0.8, 1870, 219, 0.26, 0.105);
      bell(hit + 0.056, 158, 0.91, 0.139, 1.39);
      break;
    case 'blackhole':
      // Descending octave layers fold into a brief vacuum, then a low aftershock.
      for (const [i, f] of [1440, 720, 360, 180].entries())
        tone(0.072 * i, hit - 0.072 * i - 0.04, f, f / 5, 0.109, 0.36, 1.03, 0.77);
      air(0, hit - 0.04, 2810, 119, 0.17, 0.58);
      tone(hit + 0.061, 0.68, 109, 41, 0.34, 0.027, 2.02, 1.02);
      break;
    case 'quickclaw':
      // Hawk call and three talon strokes.
      tone(0, 0.35, 1230, 2250, 0.112, 0.031, 2.04, 0.91);
      tone(0.21, 0.265, 2230, 721, 0.094, 0.054);
      for (let i = 0; i < 3; i++) {
        const t = hit + 0.108 * i;
        air(t, 0.19, 8000 - i * 1330, 753, 0.27, 0.012);
        tone(t, 0.128, 1510 - i * 201, 270, 0.169, 0.003, 2.7, 1.32);
      }
      break;
    case 'borrowed':
      // Paired heartbeats. The last beat splits into ticking halves.
      for (const [i, t] of [0, 0.127, 0.42, 0.526].entries())
        tone(t, 0.235, 146, 62, i % 2 ? 0.22 : 0.34, 0.009, 2.04, 0.8);
      air(hit - 0.096, 0.215, 4650, 728, 0.168, 0.075);
      for (let i = 0; i < 6; i++) knock(hit + i * 0.12, i % 2 ? 441 : 882, 0.083, 0.19 - i * 0.022);
      break;
    case 'roulette':
      // Coin rattles slowly at the top of its arc and spins down on the desk.
      knock(0, 501, 0.106, 0.163);
      bell(0.019, 1760, 0.61, 0.131, 1.43);
      for (let i = 0; i < 6; i++) bell(0.117 + i * 0.072 + 0.014 * i * i, 2217, 0.111, 0.086, 1.55);
      [0, 0.148, 0.23, 0.278, 0.314].forEach((d, i) =>
        knock(hit + d, 1152 + 61 * i, 0.08, 0.203 - i * 0.024),
      );
      if (result === true) bell(hit + 0.339, 1319, 0.366, 0.172);
      if (result === false) tone(hit + 0.339, 0.37, 349, 98, 0.215, 0.005, 1.5, 1.5);
      break;
    case 'dimension':
      // The same phrase emerges through the opposite edge in reverse.
      [196, 294, 587, 1174].forEach((f, i) => {
        tone(0.148 * i, 0.33, f, f * 1.75, 0.147, 0.056, 2.02, 1.3);
        tone(hit + 0.148 * (3 - i), 0.33, f * 1.75, f, 0.147, 0.056, 2.02, 1.3);
      });
      air(0.48, 0.48, 1100, 7700, 0.195, 0.363);
      air(hit, 0.49, 7700, 1100, 0.17);
      break;
    case 'pandora':
      // A heavy latch, creaking hinge, then two cards rising in different keys.
      knock(0, 378, 0.169, 0.203);
      knock(0.165, 213, 0.211, 0.255);
      tone(0.197, 0.493, 135, 568, 0.104, 0.152, 3.64, 3.2);
      air(0.24, 0.5, 1030, 3400, 0.084, 0.195);
      for (const [i, f] of [554, 830].entries()) {
        tone(hit + i * 0.159, 0.62, f * 0.5, f, 0.163, 0.17, 2.01, 1.5);
        bell(hit + 0.215 + i * 0.159, f * 2, 0.632, 0.114, 2.494);
      }
      break;
    case 'berserker':
      // A double war drum opens into a rough, detuned growl.
      for (const t of [0, 0.25, 0.415, 0.535]) tone(t, 0.231, 189, 57, 0.326, 0.004, 1.41, 1.39);
      for (const f of [92, 97, 184]) tone(hit - 0.2, 0.99, f, f * 0.61, 0.132, 0.185, 1.42, 5.64);
      air(hit - 0.05, 0.875, 913, 205, 0.267, 0.092);
      break;
    default:
      throw new Error('Missing audio score: ' + key);
  }
  return finish(trimDb[key]);
}
