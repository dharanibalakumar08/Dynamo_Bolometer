/**
 * DYNAMO BOLOMETER - Interactive Guided Training System (Phase 36)
 * Implements Level 0 ("TRAINING SIMULATION") as an intelligent in-game instructor:
 * explains each control, highlights relevant keyboard & touch controls, verifies real
 * gameplay system state changes (never advances on unrelated keys), confirms success,
 * and tracks completion/skipped state independently of Levels 1-5.
 */

const KEY_LABELS = Object.freeze({
  KeyA: 'A',
  ArrowLeft: '←',
  KeyD: 'D',
  ArrowRight: '→',
  KeyE: 'E',
  BracketRight: ']',
  KeyQ: 'Q',
  BracketLeft: '[',
  KeyJ: 'J',
  KeyL: 'L',
  KeyU: 'U',
  KeyO: 'O',
  Space: 'SPACE',
  KeyM: 'M',
  KeyR: 'R',
  KeyH: 'H',
});

export class TutorialManager {
  /**
   * @param {object} systems
   * @param {{
   *   onComplete?: (stats: object) => void,
   *   onPauseToggle?: () => void,
   *   onExitToMenu?: () => void,
   *   onRestart?: () => void
   * }} [callbacks]
   */
  constructor(systems, callbacks = {}) {
    this.systems = systems;
    this.callbacks = callbacks;

    this._active = false;
    this._completed = false;
    this._steps = this._buildSteps();
    this._stepIndex = 0;
    this._stepState = {};
    this._stepElapsed = 0;
    this._confirmTimer = 0;
    this._confirmMessage = '';
    this._totalElapsed = 0;
    this._skippedSteps = new Set();
    this._completedSteps = new Set();

    this._panelEl = null;
    this._stepCounterEl = null;
    this._lessonTitleEl = null;
    this._promptEl = null;
    this._hintEl = null;
    this._statusEl = null;
    this._keysEl = null;
    this._progressFillEl = null;
    this._skipBtn = null;
    this._restartBtn = null;
    this._pauseBtn = null;
    this._exitBtn = null;

    this._lastRenderedSignature = '';
  }

