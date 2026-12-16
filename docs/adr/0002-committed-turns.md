# 0002. Commit versioned turns before release

Use a server-only decision table keyed by immutable scenario version. Each successful transition writes its event and action receipt in the same transaction as the session revision. An exact replay returns its original receipt plus current state. Indexed reads locate invitations and receipts. Released evidence checks scan a small authored set. Reviewer timelines and lists have fixed limits.
