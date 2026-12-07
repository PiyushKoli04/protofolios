// @ts-check

/**
 * Mood pills and lamps toggle UI module (`mount` / `unmount`).
 * @param {{
 *   initialMood: string,
 *   initialLampsOn: boolean,
 *   onMoodSelect: (mood: string, label: string) => void,
 *   onLampsToggle: (nextOn: boolean) => void,
 *   onSoundToggle?: (nextSound: boolean) => void,
 * }} opts
 */
export function createMoodPicker({
  initialMood,
  initialLampsOn,
  onMoodSelect,
  onLampsToggle,
  onSoundToggle,
}) {
  /** @type {HTMLElement | null} */
  let container = null;
  /** @type {HTMLElement | null} */
  let badgeLabelEl = null;
  let lampsOn = initialLampsOn;
  let activeMood = initialMood;

  /** @type {Array<() => void>} */
  const cleanups = [];

  const MOODS = [
    { id: 'golden', label: 'Golden Hour' },
    { id: 'sunset', label: 'Warm Sunset' },
    { id: 'night', label: 'Cozy Night' },
  ];

  /** @param {HTMLElement} root */
  function mount(root) {
    container = document.createElement('header');
    container.className = 'hud-top';

    const badge = document.createElement('div');
    badge.className = 'brand-badge';
    const dot = document.createElement('span');
    dot.className = 'pulse-dot';
    dot.setAttribute('aria-hidden', 'true');
    badgeLabelEl = document.createElement('span');
    badgeLabelEl.textContent = 'Lobby · House';
    badge.append(dot, badgeLabelEl);

    const actions = document.createElement('div');
    actions.className = 'hud-actions';

    const pillGroup = document.createElement('div');
    pillGroup.className = 'pill-group';
    pillGroup.setAttribute('role', 'group');
    pillGroup.setAttribute('aria-label', 'Lighting Atmosphere');

    /** @type {HTMLButtonElement[]} */
    const moodBtns = [];
    container.dataset.mounted = 'true';

    for (const m of MOODS) {
      const btn = document.createElement('button');
      btn.className = `pill-btn${m.id === activeMood ? ' active' : ''}`;
      btn.dataset.mood = m.id;
      btn.textContent = m.label;
      const onClick = () => {
        activeMood = m.id;
        moodBtns.forEach((b) => b.classList.toggle('active', b.dataset.mood === m.id));
        onMoodSelect(m.id, m.label);
      };
      btn.addEventListener('click', onClick);
      cleanups.push(() => btn.removeEventListener('click', onClick));
      moodBtns.push(btn);
      pillGroup.appendChild(btn);
    }

    const lampsBtn = document.createElement('button');
    lampsBtn.className = 'icon-btn';
    lampsBtn.id = 'toggle-lamps-btn';
    lampsBtn.title = 'Toggle Lamps & LEDs';
    lampsBtn.setAttribute('aria-pressed', String(lampsOn));
    lampsBtn.textContent = `Lamps: ${lampsOn ? 'On' : 'Off'}`;
    const onLampClick = () => {
      lampsOn = !lampsOn;
      lampsBtn.textContent = `Lamps: ${lampsOn ? 'On' : 'Off'}`;
      lampsBtn.setAttribute('aria-pressed', String(lampsOn));
      onLampsToggle(lampsOn);
    };
    lampsBtn.addEventListener('click', onLampClick);
    cleanups.push(() => lampsBtn.removeEventListener('click', onLampClick));

    let soundOn = false;
    const soundBtn = document.createElement('button');
    soundBtn.className = 'icon-btn';
    soundBtn.id = 'toggle-sound-btn';
    soundBtn.title = 'Toggle Cozy Ambient Sound';
    soundBtn.setAttribute('aria-pressed', 'false');
    soundBtn.textContent = 'Sound: Off';
    const onSoundClick = () => {
      soundOn = !soundOn;
      soundBtn.textContent = `Sound: ${soundOn ? 'On' : 'Off'}`;
      soundBtn.setAttribute('aria-pressed', String(soundOn));
      onSoundToggle?.(soundOn);
    };
    soundBtn.addEventListener('click', onSoundClick);
    cleanups.push(() => soundBtn.removeEventListener('click', onSoundClick));

    actions.append(pillGroup, lampsBtn, soundBtn);
    container.append(badge, actions);
    root.appendChild(container);
    setMoodState = (nextMood) => {
      activeMood = nextMood;
      moodBtns.forEach((b) => b.classList.toggle('active', b.dataset.mood === activeMood));
    };
  }

  /** @type {(m: string) => void} */
  let setMoodState = () => {};

  /** @param {string} title */
  function setTitle(title) {
    if (badgeLabelEl) {
      badgeLabelEl.textContent = title;
    }
  }

  /** @param {string} nextMood */
  function setMood(nextMood) {
    setMoodState(nextMood);
  }

  function unmount() {
    cleanups.forEach((fn) => fn());
    cleanups.length = 0;
    container?.remove();
    container = null;
    badgeLabelEl = null;
  }

  return { mount, unmount, setTitle, setMood };
}
