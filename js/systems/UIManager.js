/**
 * DYNAMO BOLOMETER - Complete UI, Menu, Tutorial, Settings & Campaign Flow (Phases 29 & 33)
 * Manages Intro, Main Title Screen, Level Select, Interactive Tutorial, Settings,
 * Achievements, Credits, Pause Menu, Level Complete, Game Over, Final Victory, and Touch Controls.
 */

import { ACHIEVEMENTS } from './ProgressionSystem.js';

export const UI_SCREENS = Object.freeze({
  NONE: 'NONE',
  INTRO: 'INTRO',
  TITLE: 'TITLE',
  LEVEL_SELECT: 'LEVEL_SELECT',
  HOW_TO_PLAY: 'HOW_TO_PLAY',
  OFFER_TUTORIAL: 'OFFER_TUTORIAL',
  TRAINING_COMPLETE: 'TRAINING_COMPLETE',
  ACHIEVEMENTS: 'ACHIEVEMENTS',
  SETTINGS: 'SETTINGS',
  CREDITS: 'CREDITS',
  PAUSE: 'PAUSE',
  LEVEL_COMPLETE: 'LEVEL_COMPLETE',
  GAME_OVER: 'GAME_OVER',
  VICTORY: 'VICTORY',
});

export class UIManager {
  constructor(deps) {
    this.deps = deps;
    this.overlay = document.getElementById('ui-overlay');
    this.touchControls = document.getElementById('touch-controls');
    this.currentScreen = UI_SCREENS.NONE;
    this._returnScreen = UI_SCREENS.TITLE;
    this._introTimer = null;
    this._confirmReset = false;
    this._tutorialStep = 0;

    this._bindTouchControls();
    this._bindMenuKeyboardNav();
    this.updateTouchVisibility();
  }

  _bindMenuKeyboardNav() {
    if (typeof window === 'undefined' || !this.overlay) return;
    window.addEventListener('keydown', (event) => {
      if (this.currentScreen === UI_SCREENS.NONE) return;
      const buttons = Array.from(this.overlay.querySelectorAll('button:not(:disabled)'));
      if (buttons.length === 0) return;

      if (event.code === 'ArrowDown' || event.code === 'ArrowRight') {
        event.preventDefault();
        const idx = buttons.indexOf(document.activeElement);
        const next = buttons[(idx + 1) % buttons.length];
        next?.focus({ preventScroll: true });
      } else if (event.code === 'ArrowUp' || event.code === 'ArrowLeft') {
        event.preventDefault();
        const idx = buttons.indexOf(document.activeElement);
        const prev = buttons[(idx - 1 + buttons.length) % buttons.length];
        prev?.focus({ preventScroll: true });
      } else if (event.code === 'Escape') {
        const backBtn = this.overlay.querySelector('[data-action="back"], [data-action="resume"], [data-action="skip-intro"]');
        if (backBtn && !backBtn.disabled) {
          event.preventDefault();
          backBtn.click();
        }
      }
    });
  }

  _playClick() {
    this.deps.audioSystem?.unlock?.();
    this.deps.audioSystem?.playClick?.();
  }

  showIntro() {
    this.showScreen(UI_SCREENS.INTRO);
    clearTimeout(this._introTimer);
    this._introTimer = setTimeout(() => {
      if (this.currentScreen === UI_SCREENS.INTRO) {
        this.showScreen(UI_SCREENS.TITLE);
      }
    }, 1800);
  }

  showScreen(screen, payload = null) {
    clearTimeout(this._introTimer);
    this.currentScreen = screen;
    this._confirmReset = false;

    if (!this.overlay) return;

    if (screen !== UI_SCREENS.NONE) {
      this._releaseAllTouchKeys();
    }

    if (screen === UI_SCREENS.NONE) {
      this.overlay.classList.add('is-hidden');
      this.overlay.innerHTML = '';
      this.updateTouchVisibility();
      return;
    }

    this.overlay.classList.remove('is-hidden');
    this.updateTouchVisibility();
    this.overlay.innerHTML = this._renderScreenHTML(screen, payload);
    this._attachScreenHandlers(screen, payload);
    const firstBtn = this.overlay.querySelector('button.btn-primary:not(:disabled)') || this.overlay.querySelector('button:not(:disabled)');
    firstBtn?.focus?.({ preventScroll: true });
  }

