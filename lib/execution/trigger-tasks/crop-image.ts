import { task } from "@trigger.dev/sdk";

type CropPayload = {
  image_url: string;
  x_percent?: number;
  y_percent?: number;
  width_percent?: number;
  height_percent?: number;
};

export const cropImageTask = task({
  id: "crop-image-task",

  run: async (payload: CropPayload) => {
    return `Cropped(${payload.image_url})`;
  },
});