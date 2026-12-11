export type OfflineQueueStatus = "queued" | "conflict" | "synced";

export type OfflineCapturePayload = {
  patient_or_household: string;
  ward: string;
  vitals_or_findings: string;
  notes: string;
};

export type DecryptedOfflineRecord = {
  client_record_id: string;
  record_type: "household_visit" | "vital_signs" | "immunisation_note";
  client_captured_at: string;
  status: OfflineQueueStatus;
  conflict_reason?: string;
  server_updated_at?: string;
  payload: OfflineCapturePayload;
};

type StoredEncryptedEntry = {
  client_record_id: string;
  record_type: DecryptedOfflineRecord["record_type"];
  client_captured_at: string;
  status: OfflineQueueStatus;
  conflict_reason?: string;
  server_updated_at?: string;
  iv_b64: string;
  cipher_b64: string;
};

const DB_NAME = "okene_phc_offline_v1";
const STORE_RECORDS = "encrypted_records";
const STORE_META = "device_meta";

function openOfflineDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_RECORDS)) {
        db.createObjectStore(STORE_RECORDS, { keyPath: "client_record_id" });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: "key" });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function toBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function fromBase64(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase: string, userSalt: string): Promise<CryptoKey> {
  const enc = new TextEncoder();
  const baseKey = await crypto.subtle.importKey("raw", enc.encode(passphrase), "PBKDF2", false, [
    "deriveKey",
  ]);
  return crypto.subtle.deriveKey(
    {
      name: "PBKDF2",
      salt: enc.encode(`okene-phc-${userSalt}`),
      iterations: 100_000,
      hash: "SHA-256",
    },
    baseKey,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function getOrCreateLocalDeviceId(): Promise<string> {
  const db = await openOfflineDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_META, "readwrite");
    const store = tx.objectStore(STORE_META);
    const getReq = store.get("local_device_id");
    getReq.onsuccess = () => {
      if (getReq.result && typeof getReq.result.value === "string") {
        resolve(getReq.result.value);
        return;
      }
      const generated = `okn-pwa-${crypto.randomUUID()}`;
      store.put({ key: "local_device_id", value: generated });
      resolve(generated);
    };
    getReq.onerror = () => resolve(`okn-pwa-${crypto.randomUUID()}`);
  });
}

export async function saveEncryptedOfflineRecord(
  record: DecryptedOfflineRecord,
  passphrase: string,
  userSalt: string,
): Promise<void> {
  const key = await deriveAesKey(passphrase, userSalt);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encoded = new TextEncoder().encode(JSON.stringify(record.payload));
  const encryptedBuf = await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, encoded);

  const stored: StoredEncryptedEntry = {
    client_record_id: record.client_record_id,
    record_type: record.record_type,
    client_captured_at: record.client_captured_at,
    status: record.status,
    conflict_reason: record.conflict_reason,
    server_updated_at: record.server_updated_at,
    iv_b64: toBase64(iv),
    cipher_b64: toBase64(new Uint8Array(encryptedBuf)),
  };

  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readwrite");
    tx.objectStore(STORE_RECORDS).put(stored);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function loadDecryptedOfflineRecords(
  passphrase: string,
  userSalt: string,
): Promise<{ records: DecryptedOfflineRecord[]; lockedCount: number }> {
  const db = await openOfflineDb();
  const rawList = await new Promise<StoredEncryptedEntry[]>((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readonly");
    const req = tx.objectStore(STORE_RECORDS).getAll();
    req.onsuccess = () => resolve((req.result as StoredEncryptedEntry[]) ?? []);
    req.onerror = () => reject(req.error);
  });

  const key = await deriveAesKey(passphrase, userSalt);
  const records: DecryptedOfflineRecord[] = [];
  let lockedCount = 0;

  for (const item of rawList) {
    try {
      const ivBytes = fromBase64(item.iv_b64);
      const cipherBytes = fromBase64(item.cipher_b64);
      const plainBuf = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: ivBytes.buffer as ArrayBuffer },
        key,
        cipherBytes.buffer as ArrayBuffer,
      );
      const payload = JSON.parse(new TextDecoder().decode(plainBuf)) as OfflineCapturePayload;
      records.push({
        client_record_id: item.client_record_id,
        record_type: item.record_type,
        client_captured_at: item.client_captured_at,
        status: item.status,
        conflict_reason: item.conflict_reason,
        server_updated_at: item.server_updated_at,
        payload,
      });
    } catch {
      lockedCount += 1;
    }
  }

  records.sort((a, b) => b.client_captured_at.localeCompare(a.client_captured_at));
  return { records, lockedCount };
}

export async function updateOfflineRecordStatus(
  clientRecordId: string,
  updates: Partial<Pick<StoredEncryptedEntry, "status" | "conflict_reason" | "server_updated_at">>,
): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readwrite");
    const store = tx.objectStore(STORE_RECORDS);
    const req = store.get(clientRecordId);
    req.onsuccess = () => {
      const existing = req.result as StoredEncryptedEntry | undefined;
      if (existing) {
        store.put({ ...existing, ...updates });
      }
    };
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function deleteOfflineRecord(clientRecordId: string): Promise<void> {
  const db = await openOfflineDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORE_RECORDS, "readwrite");
    tx.objectStore(STORE_RECORDS).delete(clientRecordId);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}
