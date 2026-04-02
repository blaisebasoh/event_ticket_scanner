let ctx: AudioContext | null = null;

function getCtx(): AudioContext {
	if (!ctx) ctx = new AudioContext();
	return ctx;
}

function tone(
	frequency: number,
	duration: number,
	startTime: number,
	type: OscillatorType = 'sine',
	gain = 0.4
) {
	const ac = getCtx();
	const osc = ac.createOscillator();
	const gainNode = ac.createGain();

	osc.type = type;
	osc.frequency.setValueAtTime(frequency, startTime);
	gainNode.gain.setValueAtTime(gain, startTime);
	gainNode.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

	osc.connect(gainNode);
	gainNode.connect(ac.destination);

	osc.start(startTime);
	osc.stop(startTime + duration);
}

/** Pleasant ascending two-tone beep — like a POS scanner */
export function playSuccess() {
	const ac = getCtx();
	const now = ac.currentTime;
	tone(880, 0.1, now);
	tone(1320, 0.15, now + 0.1);
}

/** Descending buzzer */
export function playError() {
	const ac = getCtx();
	const now = ac.currentTime;
	tone(400, 0.15, now, 'sawtooth', 0.35);
	tone(200, 0.25, now + 0.15, 'sawtooth', 0.35);
}

/** Double mid-tone beep */
export function playWarning() {
	const ac = getCtx();
	const now = ac.currentTime;
	tone(660, 0.1, now);
	tone(660, 0.1, now + 0.18);
}
