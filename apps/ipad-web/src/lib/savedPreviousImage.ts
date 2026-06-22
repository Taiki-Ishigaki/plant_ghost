const DB_NAME = "plant-ghost";
const DB_VERSION = 1;
const STORE_NAME = "saved-images";
const PREVIOUS_IMAGE_KEY = "previous-image";

export type SavedPreviousImage = {
  blob: Blob;
  name: string;
  savedAt: string;
};

type StoredPreviousImage = SavedPreviousImage & {
  id: typeof PREVIOUS_IMAGE_KEY;
};

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const database = request.result;

      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function loadSavedPreviousImage(): Promise<SavedPreviousImage | null> {
  const database = await openDatabase();

  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readonly");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.get(PREVIOUS_IMAGE_KEY);

    request.onsuccess = () => {
      const result = request.result as StoredPreviousImage | undefined;
      resolve(result ? { blob: result.blob, name: result.name, savedAt: result.savedAt } : null);
    };
    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => database.close();
  });
}

export async function savePreviousImage(blob: Blob, name: string): Promise<SavedPreviousImage> {
  const database = await openDatabase();
  const savedImage: StoredPreviousImage = {
    id: PREVIOUS_IMAGE_KEY,
    blob,
    name,
    savedAt: new Date().toISOString(),
  };

  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const store = transaction.objectStore(STORE_NAME);
    const request = store.put(savedImage);

    request.onerror = () => reject(request.error);
    transaction.oncomplete = () => {
      database.close();
      resolve();
    };
    transaction.onerror = () => reject(transaction.error);
  });

  return {
    blob: savedImage.blob,
    name: savedImage.name,
    savedAt: savedImage.savedAt,
  };
}
