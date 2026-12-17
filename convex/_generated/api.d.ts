/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as access from "../access.js";
import type * as digest from "../digest.js";
import type * as engine from "../engine.js";
import type * as invitations from "../invitations.js";
import type * as reviewer from "../reviewer.js";
import type * as scenario from "../scenario.js";
import type * as sessions from "../sessions.js";
import type * as support from "../support.js";
import type * as teamAccess from "../teamAccess.js";
import type * as teams from "../teams.js";
import type * as template from "../template.js";
import type * as templates from "../templates.js";
import type * as validators from "../validators.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  access: typeof access;
  digest: typeof digest;
  engine: typeof engine;
  invitations: typeof invitations;
  reviewer: typeof reviewer;
  scenario: typeof scenario;
  sessions: typeof sessions;
  support: typeof support;
  teamAccess: typeof teamAccess;
  teams: typeof teams;
  template: typeof template;
  templates: typeof templates;
  validators: typeof validators;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
