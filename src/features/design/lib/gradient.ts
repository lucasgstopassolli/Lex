export type GradientType = 'linear' | 'radial';

export interface GradientConfig {
  type: GradientType;
  angle: number;
  color1: string;
  color2: string;
}

export function buildGradientCss(config: GradientConfig): string {
  const c1 = config.color1.toLowerCase();
  const c2 = config.color2.toLowerCase();
  if (config.type === 'radial') {
    return `radial-gradient(circle, ${c1}, ${c2})`;
  }
  const normalizedAngle = ((Math.round(config.angle) % 360) + 360) % 360;
  return `linear-gradient(${normalizedAngle}deg, ${c1}, ${c2})`;
}
