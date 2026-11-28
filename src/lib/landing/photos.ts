import worship from "@/assets/hero-worship.jpg";
import building from "@/assets/church-building.jpg";
import community from "@/assets/cell-group.jpg";
import type { LandingSettings } from "./types";

export function landingPhoto(preset:LandingSettings["imagePreset"],imageId:string|null) {
  return imageId ? `/api/landing/image/${encodeURIComponent(imageId)}` : ({worship,building,community})[preset];
}
