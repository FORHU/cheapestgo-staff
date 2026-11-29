import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'No access' };

/**
 * Where `landingFor` sends someone the console has nothing to show (#108).
 *
 * Reached by a real, correctly signed-in staff member whose role holds no permission this
 * console draws a screen for — api-v2 answers `/auth/me` with `permissions: []` for such a
 * role, and that is an answer, not a failure. Before this existed `landingFor` named a route
 * that was never built, so a sign-in that worked ended on a 404.
 *
 * Inside the `(console)` group on purpose: the sidebar already says this account has no staff
 * permissions and carries the Sign out button, so this is the explanation standing beside it
 * rather than a dead end with no way back out.
 */
export default function NoAccessPage() {
    return (
        <div className="grid min-h-full place-items-center p-6">
            <div className="max-w-md space-y-2 text-center">
                <h1 className="text-xl font-semibold">Nothing is assigned to this account</h1>
                <p className="text-sm text-muted-foreground">
                    Sign-in worked. This account holds no staff permissions yet, so there is no screen
                    in the console it can open.
                </p>
                <p className="text-sm text-muted-foreground">
                    Ask an administrator to grant the permissions your role needs, then reload.
                </p>
            </div>
        </div>
    );
}
