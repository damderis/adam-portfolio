const chords = [
  [50, 54, 57, 61], // Dmaj7
  [47, 50, 54, 57], // Bm7
  [43, 47, 50, 54], // Gmaj7
  [45, 49, 52, 54], // A6
];
const pentatonic = [62, 64, 66, 69, 71, 74];
const padPeak = 0.16;
const masterLevel = 0.12;

const frequency = (note: number) => 440 * 2 ** ((note - 69) / 12);

export function createMusic(): { start(): void; stop(): void; playing(): boolean } {
  let context: AudioContext | undefined;
  let master: GainNode;
  let mix: GainNode;
  let delay: DelayNode;
  let enabled = false;
  let scheduleTimer: number | undefined;
  let stopTimer: number | undefined;
  let nextChord = -1;
  let nextPluck = 0;
  let chordIndex = 0;

  function setup(audio: AudioContext) {
    master = audio.createGain();
    master.gain.value = 0;
    master.connect(audio.destination);

    mix = audio.createGain();
    const dry = audio.createGain();
    dry.gain.value = 0.7;
    mix.connect(dry).connect(master);

    const reverb = audio.createConvolver();
    const impulse = audio.createBuffer(2, Math.round(audio.sampleRate * 2.5), audio.sampleRate);
    for (let channel = 0; channel < impulse.numberOfChannels; channel++) {
      const samples = impulse.getChannelData(channel);
      for (let index = 0; index < samples.length; index++) {
        samples[index] = (Math.random() * 2 - 1) * (1 - index / samples.length) ** 3;
      }
    }
    reverb.buffer = impulse;
    const wet = audio.createGain();
    wet.gain.value = 0.3;
    mix.connect(reverb).connect(wet).connect(master);

    delay = audio.createDelay(1);
    delay.delayTime.value = 0.375;
    const feedback = audio.createGain();
    feedback.gain.value = 0.3;
    delay.connect(feedback).connect(delay);
    delay.connect(mix);
  }

  function pad(audio: AudioContext, notes: number[], time: number) {
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 900;
    filter.Q.value = 0;

    const volume = audio.createGain();
    volume.gain.setValueAtTime(0, time);
    volume.gain.linearRampToValueAtTime(padPeak / 2, time + 2);
    volume.gain.setValueAtTime(padPeak / 2, time + 8);
    volume.gain.linearRampToValueAtTime(0, time + 11);
    filter.connect(volume).connect(mix);

    const voices: OscillatorNode[] = [];
    for (const note of notes) {
      const sine = audio.createOscillator();
      const triangle = audio.createOscillator();
      triangle.type = 'triangle';
      triangle.detune.value = 6;
      for (const voice of [sine, triangle]) {
        voice.frequency.value = frequency(note);
        voice.connect(filter);
        voice.start(time);
        voice.stop(time + 11.02);
        voices.push(voice);
      }
    }
    voices[0].onended = () => {
      for (const voice of voices) voice.disconnect();
      filter.disconnect();
      volume.disconnect();
    };
  }

  function pluck(audio: AudioContext, time: number) {
    const note = pentatonic[Math.floor(Math.random() * pentatonic.length)];
    const voice = audio.createOscillator();
    const volume = audio.createGain();
    voice.frequency.value = frequency(note);
    volume.gain.setValueAtTime(0, time);
    volume.gain.linearRampToValueAtTime(padPeak * 0.25, time + 0.01);
    volume.gain.exponentialRampToValueAtTime(0.0001, time + 1.21);
    voice.connect(volume).connect(mix);
    volume.connect(delay);
    voice.start(time);
    voice.stop(time + 1.22);
    voice.onended = () => {
      voice.disconnect();
      volume.disconnect();
    };
  }

  function schedule() {
    const audio = context;
    if (!enabled || audio?.state !== 'running') return;
    const now = audio.currentTime;
    const horizon = now + 1;
    if (nextChord < 0) nextChord = nextPluck = now + 0.06;
    // A throttled timer can miss events. Advance the cursors to keep the beat on the audio clock.
    while (nextChord < now) {
      nextChord += 8;
      chordIndex = (chordIndex + 1) % chords.length;
    }
    while (nextPluck < now) nextPluck += 0.5;
    while (nextChord < horizon) {
      pad(audio, chords[chordIndex], nextChord);
      nextChord += 8;
      chordIndex = (chordIndex + 1) % chords.length;
    }
    while (nextPluck < horizon) {
      if (Math.random() < 0.3) pluck(audio, nextPluck);
      nextPluck += 0.5;
    }
  }

  function updateVisibility() {
    if (!enabled || !context) return;
    if (document.hidden) {
      void context.suspend().catch(() => {});
    } else {
      void context.resume().then(schedule).catch(() => {});
    }
  }

  function fadeTo(level: number, duration: number, time: number) {
    const gain = master.gain;
    if (typeof gain.cancelAndHoldAtTime === 'function') {
      gain.cancelAndHoldAtTime(time);
    } else {
      const current = gain.value;
      gain.cancelScheduledValues(time);
      gain.setValueAtTime(current, time);
    }
    gain.linearRampToValueAtTime(level, time + duration);
  }

  return {
    start() {
      if (enabled) return;
      if (!context) {
        try {
          const audio = new AudioContext();
          setup(audio);
          context = audio;
        } catch {
          return;
        }
      }
      enabled = true;
      window.clearTimeout(stopTimer);
      fadeTo(masterLevel, 2, context.currentTime);
      document.addEventListener('visibilitychange', updateVisibility);
      scheduleTimer = window.setInterval(schedule, 200);
      updateVisibility();
    },
    stop() {
      if (!enabled || !context) return;
      enabled = false;
      window.clearInterval(scheduleTimer);
      document.removeEventListener('visibilitychange', updateVisibility);
      fadeTo(0, 0.6, context.currentTime);
      stopTimer = window.setTimeout(() => {
        if (!enabled) void context?.suspend().catch(() => {});
      }, 600);
    },
    playing() {
      return enabled && context?.state === 'running';
    },
  };
}

export function bindMusic(button: HTMLButtonElement, signal?: AbortSignal) {
  if (signal?.aborted) return;
  const music = createMusic();
  const listeners = new AbortController();
  const activation = new AbortController();
  let on = false;
  try { on = localStorage.getItem('music') === 'on'; } catch {}

  function render() {
    button.setAttribute('aria-label', 'Music');
    button.setAttribute('aria-pressed', String(on));
    button.title = on ? 'Music on' : 'Music off';
  }

  function startOnInteraction(event: Event) {
    // Let the toggle's own click decide whether to start audio.
    if (event.composedPath().includes(button)) return;
    activation.abort();
    if (on) music.start();
  }

  render();
  if (on) {
    const options = { capture: true, signal: activation.signal };
    window.addEventListener('pointerup', startOnInteraction, options);
    window.addEventListener('keydown', startOnInteraction, options);
    window.addEventListener('click', startOnInteraction, options);
  }
  button.addEventListener('click', () => {
    activation.abort();
    on = !on;
    try { localStorage.setItem('music', on ? 'on' : 'off'); } catch {}
    render();
    if (on) music.start();
    else music.stop();
  }, { signal: listeners.signal });

  const debug = { playing: music.playing };
  const host = window as Window & { __music?: typeof debug };
  host.__music = debug;
  signal?.addEventListener('abort', () => {
    activation.abort();
    listeners.abort();
    music.stop();
    if (host.__music === debug) delete host.__music;
  }, { once: true });
}
