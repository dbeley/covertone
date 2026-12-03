export type TimeUpdateCallback = (current: number, duration: number) => void;
export type EndedCallback = () => void;
export type LoadedCallback = (duration: number) => void;
export type ErrorCallback = () => void;

export class AudioEngine {
  private audio: HTMLAudioElement;
  private rate = 1;
  private onTimeUpdateCb: TimeUpdateCallback | null = null;
  private onEndedCb: EndedCallback | null = null;
  private onLoadedCb: LoadedCallback | null = null;
  private onErrorCb: ErrorCallback | null = null;

  private handleTimeUpdate = () => {
    if (this.onTimeUpdateCb) {
      this.onTimeUpdateCb(this.audio.currentTime, this.audio.duration);
    }
  };

  private handleEnded = () => {
    if (this.onEndedCb) this.onEndedCb();
  };

  private handleLoaded = () => {
    if (this.onLoadedCb) this.onLoadedCb(this.audio.duration);
  };

  private handleError = () => {
    if (this.onErrorCb) this.onErrorCb();
  };

  constructor() {
    this.audio = new Audio();
    // Keep pitch intact when slowing down — mandatory for practising
    // an instrument along a recording.
    this.audio.preservesPitch = true;
    this.audio.addEventListener("timeupdate", this.handleTimeUpdate);
    this.audio.addEventListener("ended", this.handleEnded);
    this.audio.addEventListener("loadedmetadata", this.handleLoaded);
    this.audio.addEventListener("error", this.handleError);
  }

  load(url: string): void {
    this.audio.src = url;
    this.audio.load();
    // The media element's load algorithm resets playbackRate back to
    // defaultPlaybackRate, so the rate has to be restored explicitly here.
    this.audio.playbackRate = this.rate;
  }

  play(): Promise<void> {
    return this.audio.play();
  }

  pause(): void {
    this.audio.pause();
  }

  toggle(): void {
    if (this.audio.paused) {
      this.audio.play().catch(() => {});
    } else {
      this.audio.pause();
    }
  }

  seek(time: number): void {
    this.audio.currentTime = time;
  }

  setVolume(volume: number): void {
    this.audio.volume = Math.max(0, Math.min(1, volume));
  }

  setRate(rate: number): void {
    const safe = Number.isFinite(rate) ? rate : 1;
    this.rate = Math.max(0.25, Math.min(2, safe));
    // Keep defaultPlaybackRate in sync: it is the value the media element
    // falls back to whenever a new resource is loaded.
    this.audio.defaultPlaybackRate = this.rate;
    this.audio.playbackRate = this.rate;
  }

  getRate(): number {
    return this.audio.playbackRate;
  }

  getCurrentTime(): number {
    return this.audio.currentTime;
  }

  getDuration(): number {
    return this.audio.duration;
  }

  isPaused(): boolean {
    return this.audio.paused;
  }

  onTimeUpdate(cb: TimeUpdateCallback): void {
    this.onTimeUpdateCb = cb;
  }

  onEnded(cb: EndedCallback): void {
    this.onEndedCb = cb;
  }

  onLoaded(cb: LoadedCallback): void {
    this.onLoadedCb = cb;
  }

  onError(cb: ErrorCallback): void {
    this.onErrorCb = cb;
  }

  destroy(): void {
    this.audio.pause();
    this.audio.src = "";
    this.audio.removeEventListener("timeupdate", this.handleTimeUpdate);
    this.audio.removeEventListener("ended", this.handleEnded);
    this.audio.removeEventListener("loadedmetadata", this.handleLoaded);
    this.audio.removeEventListener("error", this.handleError);
    this.onTimeUpdateCb = null;
    this.onEndedCb = null;
    this.onLoadedCb = null;
    this.onErrorCb = null;
  }
}
