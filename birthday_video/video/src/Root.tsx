import React from "react";
import { Composition } from "remotion";
import { Birthday, TOTAL_SECONDS } from "./Birthday";

export const FPS = 30;
export const Root: React.FC = () => (
  <Composition id="Birthday" component={Birthday} durationInFrames={Math.round(TOTAL_SECONDS * FPS)} fps={FPS} width={1920} height={1080} />
);
