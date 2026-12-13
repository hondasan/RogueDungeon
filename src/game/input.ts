import type { PlayerInput, PlayerState } from './types';

export class InputManager {
  private keys = new Set<string>();
  private touchMoveX = 0;
  private touchMoveY = 0;
  private touchAttack = false;
  private touchSkill = false;
  private touchDash = false;
  private touchHeal = false;

  private joyPointerId: number | null = null;
  private joyOriginX = 0;
  private joyOriginY = 0;
  private joyBaseEl!: HTMLElement;
  private joyKnobEl!: HTMLElement;

  private skillBtnEl!: HTMLElement;
  private skillCdEl!: HTMLElement;
  private dashCdEl!: HTMLElement;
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
      this.touchAttack = false;
      this.touchSkill = false;
      this.touchDash = false;
      this.touchHeal = false;
      this.joyPointerId = null;
    }
  }

  public updateButtonVisuals(player: PlayerState | undefined): void {
    if (!player) return;
    if (this.skillCdEl) {
      if (player.skillTimer > 0) {
        this.skillCdEl.textContent = player.skillTimer.toFixed(1);
        this.skillBtnEl.classList.add('on-cooldown');
      } else {
        this.skillCdEl.textContent = '';
        this.skillBtnEl.classList.remove('on-cooldown');
      }
    }
    if (this.dashCdEl) {
      this.dashCdEl.textContent = player.dashCooldown > 0 ? player.dashCooldown.toFixed(1) : '';
    }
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
      attack:
        this.touchAttack ||
        this.keys.has('KeyJ') ||
        this.keys.has('KeyZ') ||
        this.keys.has('Space'),
      skill:
        this.touchSkill ||
        this.keys.has('KeyK') ||
        this.keys.has('KeyX') ||
        this.keys.has('ShiftLeft') ||
        this.keys.has('ShiftRight'),
      dash: this.touchDash || this.keys.has('KeyL') || this.keys.has('KeyC'),
      heal:
        this.touchHeal ||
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
    this.touchLayer.innerHTML = `
      <div class="touch-zone-left">
        <div class="joy-base hidden">
          <div class="joy-knob"></div>
        </div>
        <div class="joy-hint">ドラッグで移動</div>
      </div>
      <div class="touch-zone-right">
        <button type="button" class="tbtn tbtn-heal" data-btn="heal">
          <span class="tbtn-label">回復</span>
          <span class="tbtn-badge" id="touch-potion-count">2</span>
        </button>
        <button type="button" class="tbtn tbtn-dash" data-btn="dash">
          <span class="tbtn-label">回避</span>
          <span class="tbtn-cd" id="touch-dash-cd"></span>
        </button>
        <button type="button" class="tbtn tbtn-skill" data-btn="skill">
          <span class="tbtn-label">スキル</span>
          <span class="tbtn-cd" id="touch-skill-cd"></span>
        </button>
        <button type="button" class="tbtn tbtn-attack" data-btn="attack">
          <span class="tbtn-label">こうげき</span>
        </button>
      </div>
    `;

    const leftZone = this.touchLayer.querySelector('.touch-zone-left') as HTMLElement;
    this.joyBaseEl = this.touchLayer.querySelector('.joy-base') as HTMLElement;
    this.joyKnobEl = this.touchLayer.querySelector('.joy-knob') as HTMLElement;
    this.skillBtnEl = this.touchLayer.querySelector('[data-btn="skill"]') as HTMLElement;
    this.skillCdEl = this.touchLayer.querySelector('#touch-skill-cd') as HTMLElement;
    this.dashCdEl = this.touchLayer.querySelector('#touch-dash-cd') as HTMLElement;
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

    const bindActionBtn = (
      selector: string,
      setter: (active: boolean) => void
    ) => {
      const btn = this.touchLayer.querySelector(selector) as HTMLElement;
      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        btn.classList.add('pressed');
        setter(true);
      });
      const off = (e: PointerEvent) => {
        e.preventDefault();
        btn.classList.remove('pressed');
        setter(false);
      };
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
    };

    bindActionBtn('[data-btn="attack"]', (v) => (this.touchAttack = v));
    bindActionBtn('[data-btn="skill"]', (v) => (this.touchSkill = v));
    bindActionBtn('[data-btn="dash"]', (v) => (this.touchDash = v));
    bindActionBtn('[data-btn="heal"]', (v) => (this.touchHeal = v));
  }
}
