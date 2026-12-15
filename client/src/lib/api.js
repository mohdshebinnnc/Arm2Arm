import axios from "axios";

const TOKEN_KEY = "arm2arm_token";
export const AUTH_EVENT = "arm2arm:auth-changed";

const api = axios.create({
    baseURL: import.meta.env.VITE_API_URL,
});

export const getAuthToken = () => localStorage.getItem(TOKEN_KEY);

export const setAuthToken = (token) => {
    if (token) {
        localStorage.setItem(TOKEN_KEY, token);
        api.defaults.headers.common["Authorization"] = `Bearer ${token}`;
    } else {
        localStorage.removeItem(TOKEN_KEY);
        delete api.defaults.headers.common["Authorization"];
    }
    window.dispatchEvent(new Event(AUTH_EVENT));
};

export const clearAuthToken = () => setAuthToken(null);

// Who the API thinks we are (decoded from our API token; the server still
// verifies every request). Used only for UI decisions such as showing Edit/Delete.
export const getAuthUser = () => {
    const token = getAuthToken();
    if (!token) return null;
    try {
        const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
        const payload = JSON.parse(atob(base64));
        if (payload.exp && payload.exp * 1000 < Date.now()) return null;
        return { userId: payload.userId, clerkId: payload.clerkId, role: payload.role, email: payload.email };
    } catch {
        return null;
    }
};

// Swap a Clerk session token (frontend sign-in) for this API's token.
// Resolves to the API user, or null when the signed-in user has no profile yet.
export const exchangeClerkSession = async (clerkToken) => {
    try {
        const res = await api.post("/user/session", null, {
            headers: { Authorization: `Bearer ${clerkToken}` },
        });
        setAuthToken(res.data.token);
        return res.data.user;
    } catch (error) {
        clearAuthToken();
        if (error.response?.status === 404) return null;
        throw error;
    }
};

export const apiErrorMessage = (error, fallback) =>
    error?.response?.data?.error || error?.response?.data?.msg || error?.response?.data?.message || fallback;

const storedToken = getAuthToken();
if (storedToken) {
    api.defaults.headers.common["Authorization"] = `Bearer ${storedToken}`;
}

api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            clearAuthToken();
        }
        return Promise.reject(error);
    }
);

export default api;
