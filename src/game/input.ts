import type { PlayerInput, PlayerState } from './types';

export class InputManager {
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchHeal = false;

  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyBaseEl!: HTMLElement;
  private joyKnobEl!: HTMLElement;
  private potionCountEl!: HTMLElement;

  private forceTouch = false;
  private isTouchDevice = false;

  constructor(private touchLayer: HTMLElement) {
    this.isTouchDevice =
      typeof window !== 'undefined' &&
      ('ontouchstart' in window || navigator.maxTouchPoints > 0);
    this.setupKeyboard();
    this.buildTouchControls();
    this.updateTouchVisibility(false);
  }

  public setForceTouch(force: boolean): void {
    this.forceTouch = force;
  }

  public updateTouchVisibility(inGame: boolean): void {
    const show = inGame && (this.isTouchDevice || this.forceTouch);
    this.touchLayer.classList.toggle('hidden', !show);
    if (!show) {
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.touchHeal = false;
      this.joyPointerId = null;
    }
  }

  public updateButtonVisuals(player: PlayerState | undefined): void {
    if (!player) return;
    if (this.potionCountEl) {
      this.potionCountEl.textContent = String(player.potions);
    }
  }

  public getInput(): PlayerInput {
    let kx = 0;
    let ky = 0;
    if (this.keys.has('KeyA') || this.keys.has('ArrowLeft')) kx -= 1;
    if (this.keys.has('KeyD') || this.keys.has('ArrowRight')) kx += 1;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) ky -= 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) ky += 1;

    const moveX = Math.abs(this.touchMoveX) > 0.05 ? this.touchMoveX : kx;
    const moveY = Math.abs(this.touchMoveY) > 0.05 ? this.touchMoveY : ky;

    return {
      moveX,
      moveY,
      heal:
        this.touchHeal ||
        this.keys.has('Space') ||
        this.keys.has('KeyE') ||
        this.keys.has('KeyQ') ||
        this.keys.has('KeyH')
    };
  }

  private setupKeyboard(): void {
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
    });
  }

  private buildTouchControls(): void {
    // 攻撃＆スキルは完全オート、回避もなしのため右下はやくそうボタン1つのみ！
    this.touchLayer.innerHTML = `
      <div class="touch-zone-left">
        <div class="joy-base hidden">
          <div class="joy-knob"></div>
        </div>
        <div class="joy-hint">ドラッグで移動</div>
      </div>
      <div class="touch-zone-right">
        <button type="button" class="tbtn tbtn-heal-single" data-btn="heal">
          <span class="tbtn-label">やくそう</span>
          <span class="tbtn-badge" id="touch-potion-count">2</span>
        </button>
      </div>
    `;

    const leftZone = this.touchLayer.querySelector('.touch-zone-left') as HTMLElement;
    this.joyBaseEl = this.touchLayer.querySelector('.joy-base') as HTMLElement;
    this.joyKnobEl = this.touchLayer.querySelector('.joy-knob') as HTMLElement;
    this.potionCountEl = this.touchLayer.querySelector('#touch-potion-count') as HTMLElement;

    const maxR = 46;

    leftZone.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      this.joyPointerId = e.pointerId;
      leftZone.setPointerCapture(e.pointerId);
      this.joyOriginX = e.clientX;
      this.joyOriginY = e.clientY;
      this.joyBaseEl.style.left = `${e.clientX}px`;
      this.joyBaseEl.style.top = `${e.clientY}px`;
      this.joyBaseEl.classList.remove('hidden');
      this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
      this.touchMoveX = 0;
      this.touchMoveY = 0;
    });

    leftZone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.joyOriginX;
      const dy = e.clientY - this.joyOriginY;
      const dist = Math.hypot(dx, dy);
      const clamped = Math.min(maxR, dist);
      const ang = Math.atan2(dy, dx);
      const kx = dist > 0 ? Math.cos(ang) * clamped : 0;
      const ky = dist > 0 ? Math.sin(ang) * clamped : 0;

      this.joyKnobEl.style.transform = `translate(calc(-50% + ${kx}px), calc(-50% + ${ky}px))`;
      this.touchMoveX = dist > 8 ? kx / maxR : 0;
      this.touchMoveY = dist > 8 ? ky / maxR : 0;
    });

    const releaseJoy = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      this.joyPointerId = null;
      this.touchMoveX = 0;
      this.touchMoveY = 0;
      this.joyBaseEl.classList.add('hidden');
    };
    leftZone.addEventListener('pointerup', releaseJoy);
    leftZone.addEventListener('pointercancel', releaseJoy);

    const healBtn = this.touchLayer.querySelector('[data-btn="heal"]') as HTMLElement;
    healBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      healBtn.setPointerCapture(e.pointerId);
      healBtn.classList.add('pressed');
      this.touchHeal = true;
    });
    const off = (e: PointerEvent) => {
      e.preventDefault();
      healBtn.classList.remove('pressed');
      this.touchHeal = false;
    };
    healBtn.addEventListener('pointerup', off);
    healBtn.addEventListener('pointercancel', off);
  }
}
