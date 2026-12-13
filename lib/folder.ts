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

// Capture entries before the drop event releases its data store.
export async function droppedFiles(data: DataTransfer) {
  const entries = Array.from(data.items || [], (item) =>
    item.webkitGetAsEntry?.(),
  ).filter((e): e is FileSystemEntry => !!e);
  if (!entries.length) return Array.from(data.files);
  const files: File[] = [];
  async function walk(entry: FileSystemEntry) {
    if (entry.isDirectory) {
      const reader = (entry as FileSystemDirectoryEntry).createReader();
      for (;;) {
        const page = await new Promise<FileSystemEntry[]>((resolve, reject) =>
          reader.readEntries(resolve, reject),
        );
        if (!page.length) break;
        for (const child of page) await walk(child);
      }
    } else if (/\.(csv|perf)$/i.test(entry.name)) {
      files.push(
        await new Promise<File>((resolve, reject) =>
          (entry as FileSystemFileEntry).file(resolve, reject),
        ),
      );
    }
  }
  for (const entry of entries) await walk(entry);
  return files;
}
