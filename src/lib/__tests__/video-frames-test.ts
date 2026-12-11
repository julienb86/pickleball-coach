import { BURSTS, FRAMES_PER_BURST, burstTimes, frameFileName } from "@/lib/video-frames";

describe("burstTimes", () => {
  it("spreads every burst inside the video, past the edge margins", () => {
    const times = burstTimes(60);
    expect(times).toHaveLength(BURSTS);
    times.forEach((burst) => expect(burst).toHaveLength(FRAMES_PER_BURST));
    const all = times.flat();
    expect(Math.min(...all)).toBeGreaterThanOrEqual(2);
    expect(Math.max(...all)).toBeLessThanOrEqual(58);
  });

  it("keeps frames in time order", () => {
    const all = burstTimes(30).flat();
    expect([...all].sort((a, b) => a - b)).toEqual(all);
  });

  it("stays within a very short video", () => {
    const all = burstTimes(1).flat();
    expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...all)).toBeLessThan(1);
  });
});

describe("frameFileName", () => {
  it("encodes the burst, frame and time read back by analyze-drill", () => {
    expect(frameFileName({ burst: 3, frame: 2, timeMs: 45250 })).toBe("b03_f2_45250ms.jpg");
  });
});
