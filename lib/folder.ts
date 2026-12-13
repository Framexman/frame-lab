import { get, set, del } from "idb-keyval";
export const supportsDirectoryPicker = () =>
  typeof window !== "undefined" && "showDirectoryPicker" in window;
export const saved = (id: string) => get("folder-" + id);
export const forget = (id: string) => del("folder-" + id);
export async function connect(id: string) {
  const handle = await (window as any).showDirectoryPicker({ mode: "read" });
  await set("folder-" + id, handle);
  return handle;
}
export async function scan(handle: any, files: File[] = []) {
  for await (const entry of handle.values()) {
    if (entry.kind === "directory") await scan(entry, files);
    else if (/\.(perf|csv)$/i.test(entry.name))
      files.push(await entry.getFile());
  }
  return files;
}
