// One value on a spring, in Apple's terms: `response` is about how long it takes, in seconds; `damping` 1 never
// overshoots, less does. Solved exactly, so any frame time is stable, and a new target keeps the velocity.

export class Spring {
  constructor({ response = 0.4, damping = 1, value = 0 } = {}) {
    this.response = response;
    this.damping = damping;
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }

  step(dt) {
    const omega = (2 * Math.PI) / this.response;
    const offset = this.value - this.target;
    if (this.damping >= 1) {
      const slope = this.velocity + omega * offset;
      const decay = Math.exp(-omega * dt);
      this.value = this.target + (offset + slope * dt) * decay;
      this.velocity = (slope - omega * (offset + slope * dt)) * decay;
    } else {
      const zeta = this.damping;
      const ringing = omega * Math.sqrt(1 - zeta * zeta);
      const decay = Math.exp(-zeta * omega * dt);
      const [cos, sin] = [Math.cos(ringing * dt), Math.sin(ringing * dt)];
      const b = (this.velocity + zeta * omega * offset) / ringing;
      this.value = this.target + decay * (offset * cos + b * sin);
      this.velocity = decay * ((b * ringing - zeta * omega * offset) * cos - (offset * ringing + zeta * omega * b) * sin);
    }
    return this.value;
  }

  /** Whether it has arrived, to within `precision` units. */
  resting(precision = 0.001) {
    return Math.abs(this.value - this.target) < precision && Math.abs(this.velocity) < precision * 20;
  }

  jump(value) {
    this.value = value;
    this.target = value;
    this.velocity = 0;
  }
}

/** The same spring as a CSS linear() easing, with the time it takes to settle, for Web Animations. */
export function springEasing({ response = 0.4, damping = 1 } = {}) {
  const spring = new Spring({ response, damping });
  spring.target = 1;
  const points = [];
  const dt = response / 40;
  let quiet = 0;
  while (quiet < 6 && points.length < 400) {
    points.push(spring.value);
    spring.step(dt);
    quiet = Math.abs(spring.value - 1) < 0.0015 ? quiet + 1 : 0;
  }
  return { easing: `linear(${points.map((v) => v.toFixed(4)).join(', ')}, 1)`, duration: points.length * dt * 1000 };
}
