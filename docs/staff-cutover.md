# Staff Console cutover

The staging staff host is `admin-dev.cheapestgo.com`. Production uses `staff.cheapestgo.com`. On December 7, 2026, a signed-out request to `/support` on both hosts redirected to `/admin`. The storefront deploy starts its own image in the staff container on each release. A successful storefront deploy therefore does not establish that this console is live. [Storefront deployment](https://github.com/FORHU/cheapestgo-app-v2/blob/staging/.github/workflows/deploy-dev.yml) · [Cutover ticket](https://github.com/FORHU/cheapestgo-api-v2/issues/123)

## Stage the console beside the current desk

From a checkout of the reviewed staff revision, run these commands against the staging Docker host. The existing staging network is `forhu-dev`, and the internal API listens on port `4000`. Docker assigns the candidate its own loopback port. Record the printed port and the revision.

```sh
revision=$(git rev-parse HEAD)
candidate="cheapestgo-staff-preview-$revision"
docker build --build-arg NEXT_PUBLIC_API_URL=/api/v2 -t "$candidate" .
docker run -d --name "$candidate" --restart unless-stopped --network forhu-dev \
  -e API_ORIGIN=http://cheapestgo-v2-api:4000/api/v2 \
  -p 127.0.0.1::3100 "$candidate"
docker port "$candidate" 3100/tcp
```

Use a staging HTTPS preview origin for the candidate. Configure its reverse proxy to preserve the browser host, forward the original HTTPS scheme and stream SSE responses without buffering. Include the origin in the staging API’s `CORS_ORIGIN` and `OAUTH_RETURN_ORIGINS`, and register its Google callback for browser sign-in. Apply the API’s `20261207000002_admin_inbox_reply.sql` migration. A Support Manager can reassign open conversations held by Admins to a team member who can reply.

## Verify the deployment

Set `STAFF_ORIGIN` to the preview’s HTTPS origin, then run `node scripts/check-deployment.mjs "$STAFF_ORIGIN"` from this repository. The probe accepts the standalone sign-in redirect, checks the desk bookmark and requires a signed-out JSON response from the API. Configure the same probe in the staging monitor and confirm an alert and its recovery during the rollback drill.

| Check | Evidence to record in #123 |
| --- | --- |
| Staff roles | Sign in with MFA as a test Support Agent. Inbox is visible and typing `/payments` shows a refusal. Open the same conversation as Admin and confirm the transcript is visible with no reply composer. |
| Refunds and audit | Use a staging test refund request and the agent’s own session. A direct approval call returns `403`, the request stays pending and **Audit** shows `permission_refused` for that attempt. Use an authorized account to check the request and the audit record. |
| Customer access | Sign in on the v2 storefront and mobile with a test customer. Open customer chat, navigate to another page and confirm the session and conversation persist. |
| Realtime | Disconnect the agent’s stream, change an assignment from the manager session, then reconnect. The status returns to **Live** and the missed assignment appears without a page reload. |
| Rollback and monitoring | Record the current upstream and image digest before switching the preview proxy. Point that preview back to the running previous desk, open its inbox, confirm the candidate-specific probe alerts, then restore the candidate and confirm the probe recovers. Record the timestamps, image digests and monitor run. |

## Retire the storefront desk

After the deployed checks pass, transfer ownership of the staff upstream from the storefront deployment. Its current deploy workflow recreates the staff container on every staging and production release. Verify that a subsequent storefront deployment leaves the standalone service serving `/support`.

The standalone host accepts `/admin/desk` and redirects to `/support`. In the storefront retirement PR, redirect that same bookmark on the storefront to the appropriate staff origin, remove the legacy `/admin` tree and `NEXT_PUBLIC_STAFF_HOST` gate, and recheck customer chat. Promote through staging before main.
