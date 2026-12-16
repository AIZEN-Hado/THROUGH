# 0001. Use the frozen single-app platform

Use Next.js and OpenNext on Cloudflare Workers, Convex for transactions, Clerk for hosted sign-in, and Zod for shared DTO validation. This matches the established deployment contract and keeps password handling and transactional conflict detection in managed services. Separate environments each have a Worker, Clerk instance, and Convex deployment.
