export const courses = [
  ["VT Raw Control Novice S5", 3, "Smooth tracking"],
  ["VT Controlsphere Novice S5", 3, "Micro-corrections"],
  ["VT Ground Novice S5", 3, "Reactive tracking"],
  ["VT Aether Novice S5", 3, "Reactive control"],
  ["5 Sphere Hipfire Small", 3, "Micro-adjustments"],
  ["1wall2targets_smallflicks 60s", 3, "Static clicking"],
  ["VT Pasu Novice S5 Small", 4, "Dynamic clicking"],
  ["VT DotTS Novice S5 Small", 4, "Speed switching"],
  ["VT ControlTS Novice S5 Small", 4, "Control switching"],
] as const;
export const minutes = courses.reduce((sum, [, time]) => sum + time, 0);
export const courseKey = (name: string) =>
  name
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
export function courseName(name: string) {
  const key = courseKey(name);
  return (
    courses.find(([title]) => courseKey(title) === key)?.[0] || name.trim()
  );
}
export function inSeason(name: string) {
  return courses.some(([title]) => title === courseName(name));
}
