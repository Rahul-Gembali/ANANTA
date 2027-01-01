// Version 1 enabled lane-following for every player. Start in manual mode
// once, including old saved presets; explicit new preferences are preserved.
export function manualSteering<T extends Record<string, unknown>>(settings: T) {
  return settings.steeringVersion === 2
    ? settings
    : { ...settings, steeringVersion: 2, assist: 0, bendAssist: false };
}