  _buildSteps() {
    return [
      {
        id: 'move_left',
        lesson: 'Lesson 1A · Technician Movement',
        title: 'Move Left Across the Floor',
        prompt: 'Walk the technician left across the training bay floor using A or Left Arrow.',
        hint: 'Hold A or ← until the technician moves left.',
        highlightKeys: ['KeyA', 'ArrowLeft'],
        confirmText: 'Left movement confirmed.',
        onEnter: (s) => ({ startX: s.technician.getPosition().x }),
        check: (s, st) => s.technician.getPosition().x <= st.startX - 24,
        progress: (s, st) => Math.min(1, Math.max(0, (st.startX - s.technician.getPosition().x) / 24)),
      },
      {
        id: 'move_right',
        lesson: 'Lesson 1B · Technician Movement',
        title: 'Move Right Across the Floor',
        prompt: 'Now walk the technician right using D or Right Arrow.',
        hint: 'Hold D or → to reposition right.',
        highlightKeys: ['KeyD', 'ArrowRight'],
        confirmText: 'Right movement confirmed.',
        onEnter: (s) => ({ startX: s.technician.getPosition().x }),
        check: (s, st) => s.technician.getPosition().x >= st.startX + 24,
        progress: (s, st) => Math.min(1, Math.max(0, (s.technician.getPosition().x - st.startX) / 24)),
      },
      {
        id: 'flywheel_accel',
        lesson: 'Lesson 2A · Flywheel Power',
        title: 'Accelerate the Flywheel',
        prompt: 'Spin up the dynamo flywheel to generate coil power. Hold E to accelerate.',
        hint: 'Hold E (or ]) until RPM rises by +250 RPM.',
        highlightKeys: ['KeyE', 'BracketRight'],
        confirmText: 'Flywheel acceleration confirmed.',
        onEnter: (s) => ({ startRpm: s.flywheel.getRPM() }),
        check: (s, st) => s.flywheel.getRPM() >= st.startRpm + 250,
        progress: (s, st) => Math.min(1, Math.max(0, (s.flywheel.getRPM() - st.startRpm) / 250)),
      },
      {
        id: 'flywheel_decel',
        lesson: 'Lesson 2B · Flywheel Power',
        title: 'Decelerate the Flywheel',
        prompt: 'Controlled braking prevents excess torque. Hold Q to slow the flywheel down.',
        hint: 'Hold Q (or [) to reduce flywheel RPM.',
        highlightKeys: ['KeyQ', 'BracketLeft'],
        confirmText: 'Flywheel deceleration confirmed.',
        onEnter: (s) => ({ peakRpm: s.flywheel.getRPM() }),
        check: (s, st) => s.flywheel.getRPM() <= Math.max(40, st.peakRpm - 160),
        progress: (s, st) => {
          const drop = st.peakRpm - s.flywheel.getRPM();
          const target = Math.max(60, Math.min(160, st.peakRpm - 40));
          return Math.min(1, Math.max(0, drop / target));
        },
      },
      {
        id: 'bolometer_output',
        lesson: 'Lesson 3 · Bolometer Output',
        title: 'Reach Operating Coil Power',
        prompt: 'The bolometer needs flywheel power to detect heat. Hold E until coil output reaches 30%.',
        hint: 'Watch the BOLOMETER OUTPUT bar reach ≥ 30%.',
        highlightKeys: ['KeyE'],
        confirmText: 'Bolometer coil output online.',
        onEnter: () => ({}),
        check: (s) => (s.bolometerDriveSystem.getState().coilOutput ?? 0) >= 0.30,
        progress: (s) => Math.min(1, (s.bolometerDriveSystem.getState().coilOutput ?? 0) / 0.30),
      },
      {
        id: 'sensor_rotate_ccw',
        lesson: 'Lesson 4A · Sensor Aiming',
        title: 'Rotate Sensor Counter-Clockwise',
        prompt: 'Aim the bolometer sensor dish counter-clockwise using J.',
        hint: 'Hold J to sweep the sensor dish left / upward.',
        highlightKeys: ['KeyJ'],
        confirmText: 'Counter-clockwise sensor rotation confirmed.',
        onEnter: (s) => ({ startAngle: s.bolometer.getOrientation() }),
        check: (s, st) => s.bolometer.getOrientation() <= st.startAngle - 0.16,
        progress: (s, st) => Math.min(1, Math.max(0, (st.startAngle - s.bolometer.getOrientation()) / 0.16)),
      },
      {
        id: 'sensor_rotate_cw',
        lesson: 'Lesson 4B · Sensor Aiming',
        title: 'Rotate Sensor Clockwise',
        prompt: 'Now aim the bolometer sensor dish clockwise using L.',
        hint: 'Hold L to sweep the sensor dish right / downward.',
        highlightKeys: ['KeyL'],
        confirmText: 'Clockwise sensor rotation confirmed.',
        onEnter: (s) => ({ startAngle: s.bolometer.getOrientation() }),
        check: (s, st) => s.bolometer.getOrientation() >= st.startAngle + 0.16,
        progress: (s, st) => Math.min(1, Math.max(0, (s.bolometer.getOrientation() - st.startAngle) / 0.16)),
      },
      {
        id: 'sensor_reposition_left',
        lesson: 'Lesson 5A · Carriage Repositioning',
        title: 'Slide Bolometer Carriage Left',
        prompt: 'Slide the mounted bolometer carriage left along its rail using U.',
        hint: 'Hold U to shift the bolometer carriage left.',
        highlightKeys: ['KeyU'],
        confirmText: 'Left carriage shift confirmed.',
        onEnter: (s) => ({ startX: s.bolometer.getPosition().x }),
        check: (s, st) => s.bolometer.getPosition().x <= st.startX - 18,
        progress: (s, st) => Math.min(1, Math.max(0, (st.startX - s.bolometer.getPosition().x) / 18)),
      },
      {
        id: 'sensor_reposition_right',
        lesson: 'Lesson 5B · Carriage Repositioning',
        title: 'Slide Bolometer Carriage Right',
        prompt: 'Slide the bolometer carriage right along its rail using O.',
        hint: 'Hold O to shift the bolometer carriage right.',
        highlightKeys: ['KeyO'],
        confirmText: 'Right carriage shift confirmed.',
        onEnter: (s) => ({ startX: s.bolometer.getPosition().x }),
        check: (s, st) => s.bolometer.getPosition().x >= st.startX + 18,
        progress: (s, st) => Math.min(1, Math.max(0, (s.bolometer.getPosition().x - st.startX) / 18)),
      },
      {
        id: 'spotlight_orientation',
        lesson: 'Lesson 6 · Spotlight Cone',
        title: 'Sweep the Spotlight Cone',
        prompt: 'Your visibility cone follows the bolometer aim. Sweep the spotlight across the chamber with J or L.',
        hint: 'Rotate with J or L to illuminate a new sector.',
        highlightKeys: ['KeyJ', 'KeyL'],
        confirmText: 'Spotlight cone alignment confirmed.',
        onEnter: (s) => ({ startAngle: s.bolometer.getOrientation() }),
        check: (s, st) => Math.abs(s.bolometer.getOrientation() - st.startAngle) >= 0.22,
        progress: (s, st) => Math.min(1, Math.abs(s.bolometer.getOrientation() - st.startAngle) / 0.22),
      },
      {
        id: 'thermal_detection',
        lesson: 'Lesson 7 · Thermal Detection',
        title: 'Detect a Hidden Heat Source',
        prompt: 'Keep flywheel power up (E) and aim (J/L, U/O) into the chamber until the thermal signal locks onto a heat source.',
        hint: 'Aim toward the center bearing or upper pipe joint with coil power active.',
        highlightKeys: ['KeyE', 'KeyJ', 'KeyL', 'KeyU', 'KeyO'],
        confirmText: 'Hidden thermal source detected!',
        onEnter: () => ({}),
        check: (s) => s.thermalDetectionSystem.getDetectedSources().length > 0,
        progress: (s) => (s.thermalDetectionSystem.getDetectedSources().length > 0 ? 1 : Math.min(0.85, s.thermalDetectionSystem.getThermalSignal?.() ?? 0)),
      },
      {
        id: 'thermal_scanning',
        lesson: 'Lesson 8 · Thermal Scanning',
        title: 'Hold SPACE to Capture Source',
        prompt: 'Detection alone does not capture a source! Keep the source in beam and hold SPACE until the scan reaches 100%.',
        hint: 'Hold SPACE while aligned with a detected heat source.',
        highlightKeys: ['Space'],
        confirmText: 'Thermal source scanned and captured!',
        onEnter: (s) => ({ initialCaptures: s.thermalScanningSystem.getCaptureCount() }),
        check: (s, st) => s.thermalScanningSystem.getCaptureCount() > st.initialCaptures || s.thermalScanningSystem.getCaptureCount() >= s.thermalMappingSystem.getTotalSourceCount(),
        progress: (s, st) => {
          if (s.thermalScanningSystem.getCaptureCount() > st.initialCaptures) return 1;
          const activeId = s.thermalScanningSystem.getActiveScanSource?.();
          return activeId ? s.thermalScanningSystem.getScanProgress(activeId) : 0;
        },
      },
      {
        id: 'thermal_mapping',
        lesson: 'Lesson 9 · Live Thermal Map',
        title: 'Inspect the Live Thermal Map',
        prompt: 'Press M to open the Live Thermal Map and verify your captured heat source position.',
        hint: 'Press M to toggle the diagnostic thermal map.',
        highlightKeys: ['KeyM'],
        confirmText: 'Live Thermal Map inspected.',
        onEnter: () => ({}),
        check: (s) => s.thermalMappingSystem.isOpen(),
        progress: (s) => (s.thermalMappingSystem.isOpen() ? 1 : 0),
      },
      {
        id: 'backspin_torque',
        lesson: 'Lesson 10 · Backspin Torque',
        title: 'Observe Backspin Torque Disturbance',
        prompt: 'High flywheel load causes backspin torque spikes that wobble the sensor. Watch the TORQUE gauge enter WARNING.',
        hint: 'Observe the torque spike warning on the HUD (or press R to prepare).',
        highlightKeys: ['KeyR'],
        confirmText: 'Torque disturbance recognized.',
        onEnter: (s) => {
          if (s.thermalMappingSystem.isOpen()) {
            s.thermalMappingSystem.toggle();
          }
          s.torqueSystem?.triggerTrainingSpike?.(68);
          return { observedTime: 0 };
        },
        check: (s, st, dt) => {
          st.observedTime += dt;
          const tState = s.torqueSystem?.getState?.();
          return st.observedTime >= 1.6 || Boolean(tState?.isStabilizing);
        },
        progress: (_s, st) => Math.min(1, st.observedTime / 1.6),
      },
      {
        id: 'torque_recovery',
        lesson: 'Lesson 11 · Torque Recovery',
        title: 'Stabilize Backspin Torque',
        prompt: 'Hold R to engage the Torque Stabilizer and bleed backspin torque back into the safe NOMINAL zone.',
        hint: 'Hold R until TORQUE drops below 35%.',
        highlightKeys: ['KeyR'],
        confirmText: 'Backspin torque stabilized!',
        onEnter: (s) => {
          const tState = s.torqueSystem?.getState?.();
          if ((tState?.torque ?? 0) < 50) {
            s.torqueSystem?.triggerTrainingSpike?.(62);
          }
          return { holdTime: 0 };
        },
        check: (s, st, dt) => {
          const tState = s.torqueSystem?.getState?.();
          if (tState?.isStabilizing) st.holdTime += dt;
          return (tState?.torque ?? 0) <= 35 && st.holdTime >= 0.25;
        },
        progress: (s) => {
          const t = s.torqueSystem?.getState?.()?.torque ?? 0;
          return Math.min(1, Math.max(0, (70 - t) / 35));
        },
      },
      {
        id: 'hazard_awareness',
        lesson: 'Lesson 12 · Chamber Hazards',
        title: 'Identify Steam Vent Hazards',
        prompt: 'Watch the right chamber bay for active steam vents. Steam interferes with thermal scans when active.',
        hint: 'Observe the amber steam vent indicator in the right bay.',
        highlightKeys: [],
        confirmText: 'Hazard awareness protocol complete.',
        onEnter: () => ({ watchTime: 0 }),
        check: (_s, st, dt) => {
          st.watchTime += dt;
          return st.watchTime >= 1.8;
        },
        progress: (_s, st) => Math.min(1, st.watchTime / 1.8),
      },
      {
        id: 'practical_exercise',
        lesson: 'Lesson 13 · Practical Exercise',
        title: 'Map All Training Heat Sources',
        prompt: 'Complete your certification: power the flywheel (E), aim (J/L/U/O), detect, and hold SPACE to capture all training sources (2/2).',
        hint: 'Capture every remaining thermal source in the training chamber.',
        highlightKeys: ['KeyE', 'KeyJ', 'KeyL', 'KeyU', 'KeyO', 'Space'],
        allowSkip: false,
        confirmText: 'All training thermal sources mapped!',
        onEnter: () => ({}),
        check: (s) => {
          const total = s.thermalMappingSystem.getTotalSourceCount();
          return total > 0 && s.thermalMappingSystem.getCapturedCount() >= total;
        },
        progress: (s) => {
          const total = Math.max(1, s.thermalMappingSystem.getTotalSourceCount());
          return Math.min(1, s.thermalMappingSystem.getCapturedCount() / total);
        },
      },
    ];
  }

