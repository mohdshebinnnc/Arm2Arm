import { useEffect, useState } from "react";
import { AUTH_EVENT, getAuthUser } from "./api";

// Re-renders whenever the API session changes (sign in, sign out, role change).
export const useApiUser = () => {
    const [apiUser, setApiUser] = useState(getAuthUser);

    useEffect(() => {
        const update = () => setApiUser(getAuthUser());
        window.addEventListener(AUTH_EVENT, update);
        return () => window.removeEventListener(AUTH_EVENT, update);
    }, []);

    return apiUser;
};

// True when a record was created by the current user (either id form).
export const isOwner = (apiUser, createdBy) =>
    Boolean(apiUser && createdBy && (createdBy === apiUser.userId || createdBy === apiUser.clerkId));
