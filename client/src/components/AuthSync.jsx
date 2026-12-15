import { useEffect } from "react";
import { useAuth } from "@clerk/clerk-react";
import { clearAuthToken, exchangeClerkSession } from "../lib/api";

// Keeps the API token in step with the Clerk session: after sign-in it swaps
// the Clerk session for an API token (which carries the user's role); after
// sign-out it removes the API token.
const AuthSync = () => {
    const { isLoaded, isSignedIn, userId, getToken } = useAuth();

    useEffect(() => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            clearAuthToken();
            return;
        }

        let cancelled = false;
        (async () => {
            try {
                const clerkToken = await getToken();
                if (!cancelled && clerkToken) await exchangeClerkSession(clerkToken);
            } catch (error) {
                console.error("Could not start an API session:", error);
            }
        })();

        return () => {
            cancelled = true;
        };
    }, [isLoaded, isSignedIn, userId, getToken]);

    return null;
};

export default AuthSync;