  /**
   * Starts or restarts Level 0 guided training from Step 1.
   */
  start() {
    this._ensureDomElements();
    this._active = true;
    this._completed = false;
    this._stepIndex = 0;
    this._totalElapsed = 0;
    this._confirmTimer = 0;
    this._confirmMessage = '';
    this._skippedSteps.clear();
    this._completedSteps.clear();
    this._lastRenderedSignature = '';

    this._enterCurrentStep();
    this._showPanel(true);
    this._syncPanelUI();
  }

  stop() {
    this._active = false;
    this._clearTouchHighlights();
    this._showPanel(false);
  }

  isActive() {
    return this._active;
  }

  isCompleted() {
    return this._completed;
  }

  getCurrentStepIndex() {
    return this._stepIndex;
  }

  getTotalSteps() {
    return this._steps.length;
  }

  getCurrentStep() {
    return this._steps[this._stepIndex] ?? null;
  }

  getStats() {
    return {
      totalSteps: this._steps.length,
      completedSteps: this._completedSteps.size,
      skippedSteps: this._skippedSteps.size,
      skippedIds: Array.from(this._skippedSteps),
      elapsedSeconds: this._totalElapsed,
      capturedCount: this.systems.thermalMappingSystem?.getCapturedCount?.() ?? 0,
      totalSources: this.systems.thermalMappingSystem?.getTotalSourceCount?.() ?? 0,
      genuinelyCompleted: this._completed && this._skippedSteps.size === 0,
      practicalCompleted: this._completed && !this._skippedSteps.has('practical_exercise'),
    };
  }

