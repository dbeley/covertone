import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/svelte";
import NowPlayingView from "$lib/components/NowPlayingView.svelte";
import { player } from "$lib/stores/player";
import { queueDrawerOpen } from "$lib/stores/queue";

const mockPlayerState = {
  status: "idle" as const,
  currentTrack: null as {
    id?: string;
    title: string;
    artist: string;
    album?: string;
    coverArt?: string;
    artistId?: string;
    albumId?: string;
    starred?: string;
  } | null,
  currentTime: 0,
  duration: 0,
  volume: 1,
  rate: 1,
  repeating: false,
  shuffle: false,
  favorited: false,
};

vi.mock("$lib/stores/player", () => ({
  player: {
    subscribe: vi.fn((cb: (state: typeof mockPlayerState) => void) => {
      cb(mockPlayerState);
      return vi.fn();
    }),
    togglePlay: vi.fn(),
    playTrack: vi.fn(),
    seek: vi.fn(),
    setShuffle: vi.fn(),
    setRepeating: vi.fn(),
    setFavorited: vi.fn(),
    setRate: vi.fn(),
  },
}));

vi.mock("$lib/stores/queue", () => ({
  queue: {
    subscribe: vi.fn(() => vi.fn()),
    getPrevious: vi.fn(() => null),
    getNextAutoDJ: vi.fn(() => Promise.resolve(null)),
  },
  queueDrawerOpen: {
    subscribe: vi.fn(() => vi.fn()),
    set: vi.fn(),
  },
}));

vi.mock("$lib/stores/settings", () => ({
  settings: {
    subscribe: vi.fn(
      (cb: (state: { serverUrl: string; username: string }) => void) => {
        cb({
          serverUrl: "http://example.com",
          username: "user",
          password: "pass",
          isConfigured: true,
          theme: "dark",
          appliedTheme: "dark",
          fullscreen: false,
          playbackRate: 1,
        });
        return vi.fn();
      },
    ),
  },
}));

const fullscreenMock = vi.hoisted(() => ({
  toggleFullscreen: vi.fn(),
  getIsFullscreen: vi.fn(() => false),
  enterFullscreen: vi.fn(),
  exitFullscreen: vi.fn(),
}));

vi.mock("$lib/utils/fullscreen", () => fullscreenMock);

const apiMock = vi.hoisted(() => ({
  star: vi.fn(),
  unstar: vi.fn(),
}));

vi.mock("$lib/api/SubsonicAPI", () => ({
  SubsonicAPI: vi.fn(function () {
    return apiMock;
  }),
  getCoverArtUrl: vi.fn(() => ""),
}));

vi.mock("$lib/stores/router", () => ({
  router: {
    subscribe: vi.fn(() => vi.fn()),
    navigate: vi.fn(),
    reset: vi.fn(),
  },
}));

