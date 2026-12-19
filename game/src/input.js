// Keyboard and mouse input. Keys are tracked as a set; the flight model reads a
// clean {throttle, pitch, roll, rudder, brake} each step. Mouse steers gently
// toward the pointer when held, so the game is flyable either way.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, down: false, seen: false };
    window.addEventListener('keydown', (e) => {
      const k = e.key.toLowerCase();
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
      if (!this.keys.has(k)) this.pressed.add(k);
      this.keys.add(k);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) / r.width;
      this.mouse.y = (e.clientY - r.top) / r.height;
      this.mouse.seen = true;
    });
    canvas.addEventListener('pointerdown', (e) => { this.mouse.down = true; this.pressed.add('click'); });
    window.addEventListener('pointerup', () => { this.mouse.down = false; });
  }
  has(...keys) { return keys.some((k) => this.keys.has(k)); }
  tapped(...keys) { return keys.some((k) => this.pressed.has(k)); }
  endFrame() { this.pressed.clear(); }
  flightControls() {
    let throttle = 0, pitch = 0, roll = 0, rudder = 0;
    if (this.has('w', 'shift')) throttle += 1;
    if (this.has('s', 'control')) throttle -= 1;
    if (this.has('arrowup')) pitch -= 1;          // stick forward: nose down
    if (this.has('arrowdown')) pitch += 1;        // stick back: nose up
    if (this.has('arrowleft', 'a')) roll -= 1;
    if (this.has('arrowright', 'd')) roll += 1;
    if (this.has('q')) rudder -= 1;
    if (this.has('e')) rudder += 1;
    if (this.mouse.down && this.mouse.seen) {
      roll += (this.mouse.x - 0.5) * 2.2;
      pitch += (this.mouse.y - 0.5) * 2.0;
    }
    const clamp1 = (v) => Math.max(-1, Math.min(1, v));
    return { throttle, pitch: clamp1(pitch), roll: clamp1(roll), rudder, brake: this.has('b') };
  }
}
