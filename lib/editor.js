import { readFile, writeFile, rename, rm } from 'node:fs/promises';
import { BlobPreconditionFailedError, get, put } from '@vercel/blob';

const file = '.festival-editor.json';
const blob = '48timerfestival/editor.json';
const empty = () => ({ revision: 0, draft: {}, published: {}, previous: null });

export const hasBlobStore = () => Boolean(
  process.env.BLOB_READ_WRITE_TOKEN ||
  (process.env.BLOB_STORE_ID && (process.env.VERCEL || process.env.VERCEL_OIDC_TOKEN))
);
export const canWrite = () => hasBlobStore() || !process.env.VERCEL;

export async function readState() {
  if (hasBlobStore()) {
    const result = await get(blob, { access: 'private', useCache: false, headers: { 'Accept-Encoding': 'identity' } });
    if (!result) return { state: empty() };
    return { state: await new Response(result.stream).json(), etag: result.blob.etag };
  }
  if (process.env.VERCEL) return { state: empty() };
  try {
    return { state: JSON.parse(await readFile(file, 'utf8')) };
  } catch (error) {
    if (error.code === 'ENOENT') return { state: empty() };
    throw error;
  }
}

export class EditorConflictError extends Error {}

let localSaveQueue = Promise.resolve();

export async function saveState(state, etag) {
  if (hasBlobStore()) {
    try {
      await put(blob, JSON.stringify(state), {
        access: 'private', contentType: 'application/json', addRandomSuffix: false,
        allowOverwrite: Boolean(etag), ...(etag ? { ifMatch: etag } : {}),
      });
    } catch (error) {
      if (error instanceof BlobPreconditionFailedError) throw new EditorConflictError();
      if (!etag) {
        const latest = await readState().catch(() => null);
        if (latest?.etag) throw new EditorConflictError();
      }
      throw error;
    }
    return;
  }
  const save = localSaveQueue.then(async () => {
    const { state: current } = await readState();
    if (current.revision !== state.revision - 1) throw new EditorConflictError();
    const temporary = file + '.' + crypto.randomUUID();
    try {
      await writeFile(temporary, JSON.stringify(state));
      await rename(temporary, file);
    } finally {
      await rm(temporary, { force: true }).catch(() => {});
    }
  });
  localSaveQueue = save.catch(() => {});
  return save;
}
