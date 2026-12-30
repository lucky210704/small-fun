'use strict';

// Each space is a separate authenticated record. Only the current decryption
// key lives in Chrome's memory-only session storage, never in local storage.
const privateSpaces = (() => {
  const prefix = 'privateSpace:';
  const backupFormat = 'astra-private-backup';
  const minPasswordLength = 4;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  const exclusive = work => navigator.locks.request('astra-library', work);
  const readSession = async () => (await chrome.storage.session.get('privateSession')).privateSession;
  const clearSession = () => chrome.storage.session.remove(['privateSession', 'sourcePage']);
  let current = null;

  function encode(bytes) {
    let text = '';
    for (let i = 0; i < bytes.length; i += 32768) {
      text += String.fromCharCode(...bytes.subarray(i, i + 32768));
    }
    return btoa(text);
  }

  const decode = text => Uint8Array.from(atob(text), c => c.charCodeAt(0));
  const random = size => crypto.getRandomValues(new Uint8Array(size));
  const importKey = raw => crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt']);
  const additionalData = (context, salt) => encoder.encode(JSON.stringify([1, context, salt]));

  async function derive(password, salt) {
    if (!password.trim()) throw Error('请输入空间密码。');
    const secret = await crypto.subtle.importKey('raw', encoder.encode(password), 'PBKDF2', false, ['deriveBits']);
    // Version 1 fixes the KDF parameters for both local records and backups.
    const bits = await crypto.subtle.deriveBits({
      name: 'PBKDF2', hash: 'SHA-256', iterations: 600000, salt: decode(salt)
    }, secret, 256);
    return new Uint8Array(bits);
  }

  async function encrypt(key, salt, context, value) {
    const iv = random(12);
    const bytes = await crypto.subtle.encrypt({
      name: 'AES-GCM', iv, additionalData: additionalData(context, salt)
    }, key, encoder.encode(JSON.stringify(value)));
    return { version: 1, salt, iv: encode(iv), data: encode(new Uint8Array(bytes)) };
  }

  async function decrypt(key, context, record) {
    if (record?.version !== 1) throw Error('无法识别加密数据版本。');
    const bytes = await crypto.subtle.decrypt({
      name: 'AES-GCM', iv: decode(record.iv), additionalData: additionalData(context, record.salt)
    }, key, decode(record.data));
    return JSON.parse(decoder.decode(bytes));
  }

  async function readSpace(key, id, record) {
    const { name, library } = await decrypt(key, id, record);
    if (typeof name !== 'string') throw Error();
    return { name, library: validate(library) };
  }

  async function readRecord(id) {
    const record = (await chrome.storage.local.get(id))[id];
    if (!record) throw Error('无法读取私密空间。');
    return record;
  }

  async function saveRecord(id, key, salt, value) {
    const record = await encrypt(key, salt, id, value);
    await chrome.storage.local.set({ [id]: record });
  }

  // There is no plaintext directory or password verifier. A successful
  // authenticated decryption identifies the space, even if names coincide.
  async function find(password) {
    if (!password.trim()) throw Error('请输入空间密码。');
    // Chrome 116–129 lack getKeys. On newer versions leave the default
    // library out of this read, even for a password that matches nothing.
    const local = chrome.storage.local;
    const ids = local.getKeys ? (await local.getKeys()).filter(id => id.startsWith(prefix)) : null;
    const records = await local.get(ids);
    for (const [id, record] of Object.entries(records)) {
      if (!id.startsWith(prefix) || !record || record.version !== 1) continue;
      try {
        const raw = await derive(password, record.salt);
        await readSpace(await importKey(raw), id, record);
        return { id, raw };
      } catch (err) {
        // An unreadable record must not block entry into an unrelated space.
        if (err.name !== 'OperationError' && err.name !== 'InvalidCharacterError') throw err;
      }
    }
    return null;
  }

  async function activate(id, raw) {
    const privateSession = { id, key: encode(raw), token: crypto.randomUUID() };
    await chrome.storage.session.set({ privateSession, sourcePage: null });
  }

  async function matchesSession() {
    const session = await readSession();
    return (session?.token ?? null) === (current?.token ?? null);
  }

  // Check again under the same lock used by imports and the Chrome collector.
  // A tab waiting to save cannot write to a switched, deleted or rekeyed space.
  async function assertCurrent() {
    if (!await matchesSession()) throw Error('空间已切换，请重新加载。');
  }

  async function init(onSwitch, onUpdate) {
    return exclusive(async () => {
      const session = await readSession();
      let library;
      if (session) {
        try {
          const { id, token } = session;
          if (!id.startsWith(prefix) || !token) throw Error();
          const record = await readRecord(id);
          const key = await importKey(decode(session.key));
          const value = await readSpace(key, id, record);
          current = { id, token, key, salt: record.salt, name: value.name };
          library = value.library;
        } catch (err) {
          await clearSession();
          throw err;
        }
      }
      chrome.storage.session.onChanged.addListener(changes => {
        if (changes.privateSession) onSwitch();
      });
      if (current) {
        chrome.storage.local.onChanged.addListener(changes => {
          if (!changes[current.id]) return;
          // Wait for a concurrent password change/deletion to finish before
          // reading the latest record. Never render ciphertext from another ID.
          exclusive(async () => {
            if (!await matchesSession()) return;
            const { id, key } = current;
            try {
              const { library } = await readSpace(key, id, await readRecord(id));
              onUpdate(library);
            } catch {
              await clearSession();
            }
          }).catch(onSwitch);
        });
      }
      return library;
    });
  }

  function withCurrentLibrary(work) {
    if (!current) {
      return withLibraryLock(async (library, capture) => {
        await assertCurrent();
        return work(library, capture, next => chrome.storage.local.set({ library: next }));
      });
    }
    return exclusive(async () => {
      await assertCurrent();
      const { id, key, salt, name } = current;
      const { library } = await readSpace(key, id, await readRecord(id));
      return work(library, null, next => saveRecord(id, key, salt, { name, library: next }));
    });
  }

  async function verify(password) {
    const { id } = current;
    const record = await readRecord(id);
    const key = await importKey(await derive(password, record.salt));
    return readSpace(key, id, record);
  }

  async function newCredentials(password) {
    if (!password.trim() || Array.from(password).length < minPasswordLength) {
      throw Error(`请设置至少 ${minPasswordLength} 位的密码。`);
    }
    if (await find(password)) throw Error('请使用与所有空间不同的新密码。');
    const salt = encode(random(16));
    return { salt, raw: await derive(password, salt) };
  }

  function enter(password) {
    return exclusive(async () => {
      await assertCurrent();
      const match = await find(password);
      if (!match) throw Error('密码错误或空间无法解密。');
      await activate(match.id, match.raw);
    });
  }

  function create(name, password) {
    return exclusive(async () => {
      await assertCurrent();
      if (!name) throw Error('请输入空间名称。');
      const id = prefix + crypto.randomUUID();
      const { salt, raw } = await newCredentials(password);
      await saveRecord(id, await importKey(raw), salt, { name, library: emptyLibrary });
      await activate(id, raw);
    });
  }

  function changePassword(oldPassword, password) {
    return exclusive(async () => {
      await assertCurrent();
      const value = await verify(oldPassword);
      const { salt, raw } = await newCredentials(password);
      await saveRecord(current.id, await importKey(raw), salt, value);
      await activate(current.id, raw);
    });
  }

  function remove(password) {
    return exclusive(async () => {
      await assertCurrent();
      await verify(password);
      await chrome.storage.local.remove(current.id);
      await clearSession();
    });
  }

  function lock() {
    return exclusive(async () => {
      await assertCurrent();
      await clearSession();
    });
  }

  async function backup(library) {
    await assertCurrent();
    const record = await encrypt(current.key, current.salt, backupFormat, library);
    return { format: backupFormat, ...record };
  }

  async function restore(record, password) {
    if (!current || record.format !== backupFormat) throw Error('请在私密空间中恢复备份。');
    const key = await importKey(await derive(password, record.salt));
    return validate(await decrypt(key, backupFormat, record));
  }

  return {
    init, withCurrentLibrary, matchesSession, enter, create, changePassword, remove, lock,
    backup, restore, backupFormat, minPasswordLength, get name() { return current?.name; }
  };
})();
