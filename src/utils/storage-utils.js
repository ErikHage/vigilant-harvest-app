// A sign-in's tokens are kept by @feral-auth/pkce-client, not here

function setLocalStorageEntry(key, value) {
    localStorage.setItem(key, value);
}

function getLocalStorageEntry(key) {
    return localStorage.getItem(key) || null;
}

function clearLocalStorageEntry(key) {
    localStorage.removeItem(key);
}

export default {
    setLocalStorageEntry,
    getLocalStorageEntry,
    clearLocalStorageEntry,
};
