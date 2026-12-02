const databaseName = 'magical-girls-city:idle-sprites';
const storeName = 'images';
const supportedTypes = ['image/png', 'image/webp', 'image/jpeg'];

export const idleSpriteFormats = supportedTypes.join(',');

// Paths are relative to public/. Local uploads take precedence.
export const bundledIdleSprites: Readonly<Record<string, string>> = {
  // zeta: 'assets/characters/zeta-idle.png',
  // yvonne: 'assets/characters/yvonne-idle.png',
  // 'raid-1': 'assets/characters/abaddon-idle.png',
  // 'practice-boss': 'assets/characters/practice-boss-idle.png',
};

async function accessSprites<T>(
  mode: IDBTransactionMode,
  operation: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(storeName);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  try {
    return await new Promise<T>((resolve, reject) => {
      const transaction = database.transaction(storeName, mode);
      const request = operation(transaction.objectStore(storeName));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onabort = () => reject(transaction.error ?? request.error);
    });
  } finally {
    database.close();
  }
}

export const readIdleSprite = (id: string) =>
  accessSprites<Blob | undefined>('readonly', store => store.get(id));

export const writeIdleSprite = (id: string, file: File) =>
  accessSprites('readwrite', store => store.put(file, id));

export const deleteIdleSprite = (id: string) =>
  accessSprites('readwrite', store => store.delete(id));

export async function validateIdleSprite(file: File): Promise<void> {
  if (!supportedTypes.includes(file.type) || !file.size || file.size > 5 * 1024 * 1024) {
    throw new Error('5MB 이하의 PNG, WebP, 또는 JPG 이미지를 선택해 주세요.');
  }

  const source = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = source;
    await image.decode().catch(() => { throw new Error('이미지를 열 수 없습니다.'); });
    if (image.naturalWidth > 4096 || image.naturalHeight > 4096) {
      throw new Error('가로와 세로가 각각 4096px 이하인 이미지를 선택해 주세요.');
    }
  } finally {
    URL.revokeObjectURL(source);
  }
}