  getCurrentScreen() {
    return this.currentScreen;
  }

  updateTouchVisibility() {
    if (!this.touchControls) return;
    const settings = this.deps.saveSystem?.loadSettings?.() ?? { showMobileControls: 'AUTO' };
    const isPlaying = this.currentScreen === UI_SCREENS.NONE;
    const isTouchDevice = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0 || window.innerWidth <= 920);

    const shouldShow =
      isPlaying &&
      (settings.showMobileControls === 'ON' || (settings.showMobileControls === 'AUTO' && isTouchDevice));

    this.touchControls.classList.toggle('is-hidden', !shouldShow);
  }

  _releaseAllTouchKeys() {
    if (!this.touchControls || !this.deps.inputManager) return;
    this.touchControls.querySelectorAll('[data-key]').forEach((btn) => {
      const code = btn.getAttribute('data-key');
      if (code) this.deps.inputManager.setVirtualKey(code, false);
      btn.classList.remove('is-active');
    });
  }

  _bindTouchControls() {
    if (!this.touchControls) return;
    const input = this.deps.inputManager;
    if (!input) return;

    const buttons = this.touchControls.querySelectorAll('[data-key]');
    buttons.forEach((btn) => {
      const code = btn.getAttribute('data-key');
      const down = (e) => {
        e.preventDefault();
        btn.setPointerCapture?.(e.pointerId);
        this.deps.audioSystem?.unlock?.();
        input.setVirtualKey(code, true);
        btn.classList.add('is-active');
      };
      const up = (e) => {
        e.preventDefault();
        input.setVirtualKey(code, false);
        btn.classList.remove('is-active');
      };
      btn.addEventListener('pointerdown', down);
      btn.addEventListener('pointerup', up);
      btn.addEventListener('pointercancel', up);
      btn.addEventListener('lostpointercapture', up);
    });

    const pauseBtn = this.touchControls.querySelector('[data-action="pause"]');
    if (pauseBtn) {
      pauseBtn.addEventListener('click', (e) => {
        e.preventDefault();
        this.deps.onTogglePause?.();
      });
    }
  }

  _renderScreenHTML(screen, payload) {
    const lm = this.deps.levelManager;
    const prog = this.deps.progressionSystem;
    const saved = prog?.getSavedProgress?.() ?? { unlockedLevels: [1], completedLevels: [], bestRecords: {} };
    const settings = this.deps.saveSystem?.loadSettings?.() ?? {};

    switch (screen) {
      case UI_SCREENS.INTRO:
        return `
          <div class="menu-card intro-card">
            <div class="menu-tag">HYDROELECTRIC TURBINE FACILITY // UNIT 01</div>
            <h1 class="menu-title">DYNAMO BOLOMETER</h1>
            <p class="menu-subtitle">THE TURBINE HEAT DETECTION SIMULATION</p>
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="skip-intro">ENTER CONTROL ROOM</button>
            </div>
          </div>`;

      case UI_SCREENS.TITLE: {
        const hasContinue = saved.unlockedLevels.some((id) => id > 1) || saved.completedLevels.length > 0;
        const maxUnlocked = Math.max(1, ...saved.unlockedLevels);
        return `
          <div class="menu-card title-card">
            <div class="menu-tag">INDUSTRIAL SIMULATION // HARD</div>
            <h1 class="menu-title">DYNAMO BOLOMETER</h1>
            <p class="menu-subtitle">THE TURBINE HEAT DETECTION SIMULATION</p>
            <div class="menu-grid-actions">
              <button class="btn-industrial btn-primary" data-action="new-game">NEW GAME</button>
              <button class="btn-industrial" data-action="start-level-0">TRAINING (LEVEL 0)</button>
              <button class="btn-industrial" data-action="continue" ${hasContinue ? '' : 'disabled'}>CONTINUE (LVL ${maxUnlocked})</button>
              <button class="btn-industrial" data-action="level-select">LEVEL SELECTION</button>
              <button class="btn-industrial" data-action="how-to-play">HOW TO PLAY / TUTORIAL</button>
              <button class="btn-industrial" data-action="achievements">ACHIEVEMENTS (${prog?.getUnlockedAchievements?.().length ?? 0}/${ACHIEVEMENTS.length})</button>
              <button class="btn-industrial" data-action="settings">SETTINGS</button>
              <button class="btn-industrial" data-action="credits">CREDITS</button>
            </div>
          </div>`;
      }

      case UI_SCREENS.LEVEL_SELECT: {
        const levels = lm?.getAllLevels?.() ?? [];
        const trainingBadge = saved.tutorialCompleted ? 'CERTIFIED' : 'RECOMMENDED';
        const trainingRow = `
          <div class="level-row">
            <div class="level-meta">
              <div class="level-name">LEVEL 0: Training Simulation <span class="diff-pill diff-easy">Training</span></div>
              <div class="level-desc">2 Training Sources · ${trainingBadge}</div>
            </div>
            <button class="btn-industrial btn-sm" data-action="start-level-0">${saved.tutorialCompleted ? 'REPLAY' : 'LAUNCH'}</button>
          </div>`;
        const rows = levels.map((lvl) => {
          const unlocked = lm.isLevelUnlocked(lvl.id);
          const completed = lm.isLevelCompleted(lvl.id);
          const best = saved.bestRecords[lvl.id];
          const badge = completed ? `COMPLETED (${best?.rating ?? 'B'} · ${best?.timeSec ?? '--'}s)` : (unlocked ? 'UNLOCKED' : 'LOCKED');
          return `
            <div class="level-row ${unlocked ? '' : 'is-locked'}">
              <div class="level-meta">
                <div class="level-name">LEVEL ${lvl.id}: ${lvl.name} <span class="diff-pill diff-${lvl.difficulty.toLowerCase()}">${lvl.difficulty}</span></div>
                <div class="level-desc">${lvl.plannedHeatSourceCount} Heat Sources · ${badge}</div>
              </div>
              <button class="btn-industrial btn-sm" data-start-level="${lvl.id}" ${unlocked ? '' : 'disabled'}>${completed ? 'REPLAY' : 'LAUNCH'}</button>
            </div>`;
        }).join('');
        return `
          <div class="menu-card wide-card">
            <div class="menu-tag">TURBINE PIT CAMPAIGN</div>
            <h2 class="menu-heading">SELECT CHAMBER</h2>
            <div class="level-list">${trainingRow}${rows}</div>
            <div class="menu-actions"><button class="btn-industrial" data-action="back">BACK</button></div>
          </div>`;
      }

      case UI_SCREENS.HOW_TO_PLAY: {
        const steps = [
          ['1. FLYWHEEL & COIL OUTPUT', 'Hold [E] to spin up the flywheel and [Q] to brake. Higher RPM increases bolometer coil output (needed to detect and scan heat).'],
          ['2. SENSOR AIMING & REPOSITIONING', 'Rotate the bolometer barrel with [J] / [L] and slide the carriage along the rail with [U] / [O]. Move the technician with [A] / [D].'],
          ['3. SPOTLIGHT & THERMAL DETECTION', 'The spotlight cone illuminates the dark chamber. Watch the Thermal Signal bar and listen for detection pings when aimed near a hidden heat source.'],
          ['4. SCANNING & LIVE THERMAL MAP', 'Hold [SPACE] while aligned with a detected source to scan to 100% capture. Press [M] anytime to inspect your Thermal Diagnostic Map.'],
          ['5. BACKSPIN TORQUE & RECOVERY', 'High RPM & heavy loads trigger Backspin Torque Spikes that shake your sensor. Hold [R] to stabilize or lower RPM with [Q] before overload!'],
        ];
        return `
          <div class="menu-card wide-card">
            <div class="menu-tag">OPERATOR TRAINING MANUAL</div>
            <h2 class="menu-heading">HOW TO PLAY</h2>
            <div class="tutorial-list">
              ${steps.map(([title, body]) => `<div class="tutorial-item"><h3>${title}</h3><p>${body}</p></div>`).join('')}
              <div class="tutorial-item"><h3>TOUCH &amp; MOBILE CONTROLS</h3><p>On touch devices, use the on-screen TECH ◀/▶, RAIL ◀/▶, AIM ↺/↻, RPM −/+, SCAN, STAB, and MAP buttons.</p></div>
            </div>
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="start-level-0">START LEVEL 0 – TRAINING SIMULATION</button>
              <button class="btn-industrial" data-action="back">BACK</button>
            </div>
          </div>`;
      }

      case UI_SCREENS.OFFER_TUTORIAL:
        return `
          <div class="menu-card">
            <div class="menu-tag">OPERATOR CERTIFICATION RECOMMENDED</div>
            <h2 class="menu-heading">START TRAINING SIMULATION?</h2>
            <p class="menu-subtitle">New operators are encouraged to complete Level 0 (Interactive Guided Training Simulation) before entering Level 1.</p>
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="start-level-0">START LEVEL 0 – TRAINING SIMULATION</button>
              <button class="btn-industrial" data-action="confirm-new-game">SKIP TO LEVEL 1</button>
              <button class="btn-industrial" data-action="main-menu">BACK</button>
            </div>
          </div>`;

      case UI_SCREENS.TRAINING_COMPLETE: {
        const stats = payload || {};
        const elapsed = Number.isFinite(stats.elapsedSeconds) ? stats.elapsedSeconds.toFixed(1) : '0.0';
        const statusLabel = stats.skippedSteps > 0 ? `COMPLETED (${stats.skippedSteps} STEP(S) SKIPPED)` : 'CERTIFIED (ALL STEPS COMPLETED)';
        return `
          <div class="menu-card wide-card">
            <div class="menu-tag">LEVEL 0 · OPERATOR TRAINING</div>
            <h2 class="menu-heading">TRAINING COMPLETED</h2>
            <p class="menu-subtitle">You are ready to operate the Flywheel-Coil Bolometer in live hydroelectric turbine chambers.</p>
            <div class="stat-summary">
              <div><span>Training Status</span><strong>${statusLabel}</strong></div>
              <div><span>Steps Completed</span><strong>${stats.completedSteps ?? 0} / ${stats.totalSteps ?? 17}</strong></div>
              <div><span>Training Sources Mapped</span><strong>${stats.capturedCount ?? 0} / ${stats.totalSources ?? 2}</strong></div>
              <div><span>Training Time</span><strong>${elapsed}s</strong></div>
            </div>
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="confirm-new-game">START LEVEL 1 – GUIDED STARTER STAGE</button>
              <button class="btn-industrial" data-action="start-level-0">REPLAY TRAINING</button>
              <button class="btn-industrial" data-action="main-menu">MAIN MENU</button>
            </div>
          </div>`;
      }

      case UI_SCREENS.ACHIEVEMENTS: {
        const unlockedIds = new Set((prog?.getUnlockedAchievements?.() ?? []).map((a) => a.id));
        const items = ACHIEVEMENTS.map((a) => {
          const ok = unlockedIds.has(a.id);
          return `
            <div class="ach-row ${ok ? 'is-unlocked' : ''}">
              <div>
                <div class="ach-name">${ok ? '★ ' : '○ '}${a.name}</div>
                <div class="ach-desc">${a.desc}</div>
              </div>
              <span class="ach-status">${ok ? 'UNLOCKED' : 'LOCKED'}</span>
            </div>`;
        }).join('');
        return `
          <div class="menu-card wide-card">
            <div class="menu-tag">OPERATOR SERVICE RECORD</div>
            <h2 class="menu-heading">ACHIEVEMENTS</h2>
            <div class="ach-list">${items}</div>
            <div class="menu-actions"><button class="btn-industrial" data-action="back">BACK</button></div>
          </div>`;
      }

      case UI_SCREENS.SETTINGS:
        return `
          <div class="menu-card wide-card">
            <div class="menu-tag">SYSTEM CONFIGURATION</div>
            <h2 class="menu-heading">SETTINGS</h2>
            <div class="settings-grid">
              <label class="setting-row"><span>Master Volume</span><input type="range" min="0" max="1" step="0.05" value="${settings.masterVolume ?? 0.7}" data-setting="masterVolume"></label>
              <label class="setting-row"><span>Music / Ambience</span><input type="range" min="0" max="1" step="0.05" value="${settings.musicVolume ?? 0.45}" data-setting="musicVolume"></label>
              <label class="setting-row"><span>SFX Volume</span><input type="range" min="0" max="1" step="0.05" value="${settings.sfxVolume ?? 0.8}" data-setting="sfxVolume"></label>
              <label class="setting-row"><span>Mute Audio</span><input type="checkbox" ${settings.muted ? 'checked' : ''} data-setting="muted"></label>
              <label class="setting-row"><span>Touch Controls</span>
                <select data-setting="showMobileControls">
                  <option value="AUTO" ${settings.showMobileControls === 'AUTO' ? 'selected' : ''}>Auto (Touch/Small)</option>
                  <option value="ON" ${settings.showMobileControls === 'ON' ? 'selected' : ''}>Always Show</option>
                  <option value="OFF" ${settings.showMobileControls === 'OFF' ? 'selected' : ''}>Hide</option>
                </select>
              </label>
            </div>
            <div class="menu-actions">
              <button class="btn-industrial" data-action="toggle-fullscreen">TOGGLE FULLSCREEN</button>
              <button class="btn-industrial" data-action="reset-settings">RESET SETTINGS</button>
              <button class="btn-industrial btn-danger" data-action="reset-progress">${this._confirmReset ? 'CONFIRM WIPE PROGRESS?' : 'RESET PROGRESS'}</button>
              <button class="btn-industrial btn-primary" data-action="back">BACK</button>
            </div>
          </div>`;

      case UI_SCREENS.CREDITS:
        return `
          <div class="menu-card">
            <div class="menu-tag">DYNAMO BOLOMETER</div>
            <h2 class="menu-heading">CREDITS</h2>
            <p class="credits-copy">
              <strong>DYNAMO BOLOMETER</strong><br>
              Hydroelectric Turbine Pit Thermal Simulation<br><br>
              Engineered in Vanilla ES6+ JavaScript &amp; HTML5 Canvas<br>
              Procedural Web Audio Synthesizer · Offline PWA Ready
            </p>
            <div class="menu-actions"><button class="btn-industrial" data-action="back">BACK</button></div>
          </div>`;

      case UI_SCREENS.PAUSE:
        return `
          <div class="menu-card">
            <div class="menu-tag">SIMULATION SUSPENDED</div>
            <h2 class="menu-heading">PAUSED</h2>
            <div class="menu-grid-actions">
              <button class="btn-industrial btn-primary" data-action="resume">RESUME</button>
              <button class="btn-industrial" data-action="restart-level">RESTART LEVEL</button>
              <button class="btn-industrial" data-action="settings-from-pause">SETTINGS</button>
              <button class="btn-industrial" data-action="how-to-play-from-pause">HOW TO PLAY</button>
              <button class="btn-industrial btn-danger" data-action="main-menu">RETURN TO MAIN MENU</button>
            </div>
          </div>`;

      case UI_SCREENS.LEVEL_COMPLETE: {
        const evalData = payload || {};
        const achs = (evalData.newlyUnlockedAchievements || []).map((a) => `★ ${a.name}`).join('  |  ');
        return `
          <div class="menu-card">
            <div class="menu-tag">CHAMBER MAPPING COMPLETE</div>
            <h2 class="menu-heading">LEVEL ${evalData.levelId} CLEARED</h2>
            <div class="stat-summary">
              <div><span>Sources Mapped</span><strong>${evalData.capturedCount} / ${evalData.totalCount} (100%)</strong></div>
              <div><span>Completion Time</span><strong>${evalData.timeSec}s</strong></div>
              <div><span>Peak Torque</span><strong>${evalData.peakTorque}%</strong></div>
              <div><span>Rating</span><strong class="rating-badge">${evalData.rating}</strong></div>
            </div>
            ${achs ? `<div class="ach-banner">UNLOCKED: ${achs}</div>` : ''}
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="next-level">NEXT CHAMBER</button>
              <button class="btn-industrial" data-action="restart-level">REPLAY</button>
              <button class="btn-industrial" data-action="main-menu">MAIN MENU</button>
            </div>
          </div>`;
      }

      case UI_SCREENS.GAME_OVER:
        return `
          <div class="menu-card">
            <div class="menu-tag danger-tag">CRITICAL MECHANICAL FAILURE</div>
            <h2 class="menu-heading">BACKSPIN TORQUE OVERLOAD</h2>
            <p class="menu-subtitle">Sustained critical backspin torque damaged the bolometer assembly. Lower flywheel RPM with [Q] or hold [R] to stabilize during spikes.</p>
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="restart-level">RESTART CHAMBER</button>
              <button class="btn-industrial" data-action="main-menu">MAIN MENU</button>
            </div>
          </div>`;

      case UI_SCREENS.VICTORY: {
        const evalData = payload || {};
        const unlocked = prog?.getUnlockedAchievements?.() ?? [];
        const bestTimes = [1, 2, 3, 4, 5].reduce((acc, id) => acc + (saved.bestRecords?.[id]?.timeSec ?? 0), 0);
        const totalTimeLabel = bestTimes > 0 ? `${Math.round(bestTimes * 10) / 10}s` : `${evalData.timeSec ?? '--'}s`;
        return `
          <div class="menu-card wide-card">
            <div class="menu-tag">ALL FIVE TURBINE CHAMBERS MAPPED</div>
            <h1 class="menu-title">CAMPAIGN COMPLETED</h1>
            <p class="menu-subtitle">You have mastered the Flywheel-Coil Bolometer and mapped all 20 hidden thermal sources across the hydroelectric facility.</p>
            <div class="stat-summary">
              <div><span>Final Level Rating</span><strong class="rating-badge">${evalData.rating ?? 'A'}</strong></div>
              <div><span>Total Sources Mapped</span><strong>20 / 20</strong></div>
              <div><span>Total Campaign Time</span><strong>${totalTimeLabel}</strong></div>
              <div><span>Achievements Earned</span><strong>${unlocked.length} / ${ACHIEVEMENTS.length}</strong></div>
            </div>
            <div class="menu-actions">
              <button class="btn-industrial btn-primary" data-action="new-game">REPLAY CAMPAIGN</button>
              <button class="btn-industrial" data-action="credits">CREDITS</button>
              <button class="btn-industrial" data-action="main-menu">MAIN MENU</button>
            </div>
          </div>`;
      }

      default:
        return '';
    }
  }

  _attachScreenHandlers(screen) {
    this.overlay.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        this._playClick();
        const action = btn.getAttribute('data-action');
        const levelId = btn.getAttribute('data-start-level');

        if (levelId) {
          this.deps.onStartLevel?.(Number(levelId));
          return;
        }

        switch (action) {
          case 'skip-intro':
            this.showScreen(UI_SCREENS.TITLE);
            break;
          case 'new-game': {
            const saved = this.deps.progressionSystem?.getSavedProgress?.();
            if (!saved?.tutorialCompleted) {
              this.showScreen(UI_SCREENS.OFFER_TUTORIAL);
            } else {
              this.deps.onStartLevel?.(1);
            }
            break;
          }
          case 'confirm-new-game':
            this.deps.onStartLevel?.(1);
            break;
          case 'start-level-0':
          case 'start-tutorial':
            this.deps.onStartLevel?.(0);
            break;
          case 'continue': {
            const saved = this.deps.progressionSystem?.getSavedProgress?.();
            const target = Math.max(1, ...(saved?.unlockedLevels ?? [1]));
            this.deps.onStartLevel?.(target);
            break;
          }
          case 'level-select':
            this._returnScreen = UI_SCREENS.TITLE;
            this.showScreen(UI_SCREENS.LEVEL_SELECT);
            break;
          case 'how-to-play':
            this._returnScreen = UI_SCREENS.TITLE;
            this.showScreen(UI_SCREENS.HOW_TO_PLAY);
            break;
          case 'how-to-play-from-pause':
            this._returnScreen = UI_SCREENS.PAUSE;
            this.showScreen(UI_SCREENS.HOW_TO_PLAY);
            break;
          case 'achievements':
            this._returnScreen = UI_SCREENS.TITLE;
            this.showScreen(UI_SCREENS.ACHIEVEMENTS);
            break;
          case 'settings':
            this._returnScreen = UI_SCREENS.TITLE;
            this.showScreen(UI_SCREENS.SETTINGS);
            break;
          case 'settings-from-pause':
            this._returnScreen = UI_SCREENS.PAUSE;
            this.showScreen(UI_SCREENS.SETTINGS);
            break;
          case 'credits':
            this._returnScreen = UI_SCREENS.TITLE;
            this.showScreen(UI_SCREENS.CREDITS);
            break;
          case 'back':
            this.showScreen(this._returnScreen || UI_SCREENS.TITLE);
            break;
          case 'resume':
            this.deps.onResume?.();
            break;
          case 'restart-level':
            this.deps.onRestartLevel?.();
            break;
          case 'next-level':
            this.deps.onNextLevel?.();
            break;
          case 'main-menu':
            this.deps.onReturnToMenu?.();
            break;
          case 'toggle-fullscreen':
            if (document.fullscreenElement) {
              document.exitFullscreen?.().catch(() => {});
            } else {
              document.documentElement.requestFullscreen?.().catch(() => {});
            }
            break;
          case 'reset-settings': {
            const clean = this.deps.saveSystem.resetSettings();
            this.deps.audioSystem?.setSettings?.(clean);
            this.updateTouchVisibility();
            this.showScreen(UI_SCREENS.SETTINGS);
            break;
          }
          case 'reset-progress':
            if (!this._confirmReset) {
              this._confirmReset = true;
              this.showScreen(UI_SCREENS.SETTINGS);
            } else {
              this.deps.onResetAllProgress?.();
              this.showScreen(UI_SCREENS.SETTINGS);
            }
            break;
        }
      });
    });

    this.overlay.querySelectorAll('[data-setting]').forEach((el) => {
      el.addEventListener('change', () => {
        const key = el.getAttribute('data-setting');
        const settings = this.deps.saveSystem.loadSettings();
        if (el.type === 'checkbox') {
          settings[key] = el.checked;
        } else if (el.type === 'range') {
          settings[key] = parseFloat(el.value);
        } else {
          settings[key] = el.value;
        }
        this.deps.saveSystem.saveSettings(settings);
        this.deps.audioSystem?.setSettings?.(settings);
        this.updateTouchVisibility();
      });
    });
  }
}

