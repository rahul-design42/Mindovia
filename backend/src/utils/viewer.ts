import { AsyncLocalStorage } from 'async_hooks';

/*
 * Platform admins may look at everything inside every space, and change nothing there.
 * While one of them is reading (a GET request), they count as an admin of any institution they do not run themselves.
 * Requests that change something never get this, so the ordinary rules refuse them.
 */

type Look = { userId: string; used: boolean };
const looking = new AsyncLocalStorage<Look>();

/** Runs the rest of a request as a platform admin's reading. */
export const lookAround = (userId: string, rest: (look: Look) => void) => {
    const look = { userId, used: false };
    looking.run(look, () => rest(look));
};

/** Stands in for the membership a platform admin does not have. Never saved. Null for everyone else. */
export const viewerIn = (institutionId: unknown, userId: unknown): any => {
    const look = looking.getStore();
    if (!look || look.userId !== String(userId)) return null;
    look.used = true;
    return { institutionId, userId, role: 'Institution Admin', status: 'Active', viewer: true };
};

/** Whether this request is reading a space only because the person is a platform admin. */
export const onlyLooking = () => !!looking.getStore()?.used;
