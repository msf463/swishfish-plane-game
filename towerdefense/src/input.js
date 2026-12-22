// SwishFish Maze Wars — Mobile-First Touch & Pointer Input Controller
// Zero hover-only dependencies: supports 1-tap build, touch-drag live path preview,
// rapid multi-tap + hold attacker spamming, contextual tower selection, and desktop shortcuts.

import { CMD, PHASE } from './constants.js';

export class InputController {
  constructor({ canvas, renderer, sim, uiState, sound, callbacks }) {
    this.canvas = canvas;
    this.renderer = renderer;
    this.sim = sim;
    this.uiState = uiState;
    this.sound = sound;
    this.callbacks = callbacks;

    this.activePointerId = null;
    this.isDraggingPreview = false;
    this.downTile = null;
    this.repeatTimer = null;

    this._bindCanvas();
    this._bindKeyboard();

    window.addEventListener('blur', () => this.resetPointerState());
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.resetPointerState();
    });
  }

  resetPointerState() {
    if (this.activePointerId !== null) {
      try {
        if (this.canvas.hasPointerCapture && this.canvas.hasPointerCapture(this.activePointerId)) {
          this.canvas.releasePointerCapture(this.activePointerId);
        }
      } catch {
        // ignore if unsupported or already released
      }
    }
    this.activePointerId = null;
    this.isDraggingPreview = false;
    this.downTile = null;
    this.uiState.hoverTile = null;
    this.uiState.hoverPreview = null;
    if (this.repeatTimer) {
      clearInterval(this.repeatTimer);
      clearTimeout(this.repeatTimer);
      this.repeatTimer = null;
    }
  }

  _bindCanvas() {
    const canvas = this.canvas;

    canvas.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      this.sound.unlock();
      if (this.sim.phase !== PHASE.PLAYING || this.sim.paused) return;

      // Clear any stale touch state left over from rotation or multi-touch
      if (this.activePointerId !== null && this.activePointerId !== e.pointerId) {
        this.resetPointerState();
      }

      const tile = this.renderer.screenToGrid(e.clientX, e.clientY);
      if (!tile) return;

      // If currently viewing Enemy Base, give clear feedback instead of failing silently
      if (this.uiState.viewingEnemy) {
        this.callbacks.onToast("Watching Enemy Base — Tap 'Return to My Base' to build!", 'info');
        return;
      }

      this.activePointerId = e.pointerId;
      try {
        canvas.setPointerCapture(e.pointerId);
      } catch {
        // ignore if unsupported
      }

      this.downTile = tile;

      // Tapping an existing tower ALWAYS selects it (skipped during interactive tutorial so players don't accidentally open sell bar)
      const existing = this.sim.getTowerAt(0, tile.col, tile.row);
      if (existing) {
        if (this.uiState.tutorialMode) {
          this.callbacks.onToast('✨ Tap one of the glowing TAP! tiles!', 'info');
          return;
        }
        this.isDraggingPreview = false;
        this.uiState.hoverTile = null;
        this.uiState.hoverPreview = null;
        this.uiState.selectedTowerId = existing.id;
        this.callbacks.onSelectionChange();
        return;
      }

      // If in build mode, show live ghost + projected path preview while finger is down
      if (this.uiState.selectedBuildType) {
        this.uiState.selectedTowerId = null;
        this.isDraggingPreview = true;
        this._updateHoverPreview(tile);
        this.callbacks.onSelectionChange();
      } else {
        // Tapping empty ground when not building dismisses tower bar
        if (this.uiState.selectedTowerId !== null) {
          this.uiState.selectedTowerId = null;
          this.callbacks.onSelectionChange();
        }
      }
    });

    canvas.addEventListener('pointermove', (e) => {
      if (this.sim.phase !== PHASE.PLAYING || this.sim.paused || this.uiState.viewingEnemy) return;
      const tile = this.renderer.screenToGrid(e.clientX, e.clientY);

      if (this.isDraggingPreview && e.pointerId === this.activePointerId) {
        e.preventDefault();
        if (tile) this._updateHoverPreview(tile);
        else {
          this.uiState.hoverTile = null;
          this.uiState.hoverPreview = null;
        }
        return;
      }

      // Desktop mouse hover preview (pure enhancement; touch works fully via tap & drag)
      if (e.pointerType === 'mouse' && this.uiState.selectedBuildType) {
        if (tile) this._updateHoverPreview(tile);
        else {
          this.uiState.hoverTile = null;
          this.uiState.hoverPreview = null;
        }
      }
    });

    const endDrag = (e, cancelled) => {
      if (this.activePointerId !== e.pointerId) return;
      const wasDragging = this.isDraggingPreview;
      const fallbackTile = this.uiState.hoverTile || this.downTile;

      this.activePointerId = null;
      this.isDraggingPreview = false;
      this.downTile = null;
      this.uiState.hoverTile = null;
      this.uiState.hoverPreview = null;

      if (!cancelled && wasDragging && this.uiState.selectedBuildType && !this.uiState.viewingEnemy) {
        const tile = this.renderer.screenToGrid(e.clientX, e.clientY) || fallbackTile;
        if (tile) {
          this._attemptPlace(tile.col, tile.row);
        }
      }
    };

    canvas.addEventListener('pointerup', (e) => endDrag(e, false));
    canvas.addEventListener('pointercancel', (e) => endDrag(e, true));
    canvas.addEventListener('lostpointercapture', (e) => endDrag(e, true));
    canvas.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse' && !this.isDraggingPreview) {
        this.uiState.hoverTile = null;
        this.uiState.hoverPreview = null;
      }
    });
  }

  _updateHoverPreview(tile) {
    this.uiState.hoverTile = tile;
    this.uiState.hoverPreview = this.sim.previewPlacement(0, tile.col, tile.row);
  }

  _attemptPlace(col, row) {
    const towerType = this.uiState.selectedBuildType;
    if (!towerType) return;
    if (this.callbacks.canPlaceTile && !this.callbacks.canPlaceTile(col, row)) {
      this.uiState.invalidFlash = { col, row, timer: 0.35 };
      this.sound.playInvalid();
      return;
    }
    const res = this.sim.dispatchCommand(0, {
      type: CMD.PLACE_TOWER,
      towerType,
      col,
      row,
    });
    if (!res.ok) {
      this.uiState.invalidFlash = { col, row, timer: 0.45 };
      this.sound.playInvalid();
      this.callbacks.onToast(res.error || 'Cannot Place Here!', 'error');
    } else {
      this.callbacks.onHudDirty();
      if (this.callbacks.onTowerPlaced) {
        this.callbacks.onTowerPlaced(col, row, towerType);
      }
    }
  }

  bindSendButton(btn, unitType) {
    const sendOnce = () => {
      this.sound.unlock();
      if (this.sim.phase !== PHASE.PLAYING || this.sim.paused) return;
      if (this.callbacks.canSendUnit && !this.callbacks.canSendUnit(unitType)) {
        return;
      }
      const res = this.sim.dispatchCommand(0, {
        type: CMD.SEND_ATTACKER,
        unitType,
      });
      if (!res.ok && res.error !== 'Cooldown') {
        this.sound.playInvalid();
        this.callbacks.onToast(res.error || 'Cannot Send!', 'error');
      } else if (res.ok) {
        this.callbacks.onHudDirty();
        if (this.callbacks.onAttackerSent) {
          this.callbacks.onAttackerSent(unitType);
        }
      }
    };

    const stopRepeat = () => {
      if (this.repeatTimer) {
        clearInterval(this.repeatTimer);
        clearTimeout(this.repeatTimer);
        this.repeatTimer = null;
      }
    };

    btn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      sendOnce();
      stopRepeat();
      // Hold-to-spam rapid fire after 280ms
      const holdTimeout = setTimeout(() => {
        this.repeatTimer = setInterval(sendOnce, 165);
      }, 280);
      this.repeatTimer = holdTimeout;
    });

    btn.addEventListener('pointerup', stopRepeat);
    btn.addEventListener('pointercancel', stopRepeat);
    btn.addEventListener('pointerleave', stopRepeat);
  }

  _bindKeyboard() {
    window.addEventListener('keydown', (e) => {
      if (this.sim.phase !== PHASE.PLAYING) return;
      if (e.key === '1') this.callbacks.selectBuild('coral');
      else if (e.key === '2') this.callbacks.selectBuild('storm');
      else if (e.key === '3') this.callbacks.selectBuild('rex');
      else if (e.key === 'q' || e.key === 'Q') this.sim.dispatchCommand(0, { type: CMD.SEND_ATTACKER, unitType: 'fry' });
      else if (e.key === 'w' || e.key === 'W') this.sim.dispatchCommand(0, { type: CMD.SEND_ATTACKER, unitType: 'brute' });
      else if (e.key === 'e' || e.key === 'E') this.sim.dispatchCommand(0, { type: CMD.SEND_ATTACKER, unitType: 'rider' });
      else if (e.key === 'r' || e.key === 'R') this.sim.dispatchCommand(0, { type: CMD.SEND_ATTACKER, unitType: 'boss' });
      else if (e.key === 't' || e.key === 'T') this.callbacks.openAttackerUpgrades();
      else if (e.key === 'Tab') {
        e.preventDefault();
        this.callbacks.toggleEnemyView();
      } else if (e.key === 'u' || e.key === 'U') {
        this.callbacks.upgradeSelected();
      } else if (e.key === 's' || e.key === 'S') {
        this.callbacks.sellSelected();
      } else if (e.key === 'Escape') {
        this.uiState.selectedBuildType = null;
        this.uiState.selectedTowerId = null;
        this.uiState.hoverTile = null;
        this.uiState.hoverPreview = null;
        this.callbacks.onSelectionChange();
      }
    });
  }
}
