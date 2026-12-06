import Image from "next/image";
import { siteConfig } from "@/config/site";

type LogoProps = { tone?: "color" | "white"; height?: number; className?: string };

// Brand: never recolour or retype the wordmark — always the supplied SVG files.
export function Logo({ tone = "color", height = 32, className }: LogoProps) {
  const src = tone === "white" ? siteConfig.logo.horizontalWhite : siteConfig.logo.horizontalColor;
  return (
    <Image
      src={src}
      alt="teman"
      width={Math.round(height * siteConfig.logo.ratio)}
      height={height}
      className={className}
      priority
    />
  );
}
