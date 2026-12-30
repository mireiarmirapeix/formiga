import { Capacitor, registerPlugin } from "@capacitor/core";
import { emptyData } from "../calc";
import type { Data } from "../types";

interface FileSyncPlugin {
  createFile(options: { name?: string }): Promise<{ uri: string }>;
  openFile(): Promise<{ uri: string }>;
  read(options: { uri: string }): Promise<{ content: string }>;
  write(options: { uri: string; content: string }): Promise<void>;
}

const FileSync = registerPlugin<FileSyncPlugin>("FileSync");
const URI_KEY = "formiga.fileUri";
const CACHE_KEY = "formiga.data";

export const isNative = Capacitor.isNativePlatform();
export const syncUri = () => localStorage.getItem(URI_KEY);

function parse(content: string): Data {
  if (!content.trim()) return emptyData();
  const data = JSON.parse(content) as Data;
  if (data.version !== 1) throw new Error(`Unsupported data version: ${data.version}`);
  return data;
}

/** Loads from the sync file when linked, otherwise from the local cache. */
export async function load(): Promise<Data> {
  const uri = syncUri();
  if (uri) return parse((await FileSync.read({ uri })).content);
  const cached = localStorage.getItem(CACHE_KEY);
  return cached ? parse(cached) : emptyData();
}

/** Writes to the local cache and, when linked, to the sync file. */
export async function save(data: Data): Promise<void> {
  const content = JSON.stringify(data, null, 2);
  localStorage.setItem(CACHE_KEY, content);
  const uri = syncUri();
  if (uri) await FileSync.write({ uri, content });
}

/** Lets the user create a new sync file and writes the current data to it. */
export async function linkNewFile(data: Data): Promise<void> {
  const { uri } = await FileSync.createFile({ name: "formiga.json" });
  localStorage.setItem(URI_KEY, uri);
  await save(data);
}

/** Lets the user pick an existing sync file and returns its data. */
export async function linkExistingFile(): Promise<Data> {
  const { uri } = await FileSync.openFile();
  const data = parse((await FileSync.read({ uri })).content);
  localStorage.setItem(URI_KEY, uri);
  localStorage.setItem(CACHE_KEY, JSON.stringify(data));
  return data;
}

export const unlinkFile = () => localStorage.removeItem(URI_KEY);
