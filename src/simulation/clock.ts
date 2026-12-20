// Use the timestamp supplied by requestAnimationFrame. The clock has no access to
// the document, wall time, audio device or renderer.
export const HZ = 60;
export const DT = 1/HZ;
export const MAX_STEPS = 12;

export class FixedClock {
  private last: number | undefined;
  private fraction = 0;
  dropped = 0;
  background = 0;
  interval = 0;
  private suspendedAt: number | undefined;

  restart(){
    this.last=this.suspendedAt=undefined;
    this.fraction=this.background=this.interval=this.dropped=0;
  }

  rebase() {
    this.suspendedAt ??= this.last;
    this.last = undefined;
  }

  frame(ms: number, step: () => void) {
    if (this.suspendedAt !== undefined) {
      this.background += Math.max(0, ms - this.suspendedAt) / 1000;
      this.suspendedAt = undefined;
    }
    this.interval = this.last === undefined ? 0 : Math.max(0, ms - this.last);
    this.last = ms;
    this.fraction += this.interval * HZ / 1000;
    const ticks = Math.floor(this.fraction + 1e-8);
    this.fraction = Math.max(0, this.fraction - ticks);
    this.dropped += Math.max(0, ticks - MAX_STEPS)*DT;
    for (let i = 0; i < Math.min(MAX_STEPS,ticks); i++) step();
    return this.fraction;
  }
}