  skipCurrentStep() {
    if (!this._active || this._completed) return false;
    const step = this.getCurrentStep();
    if (!step) return false;
    if (step.allowSkip === false) {
      return false;
    }

    this._skippedSteps.add(step.id);
    this._confirmTimer = 0;
    this._confirmMessage = '';
    this._advanceStep();
    return true;
  }

  /**
   * Advances tutorial step verification using real system states.
   * @param {number} deltaTime
   */
  update(deltaTime) {
    if (!this._active || this._completed) {
      return;
    }

    const dt = Number.isFinite(deltaTime) && deltaTime > 0 ? Math.min(deltaTime, 0.1) : 0;
    this._totalElapsed += dt;
    this._stepElapsed += dt;

    if (this._confirmTimer > 0) {
      this._confirmTimer = Math.max(0, this._confirmTimer - dt);
      if (this._confirmTimer === 0) {
        this._confirmMessage = '';
        this._advanceStep();
      }
      this._syncPanelUI();
      return;
    }

    const step = this.getCurrentStep();
    if (!step) return;

    if (step.check(this.systems, this._stepState, dt)) {
      this._completedSteps.add(step.id);
      this._confirmMessage = step.confirmText || 'Step complete!';
      this._confirmTimer = 0.7;
    }

    this._syncPanelUI();
  }

