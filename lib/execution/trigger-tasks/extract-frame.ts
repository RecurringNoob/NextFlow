import { task } from "@trigger.dev/sdk";

type ExtractFramePayload = {
  video_url: string;
  timestamp?: number | string;
};

export const extractFrameTask = task({
  id: "extract-frame-task",

  run: async (payload: ExtractFramePayload) => {
    return `Frame(${payload.video_url} @ ${payload.timestamp})`;
  },
});