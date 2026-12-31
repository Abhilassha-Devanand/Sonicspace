/**
 * Dedicated singleton HTML5 Audio API engine.
 * Lives outside React components so music playback persists seamlessly across navigation
 * and supports fine-grained playbackRate nudging for room drift synchronization.
 */
class AudioEngine {
  constructor() {
    this.audio = new Audio();
    this.audio.preload = 'metadata';
    this.currentUrl = '';
    this.handlers = {};
  }

  bind(handlers = {}) {
    this.unbind();
    this.handlers = handlers;
    this._onTimeUpdate = () => handlers.onTimeUpdate?.(this.audio.currentTime || 0);
    this._onLoadedMetadata = () => handlers.onDurationChange?.(this.audio.duration || 0);
    this._onWaiting = () => handlers.onBuffering?.(true);
    this._onPlaying = () => {
      handlers.onBuffering?.(false);
      handlers.onPlayStateChange?.(true);
    };
    this._onPause = () => handlers.onPlayStateChange?.(false);
    this._onEnded = () => handlers.onEnded?.();
    this._onError = () =>
      handlers.onError?.('Unable to stream this audio source. Please try another track.');
    this._onCanPlay = () => handlers.onBuffering?.(false);

    this.audio.addEventListener('timeupdate', this._onTimeUpdate);
    this.audio.addEventListener('loadedmetadata', this._onLoadedMetadata);
    this.audio.addEventListener('waiting', this._onWaiting);
    this.audio.addEventListener('playing', this._onPlaying);
    this.audio.addEventListener('pause', this._onPause);
    this.audio.addEventListener('ended', this._onEnded);
    this.audio.addEventListener('error', this._onError);
    this.audio.addEventListener('canplay', this._onCanPlay);
  }

  unbind() {
    if (!this._onTimeUpdate) return;
    this.audio.removeEventListener('timeupdate', this._onTimeUpdate);
    this.audio.removeEventListener('loadedmetadata', this._onLoadedMetadata);
    this.audio.removeEventListener('waiting', this._onWaiting);
    this.audio.removeEventListener('playing', this._onPlaying);
    this.audio.removeEventListener('pause', this._onPause);
    this.audio.removeEventListener('ended', this._onEnded);
    this.audio.removeEventListener('error', this._onError);
    this.audio.removeEventListener('canplay', this._onCanPlay);
    this._onTimeUpdate = null;
  }

  load(url, startSec = 0) {
    if (!url) return;
    if (this.currentUrl !== url) {
      this.currentUrl = url;
      this.audio.src = url;
      this.audio.load();
    }
    if (Number.isFinite(startSec) && startSec >= 0) {
      const seekWhenReady = () => {
        try {
          this.audio.currentTime = startSec;
        } catch {
          // Wait until metadata arrives
        }
      };
      if (this.audio.readyState >= 1) {
        seekWhenReady();
      } else {
        this.audio.addEventListener('loadedmetadata', seekWhenReady, { once: true });
      }
    }
  }

  async play() {
    try {
      await this.audio.play();
      return { ok: true };
    } catch (err) {
      return { ok: false, blocked: err?.name === 'NotAllowedError', error: err };
    }
  }

  pause() {
    this.audio.pause();
  }

  /**
   * Immediately halts playback, resets position, and unloads the current media source.
   * Used on logout, session revocation, or account suspension.
   */
  stop() {
    this.audio.pause();
    this.audio.playbackRate = 1;
    try {
      this.audio.currentTime = 0;
    } catch {
      // Ignore if metadata is not loaded
    }
    this.currentUrl = '';
    this.audio.removeAttribute('src');
    this.audio.load();
  }

  seek(seconds) {
    if (!Number.isFinite(seconds)) return;
    try {
      this.audio.currentTime = Math.max(0, seconds);
    } catch {
      // Ignore if metadata isn't loaded yet
    }
  }

  setVolume(volume) {
    this.audio.volume = Math.min(1, Math.max(0, Number(volume)));
  }

  setPlaybackRate(rate) {
    const safe = Math.min(1.15, Math.max(0.85, Number(rate) || 1));
    if (Math.abs(this.audio.playbackRate - safe) > 0.005) {
      this.audio.playbackRate = safe;
    }
  }

  getCurrentTimeMs() {
    return (this.audio.currentTime || 0) * 1000;
  }

  isPaused() {
    return this.audio.paused;
  }
}

export const audioEngine = new AudioEngine();