  /**
   * Draws optional world-space instructor callout markers on the Canvas.
   * @param {CanvasRenderingContext2D} ctx
   */
  render(ctx) {
    if (!this._active || this._completed || !ctx) return;
    const step = this.getCurrentStep();
    if (!step) return;

    const pulse = 0.5 + 0.5 * Math.sin(this._totalElapsed * 5.0);
    let target = null;
    let label = '';

    if (step.id === 'move_left' || step.id === 'move_right') {
      const pos = this.systems.technician?.getPosition?.();
      if (pos) {
        target = { x: pos.x, y: pos.y - 68 };
        label = 'TECHNICIAN';
      }
    } else if (step.id === 'flywheel_accel' || step.id === 'flywheel_decel' || step.id === 'bolometer_output') {
      const pos = this.systems.flywheel?.getPosition?.();
      if (pos) {
        target = { x: pos.x, y: pos.y - 78 };
        label = 'FLYWHEEL';
      }
    } else if (step.id.startsWith('sensor_') || step.id === 'spotlight_orientation') {
      const pos = this.systems.bolometer?.getPosition?.();
      if (pos) {
        target = { x: pos.x, y: pos.y - 54 };
        label = 'BOLOMETER';
      }
    } else if (step.id === 'hazard_awareness') {
      const hazards = this.systems.hazardSystem?.getHazards?.() ?? [];
      if (hazards[0]) {
        target = { x: hazards[0].x, y: hazards[0].y - 62 };
        label = 'STEAM HAZARD';
      }
    } else if (step.id === 'thermal_detection' || step.id === 'thermal_scanning' || step.id === 'practical_exercise') {
      const sources = this.systems.thermalSourceManager?.getAllSources?.() ?? [];
      const uncaptured = sources.find((src) => !this.systems.thermalScanningSystem?.isSourceCaptured?.(src.getId()));
      if (uncaptured) {
        const pos = uncaptured.getPosition();
        target = { x: pos.x, y: pos.y };
        label = 'HEAT TARGET';
      }
    }

    if (!target) return;

    ctx.save();
    ctx.strokeStyle = `rgba(56, 189, 248, ${0.4 + pulse * 0.5})`;
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(target.x, target.y, 26 + pulse * 6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.font = 'bold 11px Consolas, "Courier New", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(label, target.x, target.y - 34);
    ctx.restore();
  }

  _enterCurrentStep() {
    const step = this.getCurrentStep();
    this._stepElapsed = 0;
    if (!step) {
      this._finishTutorial();
      return;
    }
    this._stepState = typeof step.onEnter === 'function' ? (step.onEnter(this.systems) || {}) : {};
    this._applyTouchHighlights(step.highlightKeys || []);
  }

  _advanceStep() {
    this._stepIndex += 1;
    if (this._stepIndex >= this._steps.length) {
      this._finishTutorial();
      return;
    }
    this._enterCurrentStep();
    this._syncPanelUI();
  }

  _finishTutorial() {
    this._completed = true;
    this._active = false;
    this._clearTouchHighlights();
    this._showPanel(false);
    if (typeof this.callbacks.onComplete === 'function') {
      this.callbacks.onComplete(this.getStats());
    }
  }

  _ensureDomElements() {
    if (this._panelEl) return;
    this._panelEl = document.getElementById('tutorial-panel');
    if (!this._panelEl) return;

    this._stepCounterEl = document.getElementById('tutorial-step-counter');
    this._lessonTitleEl = document.getElementById('tutorial-lesson-title');
    this._promptEl = document.getElementById('tutorial-prompt');
    this._hintEl = document.getElementById('tutorial-hint');
    this._statusEl = document.getElementById('tutorial-status');
    this._keysEl = document.getElementById('tutorial-keys');
    this._progressFillEl = document.getElementById('tutorial-progress-fill');
    this._skipBtn = document.getElementById('tutorial-skip-btn');
    this._restartBtn = document.getElementById('tutorial-restart-btn');
    this._pauseBtn = document.getElementById('tutorial-pause-btn');
    this._exitBtn = document.getElementById('tutorial-exit-btn');

    this._skipBtn?.addEventListener('click', () => this.skipCurrentStep());
    this._restartBtn?.addEventListener('click', () => this.callbacks.onRestart?.());
    this._pauseBtn?.addEventListener('click', () => this.callbacks.onPauseToggle?.());
    this._exitBtn?.addEventListener('click', () => this.callbacks.onExitToMenu?.());
  }

  _showPanel(visible) {
    this._ensureDomElements();
    if (!this._panelEl) return;
    this._panelEl.classList.toggle('is-visible', Boolean(visible));
    this._panelEl.setAttribute('aria-hidden', visible ? 'false' : 'true');
  }

  _applyTouchHighlights(keys) {
    this._clearTouchHighlights();
    const touchRoot = document.getElementById('touch-controls');
    if (!touchRoot || !Array.isArray(keys)) return;
    for (const code of keys) {
      const btn = touchRoot.querySelector(`[data-key="${code}"]`);
      if (btn) {
        btn.classList.add('is-tutorial-highlight');
      }
    }
  }

  _clearTouchHighlights() {
    const touchRoot = document.getElementById('touch-controls');
    if (!touchRoot) return;
    touchRoot.querySelectorAll('.is-tutorial-highlight').forEach((el) => {
      el.classList.remove('is-tutorial-highlight');
    });
  }

  _syncPanelUI() {
    this._ensureDomElements();
    if (!this._panelEl) return;

    const step = this.getCurrentStep();
    if (!step) return;

    const stepNum = this._stepIndex + 1;
    const total = this._steps.length;
    const pct = this._confirmTimer > 0 ? 100 : Math.round((step.progress?.(this.systems, this._stepState) ?? 0) * 100);

    if (this._stepCounterEl) {
      const skippedBadge = this._skippedSteps.size > 0 ? ` · ${this._skippedSteps.size} SKIPPED` : '';
      this._stepCounterEl.textContent = `TRAINING ${String(stepNum).padStart(2, '0')} / ${String(total).padStart(2, '0')}${skippedBadge}`;
    }
    if (this._lessonTitleEl) {
      this._lessonTitleEl.textContent = `${step.lesson} — ${step.title}`;
    }
    if (this._promptEl) {
      this._promptEl.textContent = step.prompt;
    }
    if (this._hintEl) {
      this._hintEl.textContent = step.hint;
    }
    if (this._progressFillEl) {
      this._progressFillEl.style.width = `${pct}%`;
    }
    if (this._statusEl) {
      if (this._confirmTimer > 0) {
        this._statusEl.textContent = `✓ ${this._confirmMessage}`;
        this._statusEl.className = 'tutorial-status is-confirmed';
      } else {
        this._statusEl.textContent = `PROGRESS: ${pct}%`;
        this._statusEl.className = 'tutorial-status';
      }
    }
    if (this._skipBtn) {
      this._skipBtn.disabled = step.allowSkip === false || this._confirmTimer > 0;
      this._skipBtn.title = step.allowSkip === false ? 'Complete the practical exercise to finish training' : 'Skip this step';
    }

    const keysSig = (step.highlightKeys || []).join(',');
    if (this._keysEl && keysSig !== this._lastRenderedSignature) {
      this._lastRenderedSignature = keysSig;
      this._keysEl.innerHTML = (step.highlightKeys || [])
        .map((k) => `<span class="tutorial-keycap">${KEY_LABELS[k] || k}</span>`)
        .join('');
    }
  }
}