describe("NowPlayingView", () => {
  beforeEach(() => {
    mockPlayerState.status = "idle";
    mockPlayerState.currentTrack = null;
    mockPlayerState.currentTime = 60;
    mockPlayerState.duration = 180;
    mockPlayerState.repeating = false;
    mockPlayerState.shuffle = false;
    mockPlayerState.favorited = false;
    mockPlayerState.rate = 1;
    apiMock.star.mockClear();
    apiMock.unstar.mockClear();
    queueDrawerOpen.set.mockClear();
  });

  it("renders title and artist when playing", () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    render(NowPlayingView);
    expect(screen.getByText("Test Song")).toBeTruthy();
    expect(screen.getByText("Test Artist")).toBeTruthy();
    expect(screen.getByText("Test Album")).toBeTruthy();
  });

  it("renders control buttons", () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    render(NowPlayingView);
    expect(screen.getByLabelText("Shuffle")).toBeTruthy();
    expect(screen.getByLabelText("Previous")).toBeTruthy();
    expect(screen.getByLabelText("Pause")).toBeTruthy();
    expect(screen.getByLabelText("Next")).toBeTruthy();
    expect(screen.getByLabelText("Favorite")).toBeTruthy();
  });

  it("exposes the playback speed control with the current rate", () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    render(NowPlayingView);
    const pill = screen.getByLabelText("Playback speed");
    expect(pill.textContent?.trim()).toBe("1×");
  });

  it("displays the rate coming from the player state", () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    mockPlayerState.rate = 0.75;
    render(NowPlayingView);
    expect(screen.getByLabelText("Playback speed").textContent?.trim()).toBe(
      "0.75×",
    );
  });

  it("opens the speed sheet and nudges the rate by 0.05", async () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    vi.mocked(player.setRate).mockClear();
    render(NowPlayingView);

    await fireEvent.click(screen.getByLabelText("Playback speed"));
    expect(screen.getByText("pitch preserved")).toBeTruthy();

    await fireEvent.click(screen.getByLabelText("Faster by 0.05x"));
    expect(player.setRate).toHaveBeenCalledWith(1.05);

    await fireEvent.click(screen.getByLabelText("Slower by 0.05x"));
    expect(player.setRate).toHaveBeenLastCalledWith(0.95);
  });

  it("applies a speed preset from the sheet", async () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    vi.mocked(player.setRate).mockClear();
    render(NowPlayingView);

    await fireEvent.click(screen.getByLabelText("Playback speed"));
    await fireEvent.click(screen.getByLabelText("Set playback speed to 0.75×"));

    expect(player.setRate).toHaveBeenCalledWith(0.75);
  });

  it("shows time display", () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    mockPlayerState.currentTime = 65;
    mockPlayerState.duration = 130;
    render(NowPlayingView);
    expect(screen.getByText("1:05")).toBeTruthy();
    expect(screen.getByText("2:10")).toBeTruthy();
  });

  it("shows close button", () => {
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    render(NowPlayingView);
    expect(screen.getByLabelText("Close")).toBeTruthy();
  });

  it("calls api.star when favorite heart is toggled on", async () => {
    mockPlayerState.status = "playing";
    mockPlayerState.favorited = false;
    mockPlayerState.currentTrack = {
      id: "track-1",
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    render(NowPlayingView);
    const heart = screen.getByLabelText("Favorite");
    await fireEvent.click(heart);
    expect(player.setFavorited).toHaveBeenCalledWith(true);
    expect(apiMock.star).toHaveBeenCalledWith({ id: "track-1" });
  });

  it("calls api.unstar when favorite heart is toggled off", async () => {
    mockPlayerState.status = "playing";
    mockPlayerState.favorited = true;
    mockPlayerState.currentTrack = {
      id: "track-2",
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
    };
    render(NowPlayingView);
    const heart = screen.getByLabelText("Favorite");
    await fireEvent.click(heart);
    expect(player.setFavorited).toHaveBeenCalledWith(false);
    expect(apiMock.unstar).toHaveBeenCalledWith({ id: "track-2" });
  });

  it("calls onClose when artist link is clicked", () => {
    const onClose = vi.fn();
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
      artistId: "art1",
      albumId: "alb1",
    };
    render(NowPlayingView, { onClose });
    const artistButton = screen.getByText("Test Artist");
    artistButton.click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("calls onClose when album link is clicked", () => {
    const onClose = vi.fn();
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
      artistId: "art1",
      albumId: "alb1",
    };
    render(NowPlayingView, { onClose });
    const albumButton = screen.getByText("Test Album");
    albumButton.click();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("queue button closes now playing and opens queue", async () => {
    const onClose = vi.fn();
    mockPlayerState.status = "playing";
    mockPlayerState.currentTrack = {
      title: "Test Song",
      artist: "Test Artist",
      album: "Test Album",
      coverArt: "123",
      artistId: "art1",
      albumId: "alb1",
    };
    render(NowPlayingView, { onClose });
    const queueButton = screen.getByLabelText("Queue");
    await fireEvent.click(queueButton);
    expect(queueDrawerOpen.set).toHaveBeenCalledWith(true);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
